/**
 * Catches URLs that match no route group, so it cannot know whether the visitor
 * is a landlord or a candidate. It stays neutral and offers no link — the
 * group-level not-found pages handle the cases where the audience is known.
 */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <div className="card p-10 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Page introuvable</h1>
        <p className="mt-2 text-slate-500">Cette page n’existe pas (ou plus).</p>
      </div>
    </div>
  );
}
