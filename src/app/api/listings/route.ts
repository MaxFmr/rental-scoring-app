import { NextResponse } from "next/server";

import { createListing, getListings } from "@/lib/db";
import { parseNewListing } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ listings: await getListings() });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ errors: ["Corps de requête JSON invalide."] }, { status: 400 });
  }

  const parsed = parseNewListing(body);
  if (!parsed.ok) {
    return NextResponse.json({ errors: parsed.errors }, { status: 400 });
  }

  const listing = await createListing(parsed.value);
  return NextResponse.json({ listing }, { status: 201 });
}
