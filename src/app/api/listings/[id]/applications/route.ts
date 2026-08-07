import { NextResponse } from "next/server";

import { readJson, requireOwnedListing } from "@/lib/api";
import { createApplication, getApplications, getListing } from "@/lib/db";
import { rankApplications } from "@/lib/scoring";
import { parseNewApplication } from "@/lib/validation";

export const runtime = "nodejs";

/** Owner-only: the ranking exposes every candidate's personal file. */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const guard = await requireOwnedListing(params.id);
  if (!guard.ok) return guard.response;

  const ranked = rankApplications(await getApplications(guard.listing.id), guard.listing);
  return NextResponse.json({ ranked });
}

/**
 * The one public write in the app: a tenant submitting their file from the
 * shareable link. Unauthenticated by design — candidates have no account.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const listing = await getListing(params.id);
  if (!listing) {
    return NextResponse.json({ errors: ["Annonce introuvable."] }, { status: 404 });
  }
  if (listing.status === "archived") {
    return NextResponse.json(
      { errors: ["Cette annonce n'accepte plus de candidatures."] },
      { status: 409 },
    );
  }

  const json = await readJson(request);
  if (!json.ok) return json.response;

  const parsed = parseNewApplication(json.body, listing);
  if (!parsed.ok) {
    return NextResponse.json({ errors: parsed.errors }, { status: 400 });
  }

  const application = await createApplication(parsed.value);
  return NextResponse.json({ application }, { status: 201 });
}
