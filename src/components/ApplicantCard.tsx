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
