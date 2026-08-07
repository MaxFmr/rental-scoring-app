/**
 * Boundary validation for incoming JSON payloads (landlord & tenant forms).
 *
 * The system-boundary is the only place we distrust input, so coercion and
 * defaulting live here — the rest of the app works with well-typed objects.
 * Kept dependency-free (no Zod) to stay install-light; the checks are explicit.
 */

import {
  CONTRACT_LABELS,
  DEFAULT_WEIGHTS,
  GUARANTOR_LABELS,
  STANDARD_DOCUMENTS,
  type Application,
  type ContractType,
  type GuarantorType,
  type Listing,
} from "./types";
import type { NewApplicationInput, NewListingInput } from "./db";

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

function toNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

const CONTRACT_TYPES = Object.keys(CONTRACT_LABELS) as ContractType[];
const GUARANTOR_TYPES = Object.keys(GUARANTOR_LABELS) as GuarantorType[];

// --- Listing ----------------------------------------------------------------

export function parseNewListing(body: unknown): ParseResult<NewListingInput> {
  const errors: string[] = [];
  const b = (body ?? {}) as Record<string, unknown>;

  const title = toStr(b.title);
  if (!title) errors.push("Le titre de l'annonce est obligatoire.");

  const city = toStr(b.city);
  if (!city) errors.push("La ville est obligatoire.");

  const rent = toNumber(b.rent);
  if (rent <= 0) errors.push("Le loyer doit être un montant positif.");

  const propertyType = b.propertyType === "appartement" ? "appartement" : "maison";

  const rawWeights = (b.weights ?? {}) as Record<string, unknown>;
  const weights = {
    affordability: toNumber(rawWeights.affordability, DEFAULT_WEIGHTS.affordability),
    stability: toNumber(rawWeights.stability, DEFAULT_WEIGHTS.stability),
    guarantee: toNumber(rawWeights.guarantee, DEFAULT_WEIGHTS.guarantee),
    completeness: toNumber(rawWeights.completeness, DEFAULT_WEIGHTS.completeness),
    duration: toNumber(rawWeights.duration, DEFAULT_WEIGHTS.duration),
  };
  for (const [k, v] of Object.entries(weights)) {
    if (v < 0) errors.push(`Le poids "${k}" ne peut pas être négatif.`);
  }

  if (errors.length) return { ok: false, errors };

  const documents = toStringArray(b.requiredDocuments);

  const value: NewListingInput = {
    title,
    propertyType,
    city,
    postalCode: toStr(b.postalCode),
    surface: toNumber(b.surface),
    rooms: toNumber(b.rooms),
    rent,
    deposit: toNumber(b.deposit, rent),
    availableFrom: toStr(b.availableFrom),
    description: toStr(b.description),
    minSolvencyRatio: toNumber(b.minSolvencyRatio, 3) || 3,
    weights,
    requiredDocuments: documents.length ? documents : [...STANDARD_DOCUMENTS],
  };

  return { ok: true, value };
}

// --- Application ------------------------------------------------------------

export function parseNewApplication(
  body: unknown,
  listing: Listing,
): ParseResult<NewApplicationInput> {
  const errors: string[] = [];
  const b = (body ?? {}) as Record<string, unknown>;

  const applicantName = toStr(b.applicantName);
  if (!applicantName) errors.push("Le nom du candidat est obligatoire.");

  const email = toStr(b.email);
  if (!email || !email.includes("@")) errors.push("Une adresse e-mail valide est obligatoire.");

  const monthlyNetIncome = toNumber(b.monthlyNetIncome);
  if (monthlyNetIncome <= 0) errors.push("Les revenus nets mensuels sont obligatoires.");

  const contractType: ContractType = CONTRACT_TYPES.includes(b.contractType as ContractType)
    ? (b.contractType as ContractType)
    : "other";

  const guarantorType: GuarantorType = GUARANTOR_TYPES.includes(b.guarantorType as GuarantorType)
    ? (b.guarantorType as GuarantorType)
    : "none";

  const currentSituation = (["locataire", "proprietaire", "heberge", "autre"] as const).includes(
    b.currentSituation as never,
  )
    ? (b.currentSituation as Application["currentSituation"])
    : "autre";

  if (errors.length) return { ok: false, errors };

  // Only keep declared documents that the listing actually requests.
  const requestedSet = new Set(listing.requiredDocuments);
  const documentsProvided = toStringArray(b.documentsProvided).filter((d) => requestedSet.has(d));

  const value: NewApplicationInput = {
    listingId: listing.id,
    applicantName,
    email,
    phone: toStr(b.phone),
    householdSize: toNumber(b.householdSize, 1) || 1,
    coApplicants: toNumber(b.coApplicants, 0),
    monthlyNetIncome,
    contractType,
    trialPeriodPassed: Boolean(b.trialPeriodPassed),
    seniorityMonths: toNumber(b.seniorityMonths, 0),
    currentSituation,
    guarantorType,
    guarantorMonthlyIncome: toNumber(b.guarantorMonthlyIncome, 0),
    desiredLeaseDurationMonths: toNumber(b.desiredLeaseDurationMonths, 12) || 12,
    moveInDate: toStr(b.moveInDate),
    documentsProvided,
    message: toStr(b.message),
  };

  return { ok: true, value };
}
