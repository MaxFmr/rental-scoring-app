"use client";

import { useState } from "react";

export function ShareLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. non-secure context) — select-friendly fallback.
      window.prompt("Copiez le lien de candidature :", url);
    }
  }

  return (
    <button type="button" onClick={copy} className="btn-secondary">
      {copied ? "Lien copié ✓" : "Copier le lien candidat"}
    </button>
  );
}
