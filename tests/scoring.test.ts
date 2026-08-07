/**
 * Unit tests for the scoring engine.
 *
 * Runnable with zero dependencies on Node 22+:
 *   node --experimental-strip-types --test tests/scoring.test.ts
 *
 * Note: imports use explicit `.ts` extensions because Node's native type
 * stripping (unlike tsc/Next) requires them. `tests/` is excluded from the
 * Next/tsconfig build, so this does not clash with the app's imports.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { rankApplications, scoreApplication } from "../src/lib/scoring.ts";
import {
  DEFAULT_WEIGHTS,
  STANDARD_DOCUMENTS,
  type Application,
  type ContractType,
  type GuarantorType,
  type Listing,
} from "../src/lib/types.ts";

// --- Builders ---------------------------------------------------------------

function makeListing(overrides: Partial<Listing> = {}): Listing {
  return {
    id: "listing-1",
    createdAt: "2026-01-01T00:00:00.000Z",
    title: "Maison 4 pièces",
    propertyType: "maison",
    city: "Nantes",
    postalCode: "44000",
    surface: 90,
    rooms: 4,
    rent: 1000,
    deposit: 1000,
    availableFrom: "2026-02-01T00:00:00.000Z",
    description: "",
    minSolvencyRatio: 3,
    weights: { ...DEFAULT_WEIGHTS },
    requiredDocuments: [...STANDARD_DOCUMENTS],
    ...overrides,
  };
}

function makeApplication(overrides: Partial<Application> = {}): Application {
  return {
    id: "app-1",
    listingId: "listing-1",
    createdAt: "2026-01-02T00:00:00.000Z",
    applicantName: "Test",
    email: "test@example.com",
    phone: "0600000000",
    householdSize: 2,
    coApplicants: 1,
    monthlyNetIncome: 3000,
    contractType: "cdi_confirmed" as ContractType,
    trialPeriodPassed: true,
    seniorityMonths: 24,
    currentSituation: "locataire",
    guarantorType: "none" as GuarantorType,
    guarantorMonthlyIncome: 0,
    desiredLeaseDurationMonths: 36,
    moveInDate: "2026-02-01T00:00:00.000Z",
    documentsProvided: [...STANDARD_DOCUMENTS],
    message: "",
    ...overrides,
  };
}

// --- Tests ------------------------------------------------------------------

test("a strong candidate scores as excellent", () => {
  const listing = makeListing();
  const app = makeApplication({
    monthlyNetIncome: 4000, // 4x rent
    contractType: "cdi_confirmed",
    guarantorType: "visale",
    desiredLeaseDurationMonths: 36,
    documentsProvided: [...STANDARD_DOCUMENTS],
  });
  const score = scoreApplication(app, listing);
  assert.equal(score.tier, "excellent");
  assert.ok(score.overall >= 80, `expected >= 80, got ${score.overall}`);
  assert.equal(score.solvencyRatio, 4);
});

test("a weak candidate scores as risky", () => {
  const listing = makeListing();
  const app = makeApplication({
    monthlyNetIncome: 1500, // 1.5x rent
    contractType: "unemployed",
    guarantorType: "none",
    guarantorMonthlyIncome: 0,
    desiredLeaseDurationMonths: 9,
    documentsProvided: ["RIB"], // 1/7
  });
  const score = scoreApplication(app, listing);
  assert.equal(score.tier, "risky");
  assert.ok(score.overall < 50, `expected < 50, got ${score.overall}`);
});

test("effort rate above 40% raises a red flag", () => {
  const listing = makeListing({ rent: 1000 });
  const app = makeApplication({ monthlyNetIncome: 2000 }); // 50% effort rate
  const score = scoreApplication(app, listing);
  assert.equal(score.effortRate, 50);
  assert.ok(score.flags.some((f) => f.kind === "red" && /taux d'effort/i.test(f.label)));
});

test("no guarantor + income below required ratio is a red flag", () => {
  const listing = makeListing({ minSolvencyRatio: 3 });
  const app = makeApplication({ monthlyNetIncome: 2500, guarantorType: "none" }); // 2.5x
  const score = scoreApplication(app, listing);
  assert.ok(
    score.flags.some((f) => f.kind === "red" && /aucun garant/i.test(f.label)),
    "expected a red flag about missing guarantor",
  );
});

test("Visale guarantee yields a perfect guarantee sub-score", () => {
  const listing = makeListing();
  const app = makeApplication({ guarantorType: "visale" });
  const score = scoreApplication(app, listing);
  const guarantee = score.dimensions.find((d) => d.key === "guarantee");
  assert.equal(guarantee?.score, 100);
});

test("a physical guarantor is scored by their own income/rent ratio", () => {
  const listing = makeListing({ rent: 1000 });
  const weak = scoreApplication(
    makeApplication({ guarantorType: "physical", guarantorMonthlyIncome: 1500 }),
    listing,
  );
  const strong = scoreApplication(
    makeApplication({ guarantorType: "physical", guarantorMonthlyIncome: 5000 }),
    listing,
  );
  const weakG = weak.dimensions.find((d) => d.key === "guarantee")!.score;
  const strongG = strong.dimensions.find((d) => d.key === "guarantee")!.score;
  assert.ok(strongG > weakG, `expected ${strongG} > ${weakG}`);
});

test("completeness reflects the fraction of documents provided", () => {
  const listing = makeListing({ requiredDocuments: ["A", "B", "C", "D"] });
  const app = makeApplication({ documentsProvided: ["A", "B"] }); // 2/4
  const score = scoreApplication(app, listing);
  const completeness = score.dimensions.find((d) => d.key === "completeness");
  assert.equal(completeness?.score, 50);
});

test("weights are normalized and zeroed weights do not crash", () => {
  const listing = makeListing({
    weights: { affordability: 0, stability: 0, guarantee: 0, completeness: 0, duration: 0 },
  });
  const score = scoreApplication(makeApplication(), listing);
  assert.ok(Number.isFinite(score.overall));
  // Effective weights should sum to ~100 even after normalization guard.
  const sum = score.dimensions.reduce((acc, d) => acc + d.weight, 0);
  assert.ok(sum >= 99 && sum <= 101, `weights sum should be ~100, got ${sum}`);
});

test("ranking orders the best candidate first", () => {
  const listing = makeListing();
  const best = makeApplication({
    id: "best",
    monthlyNetIncome: 4500,
    contractType: "cdi_confirmed",
    guarantorType: "gli",
  });
  const mid = makeApplication({
    id: "mid",
    monthlyNetIncome: 3000,
    contractType: "cdd",
    guarantorType: "physical",
    guarantorMonthlyIncome: 3000,
  });
  const worst = makeApplication({
    id: "worst",
    monthlyNetIncome: 1600,
    contractType: "interim",
    guarantorType: "none",
    documentsProvided: [],
  });
  const ranked = rankApplications([mid, worst, best], listing);
  assert.deepEqual(
    ranked.map((r) => r.application.id),
    ["best", "mid", "worst"],
  );
  // Scores must be monotonically non-increasing.
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1].score.overall >= ranked[i].score.overall);
  }
});

test("a landlord requiring 4x rent penalizes a 3x candidate via minSolvencyRatio flag", () => {
  const strictListing = makeListing({ minSolvencyRatio: 4 });
  const app = makeApplication({ monthlyNetIncome: 3000, guarantorType: "none" }); // 3x
  const score = scoreApplication(app, strictListing);
  assert.ok(score.flags.some((f) => f.kind === "red"));
});
