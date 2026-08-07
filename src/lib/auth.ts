/**
 * Authorization helpers shared by pages and API routes.
 *
 * Authentication (who you are) is Clerk's job; this module answers the only
 * authorization question the domain has: does this landlord own this listing?
 *
 * Ownership is checked at every read of owner-only data rather than once at the
 * route boundary, because listing ids are shared with tenants by design — a
 * candidate who has the apply link also knows a valid listing id.
 */

import { auth } from "@clerk/nextjs/server";

import type { Listing } from "./types";

/** Clerk user id of the signed-in landlord, or null when signed out. */
export async function currentUserId(): Promise<string | null> {
  const { userId } = await auth();
  return userId;
}

/** True only for a signed-in user who owns the listing. */
export function ownsListing(listing: Listing, userId: string | null): boolean {
  return userId !== null && listing.ownerId === userId;
}
