/**
 * Domain types shared across the app (forms, API, scoring engine, UI).
 *
 * Vocabulary is intentionally French-market oriented (loyer charges comprises,
 * garant Visale, GLI, taux d'effort) because that is the context in which the
 * scoring thresholds below are defensible.
 */

/** Type of employment contract of a tenant applicant. */
export type ContractType =
  | "cdi_confirmed" // CDI, période d'essai validée
  | "cdi_trial" // CDI, période d'essai en cours
  | "public_servant" // Fonctionnaire / titulaire
  | "retired" // Retraité
  | "independent" // Indépendant / freelance / gérant
  | "cdd" // CDD
  | "interim" // Intérim
  | "apprentice" // Alternance / apprentissage
  | "student" // Étudiant
  | "unemployed" // Sans emploi
  | "other";

/** Kind of rent guarantee attached to the file. */
export type GuarantorType =
  | "none" // Aucun garant
  | "physical" // Garant physique (personne se portant caution)
  | "visale" // Garantie Visale (Action Logement)
  | "gli" // Éligible à la Garantie Loyers Impayés (assurance)
  | "bank"; // Caution bancaire / dépôt bloqué

/**
 * Lifecycle state of a listing.
 *
 * `archived` keeps the listing and its applications readable by the owner but
 * stops accepting new ones — a landlord who found a tenant should not lose the
 * file they used to decide.
 */
export type ListingStatus = "open" | "archived";

/** A rental listing created by the landlord ("mise en location"). */
export interface Listing {
  id: string;
  createdAt: string; // ISO date

  /** Clerk user id of the landlord. Scopes every owner-facing query. */
  ownerId: string;
  status: ListingStatus;

  title: string;
  propertyType: "maison" | "appartement";
  city: string;
  postalCode: string;
  surface: number; // m²
  rooms: number;

  /** Loyer charges comprises, €/mois. Drives affordability scoring. */
  rent: number;
  /** Dépôt de garantie, €. */
  deposit: number;
  availableFrom: string; // ISO date
  description: string;

  /** Landlord requirement: minimum income / rent ratio (default 3). */
  minSolvencyRatio: number;

  /** Weight (0-100, relative) of each scoring dimension. */
  weights: ScoringWeights;

  /** Documents the landlord expects in a complete file. */
  requiredDocuments: string[];
}

/** A tenant application ("dossier locataire") for a given listing. */
export interface Application {
  id: string;
  listingId: string;
  createdAt: string; // ISO date

  applicantName: string;
  email: string;
  phone: string;

  /** Number of people who will live in the property. */
  householdSize: number;
  /** Number of co-applicants contributing income (colocataires/conjoint). */
  coApplicants: number;

  /** Total net monthly income of the household, €. */
  monthlyNetIncome: number;

  contractType: ContractType;
  /** Only meaningful for cdi_trial; true = trial period already passed. */
  trialPeriodPassed: boolean;
  /** Seniority in the current job, in months. */
  seniorityMonths: number;

  currentSituation: "locataire" | "proprietaire" | "heberge" | "autre";

  guarantorType: GuarantorType;
  /** Net monthly income of the physical guarantor, € (0 if not applicable). */
  guarantorMonthlyIncome: number;

  desiredLeaseDurationMonths: number;
  moveInDate: string; // ISO date

  /** Subset of listing.requiredDocuments the applicant declares as provided. */
  documentsProvided: string[];

  message: string;
}

export interface ScoringWeights {
  affordability: number; // solvabilité / taux d'effort
  stability: number; // stabilité professionnelle
  guarantee: number; // garanties (garant, Visale, GLI...)
  completeness: number; // complétude du dossier
  duration: number; // durée d'engagement souhaitée
}

export type FlagKind = "green" | "warn" | "red";

export interface ScoreFlag {
  kind: FlagKind;
  label: string;
}

export interface ScoredDimension {
  key: keyof ScoringWeights;
  label: string;
  score: number; // 0-100
  weight: number; // effective relative weight used
  detail: string; // human-readable explanation
}

export type ScoreTier = "excellent" | "good" | "review" | "risky";

export interface ScoreResult {
  overall: number; // 0-100, weighted
  tier: ScoreTier;
  tierLabel: string;
  effortRate: number; // rent / income, as a percentage (0-100+)
  solvencyRatio: number; // income / rent
  dimensions: ScoredDimension[];
  flags: ScoreFlag[];
}

/** Default relative weights — affordability dominates, as in real screening. */
export const DEFAULT_WEIGHTS: ScoringWeights = {
  affordability: 40,
  stability: 20,
  guarantee: 20,
  completeness: 10,
  duration: 10,
};

/** Standard French rental file document checklist. */
export const STANDARD_DOCUMENTS: string[] = [
  "Pièce d'identité",
  "3 derniers bulletins de salaire",
  "Contrat de travail / attestation employeur",
  "Dernier avis d'imposition",
  "3 dernières quittances de loyer",
  "Justificatif de domicile",
  "RIB",
];

export const CONTRACT_LABELS: Record<ContractType, string> = {
  cdi_confirmed: "CDI (période d'essai validée)",
  cdi_trial: "CDI (période d'essai en cours)",
  public_servant: "Fonctionnaire / titulaire",
  retired: "Retraité",
  independent: "Indépendant / freelance",
  cdd: "CDD",
  interim: "Intérim",
  apprentice: "Alternance / apprentissage",
  student: "Étudiant",
  unemployed: "Sans emploi",
  other: "Autre",
};

export const GUARANTOR_LABELS: Record<GuarantorType, string> = {
  none: "Aucun garant",
  physical: "Garant physique (caution)",
  visale: "Garantie Visale",
  gli: "Éligible GLI (assurance loyers impayés)",
  bank: "Caution bancaire",
};
