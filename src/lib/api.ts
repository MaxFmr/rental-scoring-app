/**
 * Route-layer guards. Keeps the authorization decision — and the exact status
 * code it produces — in one place rather than spread across handlers.
 */

import { NextResponse } from "next/server";

import { currentUserId, ownsListing } from "./auth";
import { getListing } from "./db";
import type { Listing } from "./types";

export type ListingGuard =
  | { ok: true; listing: Listing; userId: string }
  | { ok: false; response: NextResponse };

/**
 * Resolves the listing at `id` and asserts the caller owns it.
 *
 * A non-owner gets 404, not 403. Listing ids travel in the shareable apply
 * link, so anyone who has ever been sent one holds a valid id — answering 403
 * would confirm which of those links are still live and who else is using the
 * app. The owner sees no difference; a prober learns nothing.
 */
export async function requireOwnedListing(id: string): Promise<ListingGuard> {
  const userId = await currentUserId();
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ errors: ["Authentification requise."] }, { status: 401 }),
    };
  }

  const listing = await getListing(id);
  if (!listing || !ownsListing(listing, userId)) {
    return {
      ok: false,
      response: NextResponse.json({ errors: ["Annonce introuvable."] }, { status: 404 }),
    };
  }

  return { ok: true, listing, userId };
}

/** 401 unless signed in. Returns the Clerk user id. */
export async function requireUser(): Promise<
  { ok: true; userId: string } | { ok: false; response: NextResponse }
> {
  const userId = await currentUserId();
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ errors: ["Authentification requise."] }, { status: 401 }),
    };
  }
  return { ok: true, userId };
}

/** Shared JSON body parsing with a consistent 400. */
export async function readJson(
  request: Request,
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { errors: ["Corps de requête JSON invalide."] },
        { status: 400 },
      ),
    };
  }
}
