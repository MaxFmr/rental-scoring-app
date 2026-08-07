import type { Metadata } from "next";

/** Neutral default for every candidate-facing route, including "link expired". */
export const metadata: Metadata = {
  title: "Dossier de candidature",
  description: "Déposez votre dossier de candidature pour ce logement.",
};

/**
 * The candidate shell — a dead end by design.
 *
 * Someone applying for a flat received a link, not an invitation to the
 * product: there is no navigation, no link home, and no sign-in button.
 *
 * It is also unbranded on purpose. "LocaScore" tells a candidate they are being
 * scored, which is not something to announce on the form where they hand over
 * their income and contract. The landlord's tool keeps its name; the page the
 * candidate sees just says what it is.
 */
export default function TenantLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center px-4 py-3">
          <span className="font-semibold text-slate-900">Dossier de candidature</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      <footer className="mx-auto max-w-3xl px-4 py-10 text-center text-xs text-slate-400">
        Vos informations sont transmises au propriétaire du bien pour l’étude de votre dossier, et
        ne sont visibles que par lui.
      </footer>
    </div>
  );
}
