import { NextResponse } from "next/server";

import { readJson, requireUser } from "@/lib/api";
import { createListing, getListings } from "@/lib/db";
import { parseNewListing } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  const user = await requireUser();
  if (!user.ok) return user.response;

  return NextResponse.json({ listings: await getListings(user.userId) });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user.ok) return user.response;

  const json = await readJson(request);
  if (!json.ok) return json.response;

  const parsed = parseNewListing(json.body);
  if (!parsed.ok) {
    return NextResponse.json({ errors: parsed.errors }, { status: 400 });
  }

  const listing = await createListing(parsed.value, user.userId);
  return NextResponse.json({ listing }, { status: 201 });
}
