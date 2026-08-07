"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { ListingStatus } from "@/lib/types";

/**
 * Archive/restore and delete controls for a listing.
 *
 * Deleting cascades to every application attached to the listing, so the
 * confirmation spells out how many candidate files are about to disappear —
 * they are not recoverable, and they are not the landlord's data to lose
 * silently.
 */
export function ListingActions({
  listingId,
  status,
  applicationCount,
}: {
  listingId: string;
  status: ListingStatus;
  applicationCount: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"status" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isArchived = status === "archived";

  async function toggleStatus() {
    setBusy("status");
    setError(null);

    const next: ListingStatus = isArchived ? "open" : "archived";
    const res = await fetch(`/api/listings/${listingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });

    if (!res.ok) {
      setError("Impossible de changer le statut de l’annonce.");
      setBusy(null);
      return;
    }
    setBusy(null);
    router.refresh();
  }

  async function remove() {
    const warning =
      applicationCount > 0
        ? `Supprimer définitivement cette annonce et les ${applicationCount} dossier${
            applicationCount > 1 ? "s" : ""
          } de candidature associé${applicationCount > 1 ? "s" : ""} ?`
        : "Supprimer définitivement cette annonce ?";
    if (!window.confirm(warning)) return;

    setBusy("delete");
    setError(null);

    const res = await fetch(`/api/listings/${listingId}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Impossible de supprimer l’annonce.");
      setBusy(null);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="btn-secondary"
        onClick={toggleStatus}
        disabled={busy !== null}
      >
        {busy === "status"
          ? "…"
          : isArchived
            ? "Rouvrir aux candidatures"
            : "Archiver"}
      </button>
      <button type="button" className="btn-danger" onClick={remove} disabled={busy !== null}>
        {busy === "delete" ? "Suppression…" : "Supprimer"}
      </button>
      {error && <span className="text-sm text-rose-700">{error}</span>}
    </div>
  );
}
