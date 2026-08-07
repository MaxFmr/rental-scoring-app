import Link from "next/link";

export default function LandlordNotFound() {
  return (
    <div className="card p-10 text-center">
      <h1 className="text-2xl font-bold text-slate-900">Bien introuvable</h1>
      <p className="mt-2 text-slate-500">
        Ce bien n’existe pas, ou ne fait pas partie de vos annonces.
      </p>
      <Link href="/" className="btn-primary mt-4">
        Retour à mes biens
      </Link>
    </div>
  );
}
