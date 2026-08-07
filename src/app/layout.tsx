import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "LocaScore — Mise en location & scoring locataires",
  description:
    "Publiez votre bien, recueillez les candidatures locataires et classez automatiquement les meilleurs dossiers.",
};

/**
 * Carries only what both audiences share: the document and the stylesheet.
 *
 * `ClerkProvider` deliberately lives in `(landlord)/layout.tsx` rather than
 * here. A candidate has no account, so shipping the auth SDK and its
 * translation bundle to the public application form would be pure weight — and
 * a third-party script on a page that collects income and identity data.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
