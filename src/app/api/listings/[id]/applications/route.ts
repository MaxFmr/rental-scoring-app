import { NextResponse } from "next/server";

import { createApplication, getApplications, getListing } from "@/lib/db";
import { rankApplications } from "@/lib/scoring";
import { parseNewApplication } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const listing = await getListing(params.id);
  if (!listing) {
    return NextResponse.json({ errors: ["Annonce introuvable."] }, { status: 404 });
  }
  const ranked = rankApplications(await getApplications(listing.id), listing);
  return NextResponse.json({ ranked });
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const listing = await getListing(params.id);
  if (!listing) {
    return NextResponse.json({ errors: ["Annonce introuvable."] }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ errors: ["Corps de requête JSON invalide."] }, { status: 400 });
  }

  const parsed = parseNewApplication(body, listing);
  if (!parsed.ok) {
    return NextResponse.json({ errors: parsed.errors }, { status: 400 });
  }

  const application = await createApplication(parsed.value);
  return NextResponse.json({ application }, { status: 201 });
}
