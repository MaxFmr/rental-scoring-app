"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Erases a single candidate file.
 *
 * Kept as a real delete rather than a hidden flag: a candidate asking to be
 * removed is exercising a right to erasure, and a soft-delete would not honour
 * it.
 */
export function DeleteApplicationButton({
  listingId,
  applicationId,
  applicantName,
}: {
  listingId: string;
  applicationId: string;
  applicantName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (
      !window.confirm(
        `Supprimer définitivement le dossier de ${applicantName} ? Cette action est irréversible.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);

    const res = await fetch(`/api/listings/${listingId}/applications/${applicationId}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      setError("Suppression impossible.");
      setBusy(false);
      return;
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-xs text-rose-700">{error}</span>}
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="text-xs text-slate-400 underline-offset-2 hover:text-rose-700 hover:underline disabled:opacity-50"
      >
        {busy ? "Suppression…" : "Supprimer le dossier"}
      </button>
    </span>
  );
}
