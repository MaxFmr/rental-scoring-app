import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card p-10 text-center">
      <h1 className="text-2xl font-bold text-slate-900">Page introuvable</h1>
      <p className="mt-2 text-slate-500">Ce bien ou cette page n’existe pas (ou plus).</p>
      <Link href="/" className="btn-primary mt-4">
        Retour à l’accueil
      </Link>
    </div>
  );
}
