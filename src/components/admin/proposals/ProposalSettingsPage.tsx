"use client";

import { useEffect, useRef, useState } from "react";
import { api, apiGet, ClientError } from "@/lib/client";
import { Field } from "@/components/admin/fields";
import { ErrorBanner } from "@/components/admin/proposals/ProposalBits";
import type { ProposalProfileDto } from "@/lib/proposals/dto";
import { PROPOSAL_THEMES } from "@/lib/proposals/themes";

function lines(value: string[]): string {
  return value.join("\n");
}

function splitLines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function ProposalSettingsPage() {
  const [profile, setProfile] = useState<ProposalProfileDto | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    apiGet<ProposalProfileDto>("/api/admin/proposals/profile")
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof ClientError ? err.message : "Could not load the proposal profile.");
      });
    return () => {
      active = false;
    };
  }, []);

  function set<K extends keyof ProposalProfileDto>(key: K, value: ProposalProfileDto[K]) {
    setProfile((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function uploadLogo(file: File) {
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const updated = await api<ProposalProfileDto>("/api/admin/proposals/profile/logo", {
        formData: fd,
      });
      setProfile(updated);
      setNotice("Company picture uploaded. New letters will use it in their PDFs.");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not upload the company picture.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeLogo() {
    if (!window.confirm("Remove the company picture from proposal letters?")) return;
    setUploading(true);
    setError("");
    try {
      const updated = await api<ProposalProfileDto>("/api/admin/proposals/profile/logo", {
        method: "DELETE",
      });
      setProfile(updated);
      setNotice("Company picture removed.");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not remove the company picture.");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!profile) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await api<ProposalProfileDto>("/api/admin/proposals/profile", {
        method: "PUT",
        body: profile,
      });
      setProfile(updated);
      setNotice("Proposal profile saved. New letters will use these details.");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not save the proposal profile.");
    } finally {
      setSaving(false);
    }
  }

  if (!profile) {
    return <p className="py-16 text-center text-sm text-slate-500">Loading profile…</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Proposal brand voice</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            These facts anchor every generated letter. Keep claims truthful and verifiable — the writer uses only what is stored here and in the selected service catalogue.
          </p>
        </div>
        <button type="button" className="btn-primary" disabled={saving} onClick={save}>
          {saving ? "Saving…" : "Save profile"}
        </button>
      </div>

      <ErrorBanner message={error} />
      {notice ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {notice}
        </p>
      ) : null}

      <section className="card space-y-5 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Identity</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Field id="companyName" label="Company name" required>
            <input
              id="companyName"
              className="input"
              maxLength={160}
              value={profile.companyName}
              onChange={(e) => set("companyName", e.target.value)}
            />
          </Field>
          <Field id="tagline" label="Tagline">
            <input
              id="tagline"
              className="input"
              maxLength={300}
              value={profile.tagline}
              onChange={(e) => set("tagline", e.target.value)}
              placeholder="Practical technology for ambitious teams"
            />
          </Field>
          <Field id="email" label="Contact email">
            <input
              id="email"
              type="email"
              className="input"
              value={profile.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </Field>
          <Field id="phone" label="Phone">
            <input
              id="phone"
              className="input"
              value={profile.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </Field>
          <Field id="website" label="Website">
            <input
              id="website"
              className="input"
              value={profile.website}
              onChange={(e) => set("website", e.target.value)}
              placeholder="https://adapttechnologies.co.za"
            />
          </Field>
          <Field id="theme" label="Default letter colour">
            <select
              id="theme"
              className="input"
              value={profile.theme}
              onChange={(e) => set("theme", e.target.value as ProposalProfileDto["theme"])}
            >
              {PROPOSAL_THEMES.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="logoUrl" label="Logo URL or path" hint="Internal / path or public http(s) URL. Used in PDFs.">
            <input
              id="logoUrl"
              className="input"
              value={profile.logoUrl}
              onChange={(e) => set("logoUrl", e.target.value)}
              placeholder="/invoice-logo.png"
            />
          </Field>
          <div className="md:col-span-2 rounded-lg border border-slate-800 bg-ink-950 p-4">
            <p className="text-sm font-medium text-white">Company picture</p>
            <p className="mt-1 text-xs text-slate-500">
              Upload the same image style used on invoices. It appears at the top of every proposal PDF.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {profile.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.logoUrl}
                  alt="Company logo preview"
                  className="h-14 w-14 rounded border border-slate-800 bg-white object-contain p-1"
                />
              ) : null}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadLogo(file);
                }}
              />
              <button
                type="button"
                className="btn-secondary"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? "Uploading…" : "Upload picture"}
              </button>
              {profile.logoUrl ? (
                <button type="button" className="btn-secondary" disabled={uploading} onClick={removeLogo}>
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="card space-y-5 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Positioning</h2>
        <Field id="valueProposition" label="Value proposition" required>
          <textarea
            id="valueProposition"
            className="input min-h-28"
            maxLength={2000}
            value={profile.valueProposition}
            onChange={(e) => set("valueProposition", e.target.value)}
            placeholder="What ADAPT practically delivers and why it matters…"
          />
        </Field>
        <div className="grid gap-5 md:grid-cols-2">
          <Field
            id="differentiators"
            label="Differentiators"
            hint="One per line. These frame the ‘why us’ section."
          >
            <textarea
              id="differentiators"
              className="input min-h-40 font-mono text-xs"
              value={lines(profile.differentiators)}
              onChange={(e) => set("differentiators", splitLines(e.target.value))}
            />
          </Field>
          <Field
            id="proofPoints"
            label="Proof points"
            hint="One per line. Only verifiable facts, no invented metrics."
          >
            <textarea
              id="proofPoints"
              className="input min-h-40 font-mono text-xs"
              value={lines(profile.proofPoints)}
              onChange={(e) => set("proofPoints", splitLines(e.target.value))}
            />
          </Field>
        </div>
      </section>

      <section className="card space-y-5 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Signature</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Field id="signatureName" label="Signature name" required>
            <input
              id="signatureName"
              className="input"
              maxLength={120}
              value={profile.signatureName}
              onChange={(e) => set("signatureName", e.target.value)}
            />
          </Field>
          <Field id="signatureTitle" label="Signature title" required>
            <input
              id="signatureTitle"
              className="input"
              maxLength={160}
              value={profile.signatureTitle}
              onChange={(e) => set("signatureTitle", e.target.value)}
            />
          </Field>
        </div>
      </section>

      <div className="flex justify-end">
        <button type="button" className="btn-primary" disabled={saving} onClick={save}>
          {saving ? "Saving…" : "Save profile"}
        </button>
      </div>
    </div>
  );
}
