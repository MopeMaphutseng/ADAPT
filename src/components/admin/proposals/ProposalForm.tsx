"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ClientError } from "@/lib/client";
import { Field } from "@/components/admin/fields";
import { PROPOSAL_SERVICES } from "@/lib/proposals/catalog";
import { PROPOSAL_THEMES } from "@/lib/proposals/themes";
import { PROPOSAL_TEMPLATES, getProposalTemplate, renderProposalTemplate } from "@/lib/proposals/templates";
import type { ProposalProfileDto } from "@/lib/proposals/dto";
import { ErrorBanner } from "@/components/admin/proposals/ProposalBits";

interface Created {
  id: string;
  number: string;
}

interface FormState {
  templateId: string;
  companyName: string;
  contactName: string;
  contactRole: string;
  contactEmail: string;
  industry: string;
  companyContext: string;
  opportunity: string;
  sourceLetter: string;
  tone: string;
  relationship: string;
  theme: string;
  selectedServiceIds: string[];
  bespokeScope: string;
  desiredOutcome: string;
  callToAction: string;
  useAi: boolean;
}

const INITIAL_FORM: FormState = {
  templateId: "blank",
  companyName: "",
  contactName: "",
  contactRole: "",
  contactEmail: "",
  industry: "",
  companyContext: "",
  opportunity: "",
  sourceLetter: "",
  tone: "executive",
  relationship: "new",
  theme: "adapt",
  selectedServiceIds: [],
  bespokeScope: "",
  desiredOutcome: "",
  callToAction: "",
  useAi: false,
};

function sampleForTemplate(id: string, profile: ProposalProfileDto | null): string {
  if (id === "blank") return "";
  return renderProposalTemplate(id, {
    companyName: "Example Company (Pty) Ltd",
    contactName: "Thabo Mokoena",
    industry: "operations",
    companyContext: "They manage a growing team and need clearer visibility across daily work.",
    opportunity: "a practical system that brings reporting, decisions and delivery into one place",
    bespokeScope: "A short pilot focused on one high-value workflow.",
    desiredOutcome: "faster decisions, less manual follow-up and clearer accountability",
    callToAction: "a 20-minute discovery call this week",
    selectedServiceIds: getProposalTemplate(id)?.recommendedServiceIds ?? [],
    profile: profile ?? undefined,
  });
}

export function ProposalForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<ProposalProfileDto | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState("blank");
  const [form, setForm] = useState<FormState>(INITIAL_FORM);

  useEffect(() => {
    let active = true;
    api<ProposalProfileDto>("/api/admin/proposals/profile")
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function applyTemplate() {
    const template = getProposalTemplate(selectedTemplateId);
    if (!template) return;
    setForm((prev) => ({
      ...prev,
      templateId: selectedTemplateId,
      tone: template.tone,
      relationship: template.relationship,
      theme: template.theme,
      selectedServiceIds: [...template.recommendedServiceIds],
      sourceLetter: renderProposalTemplate(selectedTemplateId, { ...prev, profile: profile ?? undefined }),
    }));
  }

  const selectedTemplate = getProposalTemplate(selectedTemplateId) ?? PROPOSAL_TEMPLATES[0];
  const preview = sampleForTemplate(selectedTemplateId, profile);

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
          templateId: form.templateId !== "blank" ? form.templateId : undefined,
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
            Paste a letter you already wrote or give a short brief. The system combines it with ADAPT&apos;s brand profile, selected services, proof points and next steps into one polished letter. You can edit every line before approval.
          </p>
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Writing…" : "Write proposal"}
        </button>
      </div>

      <ErrorBanner message={error} />

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Letter templates</h2>
          <p className="mt-1 text-xs text-slate-400">
            Select a template, review the expected layout, then click <span className="text-slate-200">Use this template</span>. Nothing changes your letter until you apply it.
          </p>
        </div>
        <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="grid gap-3 md:grid-cols-2">
            {PROPOSAL_TEMPLATES.map((template) => {
              const active = selectedTemplateId === template.id;
              const applied = form.templateId === template.id;
              return (
                <button
                  key={template.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedTemplateId(template.id)}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    active
                      ? "border-accent-500/70 bg-accent-500/10"
                      : "border-slate-800 bg-ink-900 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-white">{template.label}</p>
                    {applied ? (
                      <span className="rounded-full bg-accent-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-300">
                        Applied
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{template.description}</p>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-slate-800 bg-ink-950/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-accent-300">Expected outcome</p>
                <p className="mt-1 text-sm font-medium text-white">{selectedTemplate.label}</p>
                <p className="mt-1 text-xs text-slate-400">
                  Preview layout with sample details. Your real details replace these when you apply the template.
                </p>
              </div>
              <button type="button" className="btn-secondary" onClick={applyTemplate}>
                Use this template
              </button>
            </div>
            <div className="mt-4 max-h-[28rem] overflow-auto rounded-md border border-slate-800 bg-white p-4">
              {preview ? (
                <pre className="whitespace-pre-wrap font-sans text-[11px] leading-6 text-slate-800">{preview}</pre>
              ) : (
                <p className="text-sm text-slate-500">Start from a blank letter. Nothing will be prefilled.</p>
              )}
            </div>
          </div>
        </div>
      </section>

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
          <div className="grid gap-4 sm:grid-cols-3">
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
            <Field id="theme" label="Letter colour">
              <select
                id="theme"
                className="input"
                value={form.theme}
                onChange={(e) => set("theme", e.target.value)}
              >
                {PROPOSAL_THEMES.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </section>

      <section className="card space-y-5 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Your written letter</h2>
        <Field
          id="sourceLetter"
          label="Already written letter"
          hint="Paste or edit your letter here. If you apply a template, it fills this box and you can still change every word before saving."
        >
          <textarea
            id="sourceLetter"
            className="input min-h-56 font-mono text-xs leading-relaxed"
            maxLength={30000}
            value={form.sourceLetter}
            onChange={(e) => set("sourceLetter", e.target.value)}
            placeholder="Subject: ...\n\nDear ...\n\nYour existing letter..."
          />
        </Field>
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
          required={!form.sourceLetter.trim()}
          hint="Be direct. This becomes the lead idea in the letter. Required only when you have not pasted a letter."
        >
          <textarea
            id="opportunity"
            className="input min-h-28"
            required={!form.sourceLetter.trim()}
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
        <p className="max-w-2xl text-sm text-slate-400">
          No AI subscription or API key is needed. Your draft is refined locally from the information above, then every word stays editable and approval-gated.
        </p>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Writing…" : "Write proposal"}
        </button>
      </div>
    </form>
  );
}
