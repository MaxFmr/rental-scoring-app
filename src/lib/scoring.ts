/**
 * Tenant scoring engine.
 *
 * Design goals:
 *  - Transparent & interpretable: every dimension yields a 0-100 sub-score with
 *    a human-readable `detail`, so the landlord understands WHY a candidate
 *    ranks where they do (never a black box).
 *  - Pure & side-effect free: no imports, no I/O — trivially unit-testable and
 *    runnable directly by Node (`node --experimental-strip-types`).
 *  - Configurable: the landlord tunes dimension weights and the required
 *    solvency ratio per listing.
 *
 * The overall score is a weighted average of five dimensions:
 *   affordability, stability, guarantee, completeness, duration.
 */

import type {
  Application,
  ContractType,
  GuarantorType,
  Listing,
  ScoreFlag,
  ScoreResult,
  ScoreTier,
  ScoredDimension,
  ScoringWeights,
} from "./types";

// ---------------------------------------------------------------------------
// Small numeric helpers
// ---------------------------------------------------------------------------

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, decimals = 0): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/**
 * Piecewise-linear interpolation over an ascending table of [x, y] anchor
 * points. Values below/above the table clamp to the first/last y.
 */
function interpolate(x: number, table: ReadonlyArray<readonly [number, number]>): number {
  if (x <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 0; i < table.length - 1; i++) {
    const [x0, y0] = table[i];
    const [x1, y1] = table[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }
  return last[1]; // unreachable, keeps the type checker happy
}

// ---------------------------------------------------------------------------
// Per-dimension scoring
// ---------------------------------------------------------------------------

/**
 * Affordability — driven by the income/rent ratio (solvency ratio).
 * French market rule of thumb: income should be >= 3x rent (taux d'effort <= 33%).
 */
function scoreAffordability(solvencyRatio: number): number {
  return clamp(
    interpolate(solvencyRatio, [
      [1.0, 0],
      [1.5, 12],
      [2.0, 40],
      [2.5, 62],
      [3.0, 85],
      [3.5, 95],
      [4.0, 100],
    ]),
  );
}

const CONTRACT_BASE: Record<ContractType, number> = {
  cdi_confirmed: 100,
  public_servant: 100,
  retired: 88,
  cdi_trial: 78,
  independent: 58,
  apprentice: 55,
  cdd: 52,
  student: 45,
  interim: 38,
  other: 40,
  unemployed: 15,
};

/**
 * Professional stability — base points by contract type, plus a seniority
 * bonus capped at +12 (a long tenure in a fragile contract still reassures).
 */
function scoreStability(contractType: ContractType, seniorityMonths: number): number {
  const base = CONTRACT_BASE[contractType];
  const seniorityBonus = (Math.min(Math.max(seniorityMonths, 0), 36) / 36) * 12;
  return clamp(base + seniorityBonus);
}

/**
 * Guarantee strength. Institutional guarantees (Visale/GLI) top the scale.
 * A physical guarantor is scored by their own income/rent ratio.
 * With no guarantor, the score depends on how strong the applicant's own
 * income is (a very solvent tenant needs a guarantor less).
 */
function scoreGuarantee(
  guarantorType: GuarantorType,
  guarantorMonthlyIncome: number,
  rent: number,
  solvencyRatio: number,
): number {
  switch (guarantorType) {
    case "gli":
    case "visale":
      return 100;
    case "bank":
      return 82;
    case "physical": {
      const gr = rent > 0 ? guarantorMonthlyIncome / rent : 0;
      return clamp(
        interpolate(gr, [
          [1.0, 20],
          [2.0, 55],
          [3.0, 80],
          [4.0, 92],
          [5.0, 100],
        ]),
      );
    }
    case "none":
    default:
      if (solvencyRatio >= 4) return 55;
      if (solvencyRatio >= 3) return 40;
      if (solvencyRatio >= 2.5) return 28;
      return 15;
  }
}

/** Completeness — fraction of required documents provided. */
function scoreCompleteness(required: string[], provided: string[]): number {
  if (required.length === 0) return 100;
  const providedSet = new Set(provided);
  const count = required.filter((doc) => providedSet.has(doc)).length;
  return clamp((count / required.length) * 100);
}

/** Intended engagement duration — longer leases reduce turnover risk. */
function scoreDuration(months: number): number {
  return clamp(
    interpolate(months, [
      [6, 35],
      [12, 68],
      [24, 85],
      [36, 100],
    ]),
  );
}

// ---------------------------------------------------------------------------
// Flags — actionable green / warn / red signals
// ---------------------------------------------------------------------------

const PRECARIOUS_CONTRACTS: ReadonlySet<ContractType> = new Set<ContractType>([
  "cdd",
  "interim",
  "student",
  "unemployed",
  "apprentice",
]);

function buildFlags(
  application: Application,
  listing: Listing,
  ctx: {
    effortRate: number;
    solvencyRatio: number;
    completeness: number;
    guarantee: number;
  },
): ScoreFlag[] {
  const flags: ScoreFlag[] = [];
  const { effortRate, solvencyRatio, completeness, guarantee } = ctx;

  // Red — hard risks.
  if (effortRate > 40) {
    flags.push({
      kind: "red",
      label: `Taux d'effort élevé (${round(effortRate)} %) — au-delà de 40 %`,
    });
  }
  if (application.guarantorType === "none" && solvencyRatio < listing.minSolvencyRatio) {
    flags.push({
      kind: "red",
      label: `Revenus < ${listing.minSolvencyRatio}× le loyer et aucun garant`,
    });
  }

  // Warn — points to check.
  if (application.contractType === "cdi_trial" && !application.trialPeriodPassed) {
    flags.push({ kind: "warn", label: "Période d'essai en cours" });
  }
  if (PRECARIOUS_CONTRACTS.has(application.contractType) && guarantee < 60) {
    flags.push({ kind: "warn", label: "Contrat précaire avec garantie faible" });
  }
  if (completeness < 60) {
    flags.push({ kind: "warn", label: `Dossier incomplet (${round(completeness)} %)` });
  }

  // Green — reassurance.
  if (solvencyRatio >= 3.5) {
    flags.push({ kind: "green", label: `Revenus solides (${round(solvencyRatio, 1)}× le loyer)` });
  }
  if (application.contractType === "cdi_confirmed" || application.contractType === "public_servant") {
    flags.push({ kind: "green", label: "Emploi stable (CDI validé / titulaire)" });
  }
  if (guarantee >= 90) {
    flags.push({ kind: "green", label: "Garantie solide" });
  }
  if (completeness === 100) {
    flags.push({ kind: "green", label: "Dossier complet" });
  }

  return flags;
}

// ---------------------------------------------------------------------------
// Tiering
// ---------------------------------------------------------------------------

function tierFor(overall: number): { tier: ScoreTier; tierLabel: string } {
  if (overall >= 80) return { tier: "excellent", tierLabel: "Excellent candidat" };
  if (overall >= 65) return { tier: "good", tierLabel: "Bon candidat" };
  if (overall >= 50) return { tier: "review", tierLabel: "À étudier" };
  return { tier: "risky", tierLabel: "Risqué" };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const DIMENSION_LABELS: Record<keyof ScoringWeights, string> = {
  affordability: "Solvabilité",
  stability: "Stabilité pro",
  guarantee: "Garanties",
  completeness: "Dossier",
  duration: "Durée",
};

/**
 * Compute the full, explainable score of an application against a listing.
 */
export function scoreApplication(application: Application, listing: Listing): ScoreResult {
  const rent = listing.rent;
  const solvencyRatio = rent > 0 ? application.monthlyNetIncome / rent : 0;
  const effortRate = application.monthlyNetIncome > 0 ? (rent / application.monthlyNetIncome) * 100 : 999;

  const affordability = scoreAffordability(solvencyRatio);
  const stability = scoreStability(application.contractType, application.seniorityMonths);
  const guarantee = scoreGuarantee(
    application.guarantorType,
    application.guarantorMonthlyIncome,
    rent,
    solvencyRatio,
  );
  const completeness = scoreCompleteness(listing.requiredDocuments, application.documentsProvided);
  const duration = scoreDuration(application.desiredLeaseDurationMonths);

  const subScores: Record<keyof ScoringWeights, number> = {
    affordability,
    stability,
    guarantee,
    completeness,
    duration,
  };

  // Normalize weights. If a landlord zeroes everything, fall back to equal
  // weighting so the overall score stays meaningful instead of collapsing to 0.
  const rawTotal =
    listing.weights.affordability +
    listing.weights.stability +
    listing.weights.guarantee +
    listing.weights.completeness +
    listing.weights.duration;
  const weights: ScoringWeights =
    rawTotal > 0
      ? listing.weights
      : { affordability: 1, stability: 1, guarantee: 1, completeness: 1, duration: 1 };
  const safeTotal =
    weights.affordability + weights.stability + weights.guarantee + weights.completeness + weights.duration;

  const dimensions: ScoredDimension[] = (Object.keys(subScores) as Array<keyof ScoringWeights>).map(
    (key) => ({
      key,
      label: DIMENSION_LABELS[key],
      score: round(subScores[key]),
      weight: round((weights[key] / safeTotal) * 100),
      detail: detailFor(key, {
        solvencyRatio,
        effortRate,
        application,
        listing,
        completeness,
      }),
    }),
  );

  const overall = round(
    (Object.keys(subScores) as Array<keyof ScoringWeights>).reduce(
      (acc, key) => acc + subScores[key] * weights[key],
      0,
    ) / safeTotal,
  );

  const { tier, tierLabel } = tierFor(overall);
  const flags = buildFlags(application, listing, {
    effortRate,
    solvencyRatio,
    completeness,
    guarantee,
  });

  return {
    overall,
    tier,
    tierLabel,
    effortRate: round(effortRate, 1),
    solvencyRatio: round(solvencyRatio, 2),
    dimensions,
    flags,
  };
}

function detailFor(
  key: keyof ScoringWeights,
  ctx: {
    solvencyRatio: number;
    effortRate: number;
    application: Application;
    listing: Listing;
    completeness: number;
  },
): string {
  const { solvencyRatio, effortRate, application, listing, completeness } = ctx;
  switch (key) {
    case "affordability":
      return `Revenus ${round(solvencyRatio, 1)}× le loyer · taux d'effort ${round(effortRate)} %`;
    case "stability":
      return `${application.seniorityMonths} mois d'ancienneté`;
    case "guarantee":
      return application.guarantorType === "physical"
        ? `Garant à ${round(
            listing.rent > 0 ? application.guarantorMonthlyIncome / listing.rent : 0,
            1,
          )}× le loyer`
        : GUARANTOR_DETAIL[application.guarantorType];
    case "completeness":
      return `${round(completeness)} % des pièces fournies`;
    case "duration":
      return `${application.desiredLeaseDurationMonths} mois souhaités`;
    default:
      return "";
  }
}

const GUARANTOR_DETAIL: Record<GuarantorType, string> = {
  none: "Aucun garant",
  physical: "Garant physique",
  visale: "Garantie Visale",
  gli: "Assurance loyers impayés",
  bank: "Caution bancaire",
};

/**
 * Score and rank a batch of applications for a listing (best first).
 * Ties are broken by solvency ratio, then by file completeness.
 */
export function rankApplications(
  applications: Application[],
  listing: Listing,
): Array<{ application: Application; score: ScoreResult }> {
  return applications
    .map((application) => ({ application, score: scoreApplication(application, listing) }))
    .sort((a, b) => {
      if (b.score.overall !== a.score.overall) return b.score.overall - a.score.overall;
      if (b.score.solvencyRatio !== a.score.solvencyRatio)
        return b.score.solvencyRatio - a.score.solvencyRatio;
      const compA = a.score.dimensions.find((d) => d.key === "completeness")?.score ?? 0;
      const compB = b.score.dimensions.find((d) => d.key === "completeness")?.score ?? 0;
      return compB - compA;
    });
}
