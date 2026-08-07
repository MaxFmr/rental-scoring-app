import Link from "next/link";
import { notFound } from "next/navigation";

import { ApplicantCard } from "@/components/ApplicantCard";
import { ShareLink } from "@/components/ShareLink";
import { getApplications, getListing } from "@/lib/db";
import { rankApplications } from "@/lib/scoring";
import { formatDate, formatEuro } from "@/lib/format";
import type { ScoreTier } from "@/lib/types";

export const dynamic = "force-dynamic";

const TIER_ORDER: ScoreTier[] = ["excellent", "good", "review", "risky"];
const TIER_LABELS: Record<ScoreTier, string> = {
  excellent: "Excellent",
  good: "Bon",
  review: "À étudier",
  risky: "Risqué",
};

export default async function ListingDetailPage({ params }: { params: { id: string } }) {
  const listing = await getListing(params.id);
  if (!listing) notFound();

  const ranked = rankApplications(await getApplications(listing.id), listing);

  const counts = TIER_ORDER.map((tier) => ({
    tier,
    n: ranked.filter((r) => r.score.tier === tier).length,
  }));

  return (
    <div>
      <Link href="/" className="text-sm text-slate-500 hover:text-slate-800">
        ← Retour aux biens
      </Link>

      {/* Listing header */}
      <div className="card mt-3 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium capitalize text-brand-700">
              {listing.propertyType}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">{listing.title}</h1>
            <p className="mt-1 text-slate-500">
              {listing.city} {listing.postalCode} · {listing.surface} m² · {listing.rooms} pièces ·
              disponible le {formatDate(listing.availableFrom)}
            </p>
            {listing.description && (
              <p className="mt-3 max-w-2xl text-sm text-slate-600">{listing.description}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-slate-900">{formatEuro(listing.rent)}</p>
            <p className="text-sm text-slate-500">charges comprises / mois</p>
            <p className="mt-1 text-xs text-slate-400">
              Exigence : revenus ≥ {listing.minSolvencyRatio}× le loyer
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <Link href={`/listings/${listing.id}/apply`} className="btn-primary">
            Ouvrir le formulaire candidat
          </Link>
          <ShareLink path={`/listings/${listing.id}/apply`} />
          <span className="text-sm text-slate-400">
            Partagez ce lien avec les candidats : leurs dossiers apparaîtront ici, classés.
          </span>
        </div>
      </div>

      {/* Summary */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-slate-900">
          {ranked.length} candidat{ranked.length > 1 ? "s" : ""} classé
          {ranked.length > 1 ? "s" : ""}
        </h2>
        <div className="flex flex-wrap gap-2">
          {counts.map(({ tier, n }) => (
            <span
              key={tier}
              className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
            >
              {TIER_LABELS[tier]} : {n}
            </span>
          ))}
        </div>
      </div>

      {/* Ranked applicants */}
      {ranked.length === 0 ? (
        <div className="card mt-4 p-10 text-center text-slate-500">
          Aucun dossier pour l’instant. Partagez le lien candidat pour recevoir des candidatures.
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {ranked.map(({ application, score }, index) => (
            <ApplicantCard
              key={application.id}
              rank={index + 1}
              application={application}
              score={score}
              listing={listing}
            />
          ))}
        </div>
      )}
    </div>
  );
}
