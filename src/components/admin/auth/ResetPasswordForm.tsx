"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { api, ClientError } from "@/lib/client";
import { LogoMark } from "@/components/brand/Logo";

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        body: { token, password },
      });
      window.location.assign("/admin/login?reset=1");
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Could not reset your password.");
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-[80vh] items-center justify-center overflow-hidden px-4 py-16">
      <div
        className="absolute -top-32 left-1/2 h-96 w-[640px] -translate-x-1/2 rounded-full bg-accent-600/15 blur-[120px]"
        aria-hidden="true"
      />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <LogoMark size={52} />
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-white">Choose a new password</h1>
          <p className="mt-1 text-sm text-slate-400">Use at least 12 characters with upper and lower case, a number and a symbol.</p>
        </div>

        <form onSubmit={submit} className="card space-y-5" noValidate>
          <div>
            <label htmlFor="reset-password" className="label">New password</label>
            <div className="relative">
              <input
                id="reset-password"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                className="input pr-12"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={12}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-white"
              >
                {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="reset-confirm" className="label">Confirm password</label>
            <input
              id="reset-confirm"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              className="input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={12}
            />
          </div>
          {error ? (
            <p className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300" role="alert">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy || !token} className="btn-primary w-full disabled:opacity-60">
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Updating…
              </>
            ) : (
              "Update password"
            )}
          </button>
          {!token ? <p className="text-xs text-red-300">This reset link is missing its token.</p> : null}
        </form>

        <div className="mt-6 text-center">
          <Link href="/admin/login" className="text-sm text-slate-400 underline-offset-4 hover:text-white hover:underline">
            ← Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
