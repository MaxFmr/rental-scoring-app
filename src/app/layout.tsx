import type { Metadata } from "next";
import Link from "next/link";
import { ClerkProvider, SignInButton, SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import { frFR } from "@clerk/localizations";

import "./globals.css";

export const metadata: Metadata = {
  title: "LocaScore — Mise en location & scoring locataires",
  description:
    "Publiez votre bien, recueillez les candidatures locataires et classez automatiquement les meilleurs dossiers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider localization={frFR}>
      <html lang="fr">
        <body>
          <div className="min-h-screen">
            <header className="border-b border-slate-200 bg-white">
              <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
                <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">
                    L
                  </span>
                  LocaScore
                </Link>
                {/* Tenants reach this layout through the public apply page; the
                    landlord navigation would be dead ends for them. */}
                <nav className="flex items-center gap-3 text-sm">
                  <SignedIn>
                    <Link href="/" className="text-slate-600 hover:text-slate-900">
                      Mes biens
                    </Link>
                    <Link href="/listings/new" className="btn-primary">
                      Publier un bien
                    </Link>
                    <UserButton afterSignOutUrl="/" />
                  </SignedIn>
                  <SignedOut>
                    <SignInButton mode="modal">
                      <button type="button" className="btn-primary">
                        Se connecter
                      </button>
                    </SignInButton>
                  </SignedOut>
                </nav>
              </div>
            </header>
            <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
            <footer className="mx-auto max-w-6xl px-4 py-10 text-center text-xs text-slate-400">
              LocaScore · démonstrateur de scoring de dossiers locataires · les seuils sont
              indicatifs et ne constituent pas un conseil juridique.
            </footer>
          </div>
        </body>
      </html>
    </ClerkProvider>
  );
}
