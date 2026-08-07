import Link from "next/link";

import { LandlordForm } from "@/components/LandlordForm";

export default function NewListingPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="text-sm text-slate-500 hover:text-slate-800">
        ← Retour aux biens
      </Link>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">Publier un bien à louer</h1>
      <p className="mt-1 text-slate-500">
        Décrivez votre maison, fixez vos priorités, puis partagez le lien de candidature.
      </p>
      <div className="mt-6">
        <LandlordForm />
      </div>
    </div>
  );
}
