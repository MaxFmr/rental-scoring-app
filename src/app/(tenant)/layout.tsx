/**
 * The candidate shell — a dead end by design.
 *
 * Someone applying for a flat received a link, not an invitation to the
 * product: there is no navigation, no link home, and no sign-in button. The
 * brand mark is plain text rather than a link, so the only thing this page can
 * do is submit the application it was opened for.
 */
export default function TenantLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">
            L
          </span>
          <span className="font-semibold text-slate-900">LocaScore</span>
          <span className="ml-auto text-sm text-slate-400">Dossier de candidature</span>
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
