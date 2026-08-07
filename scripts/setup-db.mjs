/**
 * One-off database setup: creates the tables and seeds a demo dataset.
 *
 * Usage:
 *   DATABASE_URL="postgres://..." npm run db:setup
 *
 * Idempotent: tables use CREATE TABLE IF NOT EXISTS and the seed uses
 * ON CONFLICT DO NOTHING, so re-running is safe and won't duplicate data.
 * Standalone ESM (no TypeScript imports) so it runs with plain `node`.
 */

import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Example: DATABASE_URL=postgres://user:pass@host/db npm run db:setup");
  process.exit(1);
}

const sql = postgres(url, { max: 1, prepare: false });

const STANDARD_DOCUMENTS = [
  "Pièce d'identité",
  "3 derniers bulletins de salaire",
  "Contrat de travail / attestation employeur",
  "Dernier avis d'imposition",
  "3 dernières quittances de loyer",
  "Justificatif de domicile",
  "RIB",
];

const demoListing = {
  id: "demo-maison-nantes",
  createdAt: "2026-02-01T09:00:00.000Z",
  status: "open",
  title: "Maison 4 pièces avec jardin",
  propertyType: "maison",
  city: "Nantes",
  postalCode: "44000",
  surface: 95,
  rooms: 4,
  rent: 1200,
  deposit: 1200,
  availableFrom: "2026-03-01",
  description:
    "Maison familiale de 95 m² avec jardin, proche écoles et transports. 3 chambres, garage.",
  minSolvencyRatio: 3,
  weights: { affordability: 40, stability: 20, guarantee: 20, completeness: 10, duration: 10 },
  requiredDocuments: [...STANDARD_DOCUMENTS],
};

const demoApplications = [
  {
    id: "demo-app-1",
    listingId: "demo-maison-nantes",
    createdAt: "2026-02-03T10:00:00.000Z",
    applicantName: "Camille Durand",
    email: "camille.durand@example.com",
    phone: "0611223344",
    householdSize: 3,
    coApplicants: 2,
    monthlyNetIncome: 4800,
    contractType: "cdi_confirmed",
    trialPeriodPassed: true,
    seniorityMonths: 60,
    currentSituation: "locataire",
    guarantorType: "visale",
    guarantorMonthlyIncome: 0,
    desiredLeaseDurationMonths: 36,
    moveInDate: "2026-03-01",
    documentsProvided: [...STANDARD_DOCUMENTS],
    message: "Famille avec deux enfants, en recherche d'un logement stable et durable.",
  },
  {
    id: "demo-app-2",
    listingId: "demo-maison-nantes",
    createdAt: "2026-02-04T11:00:00.000Z",
    applicantName: "Yanis Berger",
    email: "yanis.berger@example.com",
    phone: "0622334455",
    householdSize: 2,
    coApplicants: 1,
    monthlyNetIncome: 3400,
    contractType: "cdd",
    trialPeriodPassed: false,
    seniorityMonths: 8,
    currentSituation: "heberge",
    guarantorType: "physical",
    guarantorMonthlyIncome: 4200,
    desiredLeaseDurationMonths: 24,
    moveInDate: "2026-03-15",
    documentsProvided: STANDARD_DOCUMENTS.slice(0, 5),
    message: "En CDD longue durée avec un garant solide (mes parents).",
  },
  {
    id: "demo-app-3",
    listingId: "demo-maison-nantes",
    createdAt: "2026-02-05T12:00:00.000Z",
    applicantName: "Sofia Marchetti",
    email: "sofia.marchetti@example.com",
    phone: "0633445566",
    householdSize: 1,
    coApplicants: 0,
    monthlyNetIncome: 2000,
    contractType: "interim",
    trialPeriodPassed: false,
    seniorityMonths: 4,
    currentSituation: "locataire",
    guarantorType: "none",
    guarantorMonthlyIncome: 0,
    desiredLeaseDurationMonths: 12,
    moveInDate: "2026-04-01",
    documentsProvided: STANDARD_DOCUMENTS.slice(0, 2),
    message: "Mission d'intérim en cours, je peux fournir mes derniers bulletins.",
  },
];

try {
  await sql`
    CREATE TABLE IF NOT EXISTS listings (
      id          TEXT PRIMARY KEY,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      data        JSONB NOT NULL
    )`;
  await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS owner_id TEXT`;
  await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open'`;
  await sql`CREATE INDEX IF NOT EXISTS listings_owner_id_idx ON listings (owner_id)`;
  await sql`
    CREATE TABLE IF NOT EXISTS applications (
      id          TEXT PRIMARY KEY,
      listing_id  TEXT NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      data        JSONB NOT NULL
    )`;
  await sql`CREATE INDEX IF NOT EXISTS applications_listing_id_idx ON applications (listing_id)`;

  // owner_id stays NULL: the demo listing belongs to nobody until a real
  // account claims it with `npm run db:claim`.
  await sql`
    INSERT INTO listings (id, created_at, status, data)
    VALUES (${demoListing.id}, ${demoListing.createdAt}, 'open', ${sql.json(demoListing)})
    ON CONFLICT (id) DO NOTHING`;

  for (const app of demoApplications) {
    await sql`
      INSERT INTO applications (id, listing_id, created_at, data)
      VALUES (${app.id}, ${app.listingId}, ${app.createdAt}, ${sql.json(app)})
      ON CONFLICT (id) DO NOTHING`;
  }

  console.log("✓ Database ready. Tables created and demo data seeded (idempotent).");
} catch (err) {
  console.error("Database setup failed:", err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
