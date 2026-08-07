import Link from "next/link";
import { notFound } from "next/navigation";

import { LandlordForm } from "@/components/LandlordForm";
import { currentUserId, ownsListing } from "@/lib/auth";
import { getListing } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function EditListingPage({ params }: { params: { id: string } }) {
  const listing = await getListing(params.id);
  if (!listing || !ownsListing(listing, await currentUserId())) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/listings/${listing.id}`}
        className="text-sm text-slate-500 hover:text-slate-800"
      >
        ← Retour au bien
      </Link>

      <div className="card mt-3 p-6">
        <h1 className="text-2xl font-bold text-slate-900">Modifier l’annonce</h1>
        <p className="mt-1 text-slate-500">
          Les dossiers déjà reçus sont conservés. Changer le loyer ou les pondérations recalcule
          immédiatement le classement.
        </p>
      </div>

      <div className="mt-6">
        <LandlordForm listing={listing} />
      </div>
    </div>
  );
}
