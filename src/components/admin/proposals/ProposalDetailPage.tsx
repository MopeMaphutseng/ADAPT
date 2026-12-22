"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiGet, ClientError } from "@/lib/client";
import type { ProposalDetailDto } from "@/lib/proposals/dto";
import { PROPOSAL_THEMES } from "@/lib/proposals/themes";
import { Field } from "@/components/admin/fields";
import { ErrorBanner, fmtDateTime, StatusBadge } from "@/components/admin/proposals/ProposalBits";

type Editable = Pick<
  ProposalDetailDto,
  | "subject"
  | "greeting"
  | "opening"
  | "valueBlock"
  | "servicesBlock"
  | "whyUsBlock"
  | "nextStepsBlock"
  | "closing"
  | "theme"
>;

const EDIT_FIELDS: Array<{ key: keyof Editable; label: string; rows: number }> = [
  { key: "subject", label: "Email subject", rows: 2 },
  { key: "greeting", label: "Greeting", rows: 2 },
  { key: "opening", label: "Opening", rows: 5 },
  { key: "valueBlock", label: "Value statement", rows: 5 },
  { key: "servicesBlock", label: "Services and deliverables", rows: 10 },
  { key: "whyUsBlock", label: "Why ADAPT Technologies", rows: 7 },
  { key: "nextStepsBlock", label: "Next steps", rows: 6 },
  { key: "closing", label: "Closing", rows: 4 },
];

export function ProposalDetailPage({ proposalId }: { proposalId: string }) {
  const [detail, setDetail] = useState<ProposalDetailDto | null>(null);
  const [edit, setEdit] = useState<Editable | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendTo, setSendTo] = useState("");
  const [sendSubject, setSendSubject] = useState("");
  const [sendMessage, setSendMessage] = useState("");

  useEffect(() => {
    let active = true;
    apiGet<ProposalDetailDto>(`/api/admin/proposals/${proposalId}`)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        setEdit({
          subject: data.subject,
          greeting: data.greeting,
          opening: data.opening,
          valueBlock: data.valueBlock,
          servicesBlock: data.servicesBlock,
          whyUsBlock: data.whyUsBlock,
          nextStepsBlock: data.nextStepsBlock,
          closing: data.closing,
          theme: data.theme,
        });
        setSendTo(data.contactEmail);
        setSendSubject(data.subject);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof ClientError ? err.message : "Could not load the proposal.");
      });
    return () => {
      active = false;
    };
  }, [proposalId]);

  function message(err: unknown, fallback: string) {
    return err instanceof ClientError ? err.message : fallback;
  }

  async function save() {
    if (!edit) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await api<ProposalDetailDto>(`/api/admin/proposals/${proposalId}`, {
        method: "PUT",
        body: edit,
      });
      setDetail(updated);
      setNotice("Draft saved.");
    } catch (err) {
      setError(message(err, "Could not save the draft."));
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(action: "approve" | "archive" | "reopen") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await api<ProposalDetailDto>(`/api/admin/proposals/${proposalId}/status`, {
        method: "POST",
        body: { action },
      });
      setDetail(updated);
      setNotice(action === "approve" ? "Approved and locked for sending." : `Proposal ${action}d.`);
    } catch (err) {
      setError(message(err, "Could not change the status."));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this draft proposal? This cannot be undone.")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/proposals/${proposalId}`, { method: "DELETE" });
      window.location.assign("/admin/proposals");
    } catch (err) {
      setError(message(err, "Could not delete the draft."));
      setBusy(false);
    }
  }

  async function send() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await api<ProposalDetailDto>(`/api/admin/proposals/${proposalId}/send`, {
        method: "POST",
        body: { to: sendTo, subject: sendSubject, message: sendMessage },
      });
      setDetail(updated);
      setNotice(`Proposal emailed to ${sendTo}.`);
    } catch (err) {
      setError(message(err, "Could not send the proposal."));
    } finally {
      setBusy(false);
    }
  }

  if (!detail || !edit) {
    return <p className="py-16 text-center text-sm text-slate-500">Loading proposal…</p>;
  }

  const editable = detail.status === "DRAFT";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/proposals" className="text-xs text-accent-300 hover:underline">
            ← All proposals
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-white">{detail.companyName}</h1>
          <p className="mt-1 font-mono text-xs text-slate-500">{detail.number}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={detail.status} />
          <a className="btn-secondary" href={`/api/admin/proposals/${detail.id}/pdf`} target="_blank" rel="noreferrer">
            Preview PDF
          </a>
          <a className="btn-secondary" href={`/api/admin/proposals/${detail.id}/pdf?download=1`}>
            Download PDF
          </a>
          {detail.status === "DRAFT" ? (
            <>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => changeStatus("approve")}>
                Approve
              </button>
              <button type="button" className="btn-secondary" disabled={busy} onClick={remove}>
                Delete
              </button>
            </>
          ) : null}
          {detail.status !== "DRAFT" && detail.status !== "ARCHIVED" ? (
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => changeStatus("archive")}>
              Archive
            </button>
          ) : null}
          {detail.status === "APPROVED" || detail.status === "ARCHIVED" || detail.status === "SENT" ? (
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => changeStatus("reopen")}>
              Reopen as draft
            </button>
          ) : null}
        </div>
      </div>

      <ErrorBanner message={error} />
      {notice ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card space-y-5 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Letter editor</h2>
            <p className="text-xs text-slate-500">{editable ? "Editable while draft" : "Locked after approval"}</p>
          </div>

          <Field id="edit-theme" label="Letter colour">
            <select
              id="edit-theme"
              className="input"
              disabled={!editable || busy}
              value={edit.theme}
              onChange={(e) =>
                setEdit((prev) => (prev ? { ...prev, theme: e.target.value as Editable["theme"] } : prev))
              }
            >
              {PROPOSAL_THEMES.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.label}
                </option>
              ))}
            </select>
          </Field>

          {EDIT_FIELDS.map(({ key, label, rows }) => (
            <Field key={key} id={`edit-${key}`} label={label}>
              <textarea
                id={`edit-${key}`}
                className="input min-h-20 font-mono text-xs leading-relaxed"
                rows={rows}
                disabled={!editable || busy}
                value={edit[key]}
                onChange={(e) => setEdit((prev) => (prev ? { ...prev, [key]: e.target.value } : prev))}
              />
            </Field>
          ))}

          {editable ? (
            <button type="button" className="btn-primary" disabled={busy} onClick={save}>
              {busy ? "Saving…" : "Save changes"}
            </button>
          ) : null}
        </section>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Preview</h2>
            <pre className="mt-4 max-h-[720px] overflow-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-ink-950 p-4 text-xs leading-relaxed text-slate-300">
              {detail.fullText}
            </pre>
          </section>

          <section className="card space-y-4 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">Send by email</h2>
            {detail.status === "APPROVED" ? (
              <>
                <Field id="send-to" label="Recipient" required>
                  <input
                    id="send-to"
                    type="email"
                    className="input"
                    value={sendTo}
                    onChange={(e) => setSendTo(e.target.value)}
                  />
                </Field>
                <Field id="send-subject" label="Subject" required>
                  <input
                    id="send-subject"
                    className="input"
                    value={sendSubject}
                    onChange={(e) => setSendSubject(e.target.value)}
                  />
                </Field>
                <Field id="send-message" label="Short cover note">
                  <textarea
                    id="send-message"
                    className="input min-h-20"
                    value={sendMessage}
                    onChange={(e) => setSendMessage(e.target.value)}
                    placeholder="Optional note above the letter…"
                  />
                </Field>
                <button type="button" className="btn-primary" disabled={busy || !sendTo} onClick={send}>
                  {busy ? "Sending…" : "Send proposal"}
                </button>
              </>
            ) : (
              <p className="text-sm text-slate-400">
                Approve the draft to unlock email delivery. The PDF is attached automatically.
              </p>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-300">History</h2>
            <div className="mt-4 space-y-3">
              {detail.events.length === 0 ? (
                <p className="text-sm text-slate-500">No events yet.</p>
              ) : (
                detail.events.map((event) => (
                  <div key={event.id} className="border-l border-slate-700 pl-3">
                    <p className="text-sm text-slate-200">{event.action.replace("proposal.", "")}</p>
                    {event.detail ? <p className="text-xs text-slate-500">{event.detail}</p> : null}
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {event.actorName} · {fmtDateTime(event.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
