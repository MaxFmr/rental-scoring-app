/**
 * Postgres-backed store (via postgres.js).
 *
 * Persistence is isolated behind five functions so the rest of the app never
 * touches SQL. Works with any Postgres exposed through `DATABASE_URL` — Neon,
 * Supabase, or a local instance — which makes the app deployable on Vercel
 * (serverless has an ephemeral filesystem, so state must live in a DB).
 *
 * Each row stores the full domain object as a `jsonb` blob, so the read/write
 * mapping is the identity and the schema tolerates object evolution.
 *
 * Server-only. API routes importing it run on the Node.js runtime.
 */

import { randomUUID } from "node:crypto";
import postgres from "postgres";

import type { Application, Listing } from "./types";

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

export function getListings(): Promise<Listing[]> {
  return (async () => {
    await ensureSchema();
    const rows = await sql()<{ data: Listing }[]>`
      SELECT data FROM listings ORDER BY created_at DESC`;
    return rows.map((r) => r.data);
  })();
}

export async function getListing(id: string): Promise<Listing | undefined> {
  await ensureSchema();
  const rows = await sql()<{ data: Listing }[]>`
    SELECT data FROM listings WHERE id = ${id} LIMIT 1`;
  return rows[0]?.data;
}

export type NewListingInput = Omit<Listing, "id" | "createdAt">;

export async function createListing(input: NewListingInput): Promise<Listing> {
  await ensureSchema();
  const listing: Listing = { ...input, id: randomUUID(), createdAt: nowIso() };
  const s = sql();
  await s`
    INSERT INTO listings (id, created_at, data)
    VALUES (${listing.id}, ${listing.createdAt}, ${s.json(listing as unknown as JsonParam)})`;
  return listing;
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
