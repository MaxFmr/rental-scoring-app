"use client";

import { useMemo, useState } from "react";

import {
  CONTRACT_LABELS,
  GUARANTOR_LABELS,
  type ContractType,
  type GuarantorType,
} from "@/lib/types";
import { formatPercent } from "@/lib/format";

export function TenantForm({
  listingId,
  listingTitle,
  rent,
  requiredDocuments,
}: {
  listingId: string;
  listingTitle: string;
  rent: number;
  requiredDocuments: string[];
}) {
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const [form, setForm] = useState({
    applicantName: "",
    email: "",
    phone: "",
    householdSize: 1,
    coApplicants: 0,
    monthlyNetIncome: 0,
    contractType: "cdi_confirmed" as ContractType,
    trialPeriodPassed: true,
    seniorityMonths: 12,
    currentSituation: "locataire" as "locataire" | "proprietaire" | "heberge" | "autre",
    guarantorType: "none" as GuarantorType,
    guarantorMonthlyIncome: 0,
    desiredLeaseDurationMonths: 24,
    moveInDate: "",
    message: "",
  });
  const [documentsProvided, setDocumentsProvided] = useState<string[]>([]);

  const effortRate = useMemo(() => {
    if (!form.monthlyNetIncome || form.monthlyNetIncome <= 0) return null;
    return (rent / form.monthlyNetIncome) * 100;
  }, [form.monthlyNetIncome, rent]);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleDocument(doc: string) {
    setDocumentsProvided((docs) =>
      docs.includes(doc) ? docs.filter((d) => d !== doc) : [...docs, doc],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrors([]);

    const res = await fetch(`/api/listings/${listingId}/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, documentsProvided }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({ errors: ["Erreur inattendue."] }));
      setErrors(data.errors ?? ["Erreur inattendue."]);
      setSubmitting(false);
      return;
    }

    setDone(true);
    setSubmitting(false);
  }

  if (done) {
    return (
      <div className="card p-8 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-2xl text-brand-700">
          ✓
        </div>
        <h2 className="mt-4 text-xl font-semibold text-slate-900">Dossier envoyé !</h2>
        <p className="mt-2 text-slate-600">
          Merci, votre candidature pour « {listingTitle} » a bien été transmise au propriétaire.
        </p>
      </div>
    );
  }

  const isPhysicalGuarantor = form.guarantorType === "physical";
  const isCdiTrial = form.contractType === "cdi_trial";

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

      {/* Coordonnées */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Vos coordonnées</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="applicantName">
              Nom complet *
            </label>
            <input
              id="applicantName"
              className="input"
              value={form.applicantName}
              onChange={(e) => update("applicantName", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="email">
              E-mail *
            </label>
            <input
              id="email"
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="phone">
              Téléphone
            </label>
            <input
              id="phone"
              className="input"
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="householdSize">
              Personnes dans le foyer
            </label>
            <input
              id="householdSize"
              type="number"
              min={1}
              className="input"
              value={form.householdSize}
              onChange={(e) => update("householdSize", Number(e.target.value))}
            />
          </div>
          <div>
            <label className="label" htmlFor="coApplicants">
              Co-titulaires apportant des revenus
            </label>
            <input
              id="coApplicants"
              type="number"
              min={0}
              className="input"
              value={form.coApplicants}
              onChange={(e) => update("coApplicants", Number(e.target.value))}
            />
          </div>
        </div>
      </section>

      {/* Situation professionnelle & financière */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Situation professionnelle & revenus</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="monthlyNetIncome">
              Revenus nets mensuels du foyer (€) *
            </label>
            <input
              id="monthlyNetIncome"
              type="number"
              min={0}
              className="input"
              value={form.monthlyNetIncome || ""}
              onChange={(e) => update("monthlyNetIncome", Number(e.target.value))}
              required
            />
            {effortRate !== null && (
              <p
                className={`field-hint ${
                  effortRate > 40 ? "text-rose-600" : effortRate > 33 ? "text-amber-600" : "text-emerald-600"
                }`}
              >
                Taux d’effort estimé : {formatPercent(effortRate)} (loyer / revenus)
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="contractType">
              Type de contrat
            </label>
            <select
              id="contractType"
              className="input"
              value={form.contractType}
              onChange={(e) => update("contractType", e.target.value as ContractType)}
            >
              {(Object.keys(CONTRACT_LABELS) as ContractType[]).map((c) => (
                <option key={c} value={c}>
                  {CONTRACT_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="seniorityMonths">
              Ancienneté dans l’emploi (mois)
            </label>
            <input
              id="seniorityMonths"
              type="number"
              min={0}
              className="input"
              value={form.seniorityMonths}
              onChange={(e) => update("seniorityMonths", Number(e.target.value))}
            />
          </div>
          {isCdiTrial && (
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-600"
                  checked={form.trialPeriodPassed}
                  onChange={(e) => update("trialPeriodPassed", e.target.checked)}
                />
                Période d’essai validée
              </label>
            </div>
          )}
          <div>
            <label className="label" htmlFor="currentSituation">
              Situation actuelle de logement
            </label>
            <select
              id="currentSituation"
              className="input"
              value={form.currentSituation}
              onChange={(e) =>
                update(
                  "currentSituation",
                  e.target.value as "locataire" | "proprietaire" | "heberge" | "autre",
                )
              }
            >
              <option value="locataire">Locataire</option>
              <option value="proprietaire">Propriétaire</option>
              <option value="heberge">Hébergé</option>
              <option value="autre">Autre</option>
            </select>
          </div>
        </div>
      </section>

      {/* Garanties */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Garanties</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="guarantorType">
              Type de garantie
            </label>
            <select
              id="guarantorType"
              className="input"
              value={form.guarantorType}
              onChange={(e) => update("guarantorType", e.target.value as GuarantorType)}
            >
              {(Object.keys(GUARANTOR_LABELS) as GuarantorType[]).map((g) => (
                <option key={g} value={g}>
                  {GUARANTOR_LABELS[g]}
                </option>
              ))}
            </select>
          </div>
          {isPhysicalGuarantor && (
            <div>
              <label className="label" htmlFor="guarantorMonthlyIncome">
                Revenus nets mensuels du garant (€)
              </label>
              <input
                id="guarantorMonthlyIncome"
                type="number"
                min={0}
                className="input"
                value={form.guarantorMonthlyIncome || ""}
                onChange={(e) => update("guarantorMonthlyIncome", Number(e.target.value))}
              />
            </div>
          )}
        </div>
      </section>

      {/* Projet locatif */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold text-slate-900">Votre projet</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="desiredLeaseDurationMonths">
              Durée d’engagement souhaitée (mois)
            </label>
            <input
              id="desiredLeaseDurationMonths"
              type="number"
              min={1}
              className="input"
              value={form.desiredLeaseDurationMonths}
              onChange={(e) => update("desiredLeaseDurationMonths", Number(e.target.value))}
            />
          </div>
          <div>
            <label className="label" htmlFor="moveInDate">
              Date d’emménagement souhaitée
            </label>
            <input
              id="moveInDate"
              type="date"
              className="input"
              value={form.moveInDate}
              onChange={(e) => update("moveInDate", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="message">
              Message au propriétaire
            </label>
            <textarea
              id="message"
              className="input min-h-24"
              placeholder="Présentez votre situation en quelques mots."
              value={form.message}
              onChange={(e) => update("message", e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Pièces */}
      {requiredDocuments.length > 0 && (
        <section className="card p-6">
          <h2 className="text-lg font-semibold text-slate-900">Pièces justificatives</h2>
          <p className="mt-1 text-sm text-slate-500">
            Cochez les pièces que vous pouvez fournir. Un dossier complet permet au propriétaire
            d’étudier votre candidature sans revenir vers vous.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {requiredDocuments.map((doc) => (
              <label key={doc} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-600"
                  checked={documentsProvided.includes(doc)}
                  onChange={() => toggleDocument(doc)}
                />
                {doc}
              </label>
            ))}
          </div>
        </section>
      )}

      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Envoi…" : "Envoyer mon dossier"}
        </button>
      </div>
    </form>
  );
}
