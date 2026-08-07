import { NextResponse } from "next/server";

import { getListing } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const listing = await getListing(params.id);
  if (!listing) {
    return NextResponse.json({ errors: ["Annonce introuvable."] }, { status: 404 });
  }
  return NextResponse.json({ listing });
}
