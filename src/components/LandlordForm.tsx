"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { DEFAULT_WEIGHTS, STANDARD_DOCUMENTS, type Listing, type ScoringWeights } from "@/lib/types";

const WEIGHT_LABELS: Record<keyof ScoringWeights, string> = {
  affordability: "Solvabilité",
  stability: "Stabilité pro",
  guarantee: "Garanties",
  completeness: "Dossier complet",
  duration: "Durée d’engagement",
};

/**
 * Publishing and editing a listing take exactly the same fields, so one form
 * serves both. Passing `listing` switches it to edit mode; the only differences
 * are the initial values, the HTTP verb, and the wording.
 */
export function LandlordForm({ listing }: { listing?: Listing }) {
  const router = useRouter();
  const isEdit = listing !== undefined;
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const [form, setForm] = useState({
    title: listing?.title ?? "",
    propertyType: (listing?.propertyType ?? "maison") as "maison" | "appartement",
    city: listing?.city ?? "",
    postalCode: listing?.postalCode ?? "",
    surface: listing?.surface ?? 90,
    rooms: listing?.rooms ?? 4,
    rent: listing?.rent ?? 1000,
    deposit: listing?.deposit ?? 1000,
    availableFrom: listing?.availableFrom ?? "",
    description: listing?.description ?? "",
    minSolvencyRatio: listing?.minSolvencyRatio ?? 3,
  });
  const [weights, setWeights] = useState<ScoringWeights>({
    ...(listing?.weights ?? DEFAULT_WEIGHTS),
  });
  const [documents, setDocuments] = useState<string[]>([
    ...(listing?.requiredDocuments ?? STANDARD_DOCUMENTS),
  ]);

  const weightTotal = useMemo(
    () => Object.values(weights).reduce((a, b) => a + b, 0) || 1,
    [weights],
  );

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleDocument(doc: string) {
    setDocuments((docs) =>
      docs.includes(doc) ? docs.filter((d) => d !== doc) : [...docs, doc],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrors([]);

    const res = await fetch(isEdit ? `/api/listings/${listing.id}` : "/api/listings", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, weights, requiredDocuments: documents }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({ errors: ["Erreur inattendue."] }));
      setErrors(data.errors ?? ["Erreur inattendue."]);
      setSubmitting(false);
      return;
    }

    const { listing: saved } = await res.json();
    router.push(`/listings/${saved.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errors.length > 0 && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <ul className="list-disc pl-5">
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Bien */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Le bien</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="title">
              Titre de l’annonce *
            </label>
            <input
              id="title"
              className="input"
              placeholder="Maison 4 pièces avec jardin"
              value={form.title}
              onChange={(e) => update("title", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="propertyType">
              Type de bien
            </label>
            <select
              id="propertyType"
              className="input"
              value={form.propertyType}
              onChange={(e) => update("propertyType", e.target.value as "maison" | "appartement")}
            >
              <option value="maison">Maison</option>
              <option value="appartement">Appartement</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="surface">
                Surface (m²)
              </label>
              <input
                id="surface"
                type="number"
                min={1}
                className="input"
                value={form.surface}
                onChange={(e) => update("surface", Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="rooms">
                Pièces
              </label>
              <input
                id="rooms"
                type="number"
                min={1}
                className="input"
                value={form.rooms}
                onChange={(e) => update("rooms", Number(e.target.value))}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="city">
              Ville *
            </label>
            <input
              id="city"
              className="input"
              value={form.city}
              onChange={(e) => update("city", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="postalCode">
              Code postal
            </label>
            <input
              id="postalCode"
              className="input"
              value={form.postalCode}
              onChange={(e) => update("postalCode", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="description">
              Description
            </label>
            <textarea
              id="description"
              className="input min-h-24"
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Conditions financières */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Conditions financières</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="rent">
              Loyer charges comprises (€/mois) *
            </label>
            <input
              id="rent"
              type="number"
              min={1}
              className="input"
              value={form.rent}
              onChange={(e) => update("rent", Number(e.target.value))}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="deposit">
              Dépôt de garantie (€)
            </label>
            <input
              id="deposit"
              type="number"
              min={0}
              className="input"
              value={form.deposit}
              onChange={(e) => update("deposit", Number(e.target.value))}
            />
          </div>
          <div>
            <label className="label" htmlFor="availableFrom">
              Disponible à partir du
            </label>
            <input
              id="availableFrom"
              type="date"
              className="input"
              value={form.availableFrom}
              onChange={(e) => update("availableFrom", e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="minSolvencyRatio">
              Exigence de solvabilité (× loyer)
            </label>
            <input
              id="minSolvencyRatio"
              type="number"
              min={1}
              step={0.5}
              className="input"
              value={form.minSolvencyRatio}
              onChange={(e) => update("minSolvencyRatio", Number(e.target.value))}
            />
            <p className="field-hint">Usage courant : 3× le loyer (taux d’effort ≤ 33 %).</p>
          </div>
        </div>
      </section>

      {/* Pondération du scoring */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Priorités de sélection</h2>
        <p className="mt-1 text-sm text-slate-500">
          Ajustez l’importance de chaque critère. Le classement des candidats en tiendra compte.
        </p>
        <div className="mt-4 space-y-4">
          {(Object.keys(weights) as Array<keyof ScoringWeights>).map((key) => (
            <div key={key}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">{WEIGHT_LABELS[key]}</span>
                <span className="tabular-nums text-slate-500">
                  {Math.round((weights[key] / weightTotal) * 100)} %
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={weights[key]}
                onChange={(e) =>
                  setWeights((w) => ({ ...w, [key]: Number(e.target.value) }))
                }
                className="w-full accent-brand-600"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Pièces demandées */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Pièces demandées au candidat</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {STANDARD_DOCUMENTS.map((doc) => (
            <label key={doc} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                checked={documents.includes(doc)}
                onChange={() => toggleDocument(doc)}
              />
              {doc}
            </label>
          ))}
        </div>
      </section>

      <div className="flex justify-end gap-3">
        {isEdit && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => router.push(`/listings/${listing.id}`)}
            disabled={submitting}
          >
            Annuler
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={submitting}>
          {isEdit
            ? submitting
              ? "Enregistrement…"
              : "Enregistrer les modifications"
            : submitting
              ? "Publication…"
              : "Publier le bien"}
        </button>
      </div>
    </form>
  );
}
