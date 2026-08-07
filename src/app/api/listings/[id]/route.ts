import { NextResponse } from "next/server";

import { readJson, requireOwnedListing } from "@/lib/api";
import { deleteListing, setListingStatus, updateListing } from "@/lib/db";
import { parseNewListing } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const guard = await requireOwnedListing(params.id);
  if (!guard.ok) return guard.response;

  return NextResponse.json({ listing: guard.listing });
}

/**
 * Two shapes on the same verb: `{ status }` toggles archive state, anything
 * else is a full edit of the landlord-editable fields.
 */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const guard = await requireOwnedListing(params.id);
  if (!guard.ok) return guard.response;

  const json = await readJson(request);
  if (!json.ok) return json.response;

  const body = (json.body ?? {}) as Record<string, unknown>;

  if (typeof body.status === "string") {
    if (body.status !== "open" && body.status !== "archived") {
      return NextResponse.json(
        { errors: ["Le statut doit être \"open\" ou \"archived\"."] },
        { status: 400 },
      );
    }
    const listing = await setListingStatus(params.id, body.status);
    return NextResponse.json({ listing });
  }

  const parsed = parseNewListing(body);
  if (!parsed.ok) {
    return NextResponse.json({ errors: parsed.errors }, { status: 400 });
  }

  const listing = await updateListing(params.id, parsed.value);
  return NextResponse.json({ listing });
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const guard = await requireOwnedListing(params.id);
  if (!guard.ok) return guard.response;

  await deleteListing(params.id);
  return new NextResponse(null, { status: 204 });
}
