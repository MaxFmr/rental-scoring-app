import {
  CONTRACT_LABELS,
  GUARANTOR_LABELS,
  type Application,
  type Listing,
  type ScoreResult,
} from "@/lib/types";
import { formatEuro, formatPercent } from "@/lib/format";
import { DeleteApplicationButton } from "./DeleteApplicationButton";
import { DimensionBar } from "./DimensionBar";
import { FlagPill } from "./FlagPill";
import { ScoreBadge } from "./ScoreBadge";

function KeyPoint({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm font-semibold text-slate-800">{value}</dd>
    </div>
  );
}

/**
 * Pièce du dossier, telle que déclarée par le candidat.
 *
 * Le candidat coche ce qu'il peut fournir : la carte doit donc dire quelles
 * pièces manquent, pas seulement combien — c'est ce qui rend la relance
 * actionnable ("il vous manque l'avis d'imposition").
 */
function DocumentItem({ label, provided }: { label: string; provided: boolean }) {
  return (
    <li
      className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${
        provided ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"
      }`}
    >
      <span aria-hidden className="mt-px font-semibold">
        {provided ? "✓" : "✗"}
      </span>
      <span>
        <span className="sr-only">{provided ? "Fourni : " : "Manquant : "}</span>
        {label}
      </span>
    </li>
  );
}

export function ApplicantCard({
  rank,
  application,
  score,
  listing,
}: {
  rank: number;
  application: Application;
  score: ScoreResult;
  listing: Listing;
}) {
  // La validation filtre déjà documentsProvided sur les pièces demandées, donc
  // le décompte suit toujours la liste courante du bien.
  const providedSet = new Set(application.documentsProvided);
  const providedCount = listing.requiredDocuments.filter((doc) => providedSet.has(doc)).length;
  const missingCount = listing.requiredDocuments.length - providedCount;

  return (
    <article className="card p-5">
      <div className="flex items-start gap-4">
        <div className="flex flex-col items-center gap-1">
          <span className="text-xs font-medium text-slate-400">#{rank}</span>
          <ScoreBadge overall={score.overall} tier={score.tier} size="lg" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">{application.applicantName}</h3>
              <p className="text-sm text-slate-500">
                {application.email} · {application.phone || "téléphone non renseigné"}
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">
              {score.tierLabel}
            </span>
          </div>

          {/* Points clés du dossier */}
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <KeyPoint
              label="Solvabilité"
              value={`${score.solvencyRatio.toLocaleString("fr-FR")}× le loyer`}
            />
            <KeyPoint label="Taux d'effort" value={formatPercent(score.effortRate)} />
            <KeyPoint
              label="Revenus foyer"
              value={`${formatEuro(application.monthlyNetIncome)}/mois`}
            />
            <KeyPoint label="Contrat" value={CONTRACT_LABELS[application.contractType]} />
            <KeyPoint label="Garant" value={GUARANTOR_LABELS[application.guarantorType]} />
            <KeyPoint label="Foyer" value={`${application.householdSize} pers.`} />
            <KeyPoint
              label="Durée souhaitée"
              value={`${application.desiredLeaseDurationMonths} mois`}
            />
            <KeyPoint label="Ancienneté" value={`${application.seniorityMonths} mois`} />
          </dl>

          {/* Flags */}
          {score.flags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {score.flags.map((flag, i) => (
                <FlagPill key={i} flag={flag} />
              ))}
            </div>
          )}

          {/* Détail des dimensions */}
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {score.dimensions.map((dim) => (
              <DimensionBar key={dim.key} dimension={dim} />
            ))}
          </div>

          {/* Pièces justificatives demandées pour ce bien */}
          {listing.requiredDocuments.length > 0 && (
            <section className="mt-5 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-800">Pièces du dossier</h4>
                <span className="text-xs text-slate-500">
                  {providedCount}/{listing.requiredDocuments.length} fournie
                  {providedCount > 1 ? "s" : ""}
                  {missingCount > 0 && ` · ${missingCount} manquante${missingCount > 1 ? "s" : ""}`}
                </span>
              </div>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {listing.requiredDocuments.map((doc) => (
                  <DocumentItem key={doc} label={doc} provided={providedSet.has(doc)} />
                ))}
              </ul>
              <p className="field-hint">Déclaratif : pièces annoncées par le candidat, à vérifier.</p>
            </section>
          )}

          {application.message && (
            <blockquote className="mt-4 rounded-lg border-l-4 border-slate-200 bg-slate-50 px-4 py-2 text-sm italic text-slate-600">
              “{application.message}”
            </blockquote>
          )}

          <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
            <DeleteApplicationButton
              listingId={listing.id}
              applicationId={application.id}
              applicantName={application.applicantName}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
