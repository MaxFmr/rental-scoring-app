import Link from "next/link";

import { getApplications, getListings } from "@/lib/db";
import { rankApplications } from "@/lib/scoring";
import { formatEuro } from "@/lib/format";

export const dynamic = "force-dynamic"; // always reflect the latest store state

export default async function HomePage() {
  const listings = await getListings();
  const cards = await Promise.all(
    listings.map(async (listing) => {
      const ranked = rankApplications(await getApplications(listing.id), listing);
      return { listing, count: ranked.length, best: ranked[0] };
    }),
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mes biens en location</h1>
          <p className="mt-1 text-slate-500">
            Publiez un bien, partagez le lien de candidature, et laissez le classement faire le tri.
          </p>
        </div>
        <Link href="/listings/new" className="btn-primary">
          + Publier un bien
        </Link>
      </div>

      {listings.length === 0 ? (
        <div className="card mt-8 p-10 text-center">
          <p className="text-slate-600">Aucun bien pour l’instant.</p>
          <Link href="/listings/new" className="btn-primary mt-4">
            Publier mon premier bien
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ listing, count, best }) => (
            <Link
              key={listing.id}
              href={`/listings/${listing.id}`}
              className="card block p-5 transition hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium capitalize text-brand-700">
                  {listing.propertyType}
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {formatEuro(listing.rent)}/mois
                </span>
              </div>
              <h2 className="mt-3 text-lg font-semibold text-slate-900">{listing.title}</h2>
              <p className="text-sm text-slate-500">
                {listing.city} {listing.postalCode} · {listing.surface} m² · {listing.rooms} pièces
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                <span className="text-slate-600">
                  {count} candidat{count > 1 ? "s" : ""}
                </span>
                {best ? (
                  <span className="font-medium text-slate-700">
                    Meilleur score : <span className="text-brand-700">{best.score.overall}</span>
                  </span>
                ) : (
                  <span className="text-slate-400">Pas encore de dossier</span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
