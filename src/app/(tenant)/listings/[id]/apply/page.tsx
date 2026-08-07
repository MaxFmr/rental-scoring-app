import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TenantForm } from "@/components/TenantForm";
import { getListing } from "@/lib/db";
import { formatEuro } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * Overrides the root metadata, whose title ("LocaScore — … scoring locataires")
 * would announce in the browser tab that the candidate is being scored.
 */
export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const listing = await getListing(params.id);
  return {
    title: listing ? `Dossier de candidature — ${listing.title}` : "Dossier de candidature",
    description: "Déposez votre dossier de candidature pour ce logement.",
  };
}

/**
 * The tenant side of the product: public, reached through the shareable link.
 *
 * It deliberately shows only what a candidate needs to decide and apply — no
 * ranking, no other candidates, no link back to the landlord's private pages.
 */
export default async function ApplyPage({ params }: { params: { id: string } }) {
  const listing = await getListing(params.id);
  if (!listing) notFound();

  return (
    <div>
      <div className="card p-6">
        <h1 className="text-2xl font-bold text-slate-900">Candidater — {listing.title}</h1>
        <p className="mt-1 text-slate-500">
          {listing.city} {listing.postalCode} · {listing.surface} m² ·{" "}
          <span className="font-medium text-slate-700">{formatEuro(listing.rent)}/mois</span>{" "}
          charges comprises
        </p>
      </div>

      {listing.status === "archived" ? (
        <div className="card mt-6 p-10 text-center">
          <p className="text-slate-600">
            Cette annonce n’accepte plus de candidatures.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Le bien a été retiré de la location ou un locataire a déjà été retenu.
          </p>
        </div>
      ) : (
        <div className="mt-6">
          <TenantForm
            listingId={listing.id}
            listingTitle={listing.title}
            rent={listing.rent}
            requiredDocuments={listing.requiredDocuments}
          />
        </div>
      )}
    </div>
  );
}
