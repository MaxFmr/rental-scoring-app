import Link from "next/link";
import { notFound } from "next/navigation";

import { TenantForm } from "@/components/TenantForm";
import { getListing } from "@/lib/db";
import { formatEuro } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ApplyPage({ params }: { params: { id: string } }) {
  const listing = await getListing(params.id);
  if (!listing) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/listings/${listing.id}`} className="text-sm text-slate-500 hover:text-slate-800">
        ← Détail du bien
      </Link>

      <div className="card mt-3 p-6">
        <h1 className="text-2xl font-bold text-slate-900">Candidater — {listing.title}</h1>
        <p className="mt-1 text-slate-500">
          {listing.city} {listing.postalCode} · {listing.surface} m² ·{" "}
          <span className="font-medium text-slate-700">{formatEuro(listing.rent)}/mois</span>{" "}
          charges comprises
        </p>
      </div>

      <div className="mt-6">
        <TenantForm
          listingId={listing.id}
          listingTitle={listing.title}
          rent={listing.rent}
          requiredDocuments={listing.requiredDocuments}
        />
      </div>
    </div>
  );
}
