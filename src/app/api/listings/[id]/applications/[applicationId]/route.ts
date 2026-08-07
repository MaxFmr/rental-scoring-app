import { NextResponse } from "next/server";

import { requireOwnedListing } from "@/lib/api";
import { deleteApplication } from "@/lib/db";

export const runtime = "nodejs";

/**
 * Erases one candidate's file. Needed both as a housekeeping action and to
 * honour a tenant's right to erasure, which is why the deletion is real rather
 * than a soft-delete flag.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: { id: string; applicationId: string } },
) {
  const guard = await requireOwnedListing(params.id);
  if (!guard.ok) return guard.response;

  const deleted = await deleteApplication(params.id, params.applicationId);
  if (!deleted) {
    return NextResponse.json({ errors: ["Dossier introuvable."] }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
