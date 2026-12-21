"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ClientError } from "@/lib/client";
import { Field } from "@/components/admin/fields";
import { PROPOSAL_SERVICES } from "@/lib/proposals/catalog";
import { ErrorBanner } from "@/components/admin/proposals/ProposalBits";

interface Created {
  id: string;
  number: string;
}

export function ProposalForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    companyName: "",
    contactName: "",
    contactRole: "",
    contactEmail: "",
    industry: "",
    companyContext: "",
    opportunity: "",
    tone: "executive",
    relationship: "new",
    selectedServiceIds: [] as string[],
    bespokeScope: "",
    desiredOutcome: "",
    callToAction: "",
    useAi: true,
  });

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleService(id: string) {
    set(
      "selectedServiceIds",
      form.selectedServiceIds.includes(id)
        ? form.selectedServiceIds.filter((value) => value !== id)
        : [...form.selectedServiceIds, id],
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await api<Created>("/api/admin/proposals", {
        method: "POST",
        body: {
          ...form,
          idempotencyKey:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : undefined,
        },
      });
      router.push(`/admin/proposals/${result.id}`);
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not create the proposal.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Write a proposal letter</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            Give the brief. The system turns it into a structured, confident letter with ADAPT&apos;s brand voice, selected services, proof points and next steps. You can edit every line before approval.
          </p>
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Writing…" : "Write proposal"}
        </button>
      </div>

      <ErrorBanner message={error} />

      <section className="card space-y-5 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Recipient</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Field id="companyName" label="Company name" required>
            <input
              id="companyName"
              className="input"
              required
              maxLength={160}
              value={form.companyName}
              onChange={(e) => set("companyName", e.target.value)}
              placeholder="e.g. Lithunya Holdings"
            />
          </Field>
          <Field id="contactEmail" label="Contact email" required>
            <input
              id="contactEmail"
              type="email"
              className="input"
              required
              maxLength={160}
              value={form.contactEmail}
              onChange={(e) => set("contactEmail", e.target.value)}
              placeholder="name@company.com"
            />
          </Field>
          <Field id="contactName" label="Contact name">
            <input
              id="contactName"
              className="input"
              maxLength={120}
              value={form.contactName}
              onChange={(e) => set("contactName", e.target.value)}
              placeholder="e.g. Mr. Thabo Mokoena"
            />
          </Field>
          <Field id="contactRole" label="Contact role">
            <input
              id="contactRole"
              className="input"
              maxLength={120}
              value={form.contactRole}
              onChange={(e) => set("contactRole", e.target.value)}
              placeholder="e.g. Operations Director"
            />
          </Field>
          <Field id="industry" label="Industry / sector">
            <input
              id="industry"
              className="input"
              maxLength={160}
              value={form.industry}
              onChange={(e) => set("industry", e.target.value)}
              placeholder="e.g. Manufacturing, agriculture, higher education"
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="tone" label="Tone">
              <select
                id="tone"
                className="input"
                value={form.tone}
                onChange={(e) => set("tone", e.target.value)}
              >
                <option value="executive">Executive</option>
                <option value="confident">Confident</option>
                <option value="partnership">Partnership</option>
              </select>
            </Field>
            <Field id="relationship" label="Relationship">
              <select
                id="relationship"
                className="input"
                value={form.relationship}
                onChange={(e) => set("relationship", e.target.value)}
              >
                <option value="new">New lead</option>
                <option value="existing">Existing client</option>
                <option value="referral">Referral</option>
              </select>
            </Field>
          </div>
        </div>
      </section>

      <section className="card space-y-5 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Opportunity brief</h2>
        <Field
          id="companyContext"
          label="What you know about the company"
          hint="One or two factual sentences. The writer will not invent details."
        >
          <textarea
            id="companyContext"
            className="input min-h-24"
            maxLength={3000}
            value={form.companyContext}
            onChange={(e) => set("companyContext", e.target.value)}
            placeholder="Their current projects, priorities or operating context…"
          />
        </Field>
        <Field
          id="opportunity"
          label="The opportunity or problem"
          required
          hint="Be direct. This becomes the lead idea in the letter."
        >
          <textarea
            id="opportunity"
            className="input min-h-28"
            required
            maxLength={3000}
            value={form.opportunity}
            onChange={(e) => set("opportunity", e.target.value)}
            placeholder="They need a practical way to monitor sites and act on the data…"
          />
        </Field>
        <Field id="bespokeScope" label="Any bespoke scope to include">
          <textarea
            id="bespokeScope"
            className="input min-h-24"
            maxLength={4000}
            value={form.bespokeScope}
            onChange={(e) => set("bespokeScope", e.target.value)}
            placeholder="Specific deliverables, constraints or timelines mentioned in conversation…"
          />
        </Field>
        <div className="grid gap-5 md:grid-cols-2">
          <Field id="desiredOutcome" label="Desired outcome">
            <input
              id="desiredOutcome"
              className="input"
              maxLength={1000}
              value={form.desiredOutcome}
              onChange={(e) => set("desiredOutcome", e.target.value)}
              placeholder="Faster decisions from live field data"
            />
          </Field>
          <Field id="callToAction" label="Preferred next action">
            <input
              id="callToAction"
              className="input"
              maxLength={1000}
              value={form.callToAction}
              onChange={(e) => set("callToAction", e.target.value)}
              placeholder="A 20-minute discovery call this week"
            />
          </Field>
        </div>
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Services to include</h2>
          <p className="text-xs text-slate-500">
            {form.selectedServiceIds.length} selected · at least one required
          </p>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {PROPOSAL_SERVICES.map((service) => {
            const checked = form.selectedServiceIds.includes(service.id);
            return (
              <label
                key={service.id}
                className={`cursor-pointer rounded-lg border px-4 py-3 transition-colors ${
                  checked
                    ? "border-accent-500/60 bg-accent-500/10"
                    : "border-slate-800 bg-ink-900 hover:border-slate-700"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 accent-cyan-500"
                    checked={checked}
                    onChange={() => toggleService(service.id)}
                  />
                  <div>
                    <p className="text-sm font-medium text-white">{service.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{service.summary}</p>
                    <p className="mt-2 text-[11px] uppercase tracking-wider text-accent-300">
                      {service.category}
                    </p>
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="flex max-w-2xl items-start gap-3 text-sm text-slate-400">
          <input
            type="checkbox"
            className="mt-1 accent-cyan-500"
            checked={form.useAi}
            onChange={(e) => set("useAi", e.target.checked)}
          />
          <span>
            Use ChatGPT to polish the draft. It only sees this brief and the ADAPT service catalogue, never your admin account. Every word stays editable and approval-gated.
          </span>
        </label>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Writing…" : "Write proposal"}
        </button>
      </div>
    </form>
  );
}
