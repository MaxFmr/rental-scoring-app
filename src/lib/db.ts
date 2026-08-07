/**
 * Postgres-backed store (via postgres.js).
 *
 * Persistence is isolated behind this module so the rest of the app never
 * touches SQL. Works with any Postgres exposed through `DATABASE_URL` — Neon,
 * Supabase, or a local instance — which makes the app deployable on Vercel
 * (serverless has an ephemeral filesystem, so state must live in a DB).
 *
 * Each row stores the full domain object as a `jsonb` blob, so the read/write
 * mapping is close to the identity and the schema tolerates object evolution.
 * The fields we filter on — `owner_id`, `status`, `listing_id` — are promoted
 * to real columns and are the source of truth when hydrating: rows written
 * before those fields existed still read back correctly.
 *
 * Server-only. API routes importing it run on the Node.js runtime.
 */

import { randomUUID } from "node:crypto";
import postgres from "postgres";

import type { Application, Listing, ListingStatus } from "./types";

// --- Connection (lazy, cached per warm instance) ----------------------------

// postgres.js expects a `JSONValue` for jsonb params. Domain interfaces lack an
// index signature so they aren't structurally assignable — cast at the boundary.
type JsonParam = Parameters<ReturnType<typeof postgres>["json"]>[0];

let client: ReturnType<typeof postgres> | null = null;

function sql(): ReturnType<typeof postgres> {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error(
        "DATABASE_URL is not set. Configure a Postgres connection string (see .env.example).",
      );
    }
    // `prepare: false` keeps us compatible with transaction-mode poolers
    // (Neon/Supabase PgBouncer), which don't support prepared statements.
    client = postgres(url, { max: 1, prepare: false });
  }
  return client;
}

// --- Schema (idempotent, ensured once per instance) -------------------------

let schemaPromise: Promise<void> | null = null;

async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const s = sql();
      await s`
        CREATE TABLE IF NOT EXISTS listings (
          id          TEXT PRIMARY KEY,
          created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
          data        JSONB NOT NULL
        )`;
      // Added after the first release: listings created before authentication
      // existed have a NULL owner_id until they are claimed.
      await s`ALTER TABLE listings ADD COLUMN IF NOT EXISTS owner_id TEXT`;
      await s`ALTER TABLE listings ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open'`;
      await s`CREATE INDEX IF NOT EXISTS listings_owner_id_idx ON listings (owner_id)`;
      await s`
        CREATE TABLE IF NOT EXISTS applications (
          id          TEXT PRIMARY KEY,
          listing_id  TEXT NOT NULL,
          created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
          data        JSONB NOT NULL
        )`;
      await s`CREATE INDEX IF NOT EXISTS applications_listing_id_idx ON applications (listing_id)`;
    })().catch((err) => {
      // Reset so a transient failure can be retried on the next call.
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

function nowIso(): string {
  return new Date().toISOString();
}

// --- Listings ---------------------------------------------------------------

interface ListingRow {
  id: string;
  owner_id: string | null;
  status: string | null;
  data: Listing;
}

/** Columns win over the blob, so pre-migration rows hydrate to a valid object. */
function hydrateListing(row: ListingRow): Listing {
  return {
    ...row.data,
    id: row.id,
    ownerId: row.owner_id ?? "",
    status: row.status === "archived" ? "archived" : "open",
  };
}

/** Listings owned by `ownerId`, newest first. Never returns other owners' rows. */
export async function getListings(ownerId: string): Promise<Listing[]> {
  await ensureSchema();
  const rows = await sql()<ListingRow[]>`
    SELECT id, owner_id, status, data FROM listings
    WHERE owner_id = ${ownerId}
    ORDER BY created_at DESC`;
  return rows.map(hydrateListing);
}

/**
 * A single listing, regardless of owner.
 *
 * Deliberately unscoped: the public tenant form needs to render the listing it
 * belongs to. Callers that expose owner-only data (the ranking) must compare
 * `listing.ownerId` themselves — see `assertOwner` in `src/lib/auth.ts`.
 */
export async function getListing(id: string): Promise<Listing | undefined> {
  await ensureSchema();
  const rows = await sql()<ListingRow[]>`
    SELECT id, owner_id, status, data FROM listings WHERE id = ${id} LIMIT 1`;
  return rows[0] ? hydrateListing(rows[0]) : undefined;
}

/** Fields a landlord supplies — identity and lifecycle are managed by the store. */
export type NewListingInput = Omit<Listing, "id" | "createdAt" | "ownerId" | "status">;

/** An edit replaces every landlord-editable field; identity is never touched. */
export type ListingUpdateInput = NewListingInput;

export async function createListing(
  input: NewListingInput,
  ownerId: string,
): Promise<Listing> {
  await ensureSchema();
  const listing: Listing = {
    ...input,
    id: randomUUID(),
    createdAt: nowIso(),
    ownerId,
    status: "open",
  };
  const s = sql();
  await s`
    INSERT INTO listings (id, created_at, owner_id, status, data)
    VALUES (${listing.id}, ${listing.createdAt}, ${ownerId}, ${listing.status},
            ${s.json(listing as unknown as JsonParam)})`;
  return listing;
}

/** Returns the updated listing, or undefined if `id` does not exist. */
export async function updateListing(
  id: string,
  input: ListingUpdateInput,
): Promise<Listing | undefined> {
  const existing = await getListing(id);
  if (!existing) return undefined;

  const updated: Listing = { ...existing, ...input };
  const s = sql();
  await s`
    UPDATE listings SET data = ${s.json(updated as unknown as JsonParam)} WHERE id = ${id}`;
  return updated;
}

/** Returns the updated listing, or undefined if `id` does not exist. */
export async function setListingStatus(
  id: string,
  status: ListingStatus,
): Promise<Listing | undefined> {
  const existing = await getListing(id);
  if (!existing) return undefined;

  const updated: Listing = { ...existing, status };
  const s = sql();
  await s`
    UPDATE listings SET status = ${status}, data = ${s.json(updated as unknown as JsonParam)}
    WHERE id = ${id}`;
  return updated;
}

/**
 * Deletes a listing and every application attached to it, atomically.
 *
 * There is no foreign key between the two tables, so the cascade is explicit —
 * a partial delete would strand applications no one can reach or erase.
 * Returns false if the listing did not exist.
 */
export async function deleteListing(id: string): Promise<boolean> {
  await ensureSchema();
  const deleted = await sql().begin(async (tx) => {
    await tx`DELETE FROM applications WHERE listing_id = ${id}`;
    const rows = await tx`DELETE FROM listings WHERE id = ${id} RETURNING id`;
    return rows.length > 0;
  });
  return deleted as boolean;
}

// --- Applications -----------------------------------------------------------

export async function getApplications(listingId: string): Promise<Application[]> {
  await ensureSchema();
  const rows = await sql()<{ data: Application }[]>`
    SELECT data FROM applications WHERE listing_id = ${listingId} ORDER BY created_at DESC`;
  return rows.map((r) => r.data);
}

export type NewApplicationInput = Omit<Application, "id" | "createdAt">;

export async function createApplication(input: NewApplicationInput): Promise<Application> {
  await ensureSchema();
  const application: Application = { ...input, id: randomUUID(), createdAt: nowIso() };
  const s = sql();
  await s`
    INSERT INTO applications (id, listing_id, created_at, data)
    VALUES (${application.id}, ${application.listingId}, ${application.createdAt}, ${s.json(application as unknown as JsonParam)})`;
  return application;
}

/**
 * Deletes one application from one listing (a tenant exercising their right to
 * erasure, or a landlord clearing a withdrawn file).
 *
 * Scoped by `listingId` as well as `id` so a caller authorized for one listing
 * can never delete an application belonging to another.
 * Returns false if no such application exists under that listing.
 */
export async function deleteApplication(
  listingId: string,
  id: string,
): Promise<boolean> {
  await ensureSchema();
  const rows = await sql()`
    DELETE FROM applications WHERE id = ${id} AND listing_id = ${listingId} RETURNING id`;
  return rows.length > 0;
}
