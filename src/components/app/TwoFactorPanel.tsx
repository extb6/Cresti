"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  LockKeyhole,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Sparkles,
} from "lucide-react";
import {
  cancelTwoFactorAction,
  confirmTwoFactorAction,
  disableTwoFactorAction,
  regenerateRecoveryCodesAction,
  startTwoFactorAction,
  type TwoFactorActionState,
} from "@/app/actions/two-factor";
import { useActionState } from "react";
import { SubmitButton } from "@/components/app/SubmitButton";
import { CopyButton } from "@/components/app/CopyButton";
import type { TwoFactorSetup } from "@/lib/two-factor";

function RecoveryCodes({ codes, onDismiss }: { codes: string[]; onDismiss: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-5 rounded-2xl border border-neon-amber/30 bg-neon-amber/[0.06] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neon-amber/30 bg-neon-amber/10 text-neon-amber">
          <AlertTriangle className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">Save your recovery codes</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            These codes are shown only once. Each code lets you sign in one time if you lose access to your
            authenticator app, so keep them somewhere safe and offline.
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {codes.map((code) => (
          <code
            key={code}
            className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-center font-mono text-[11px] font-semibold tracking-wider text-neon-amber sm:text-xs"
          >
            {code}
          </code>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={copyAll} className="btn-primary px-4 py-2 text-xs">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied all codes" : "Copy all codes"}
        </button>
        <button type="button" onClick={onDismiss} className="btn-ghost px-4 py-2 text-xs">
          I&apos;ve saved them
        </button>
      </div>
    </div>
  );
}

function ConfirmSetupForm({
  onEnabled,
  onCancel,
}: {
  onEnabled: (codes: string[]) => void;
  onCancel: () => void;
}) {
  const [state, action] = useActionState<TwoFactorActionState, FormData>(confirmTwoFactorAction, {});
  const [cancelling, startCancel] = useTransition();

  useEffect(() => {
    if (state.recoveryCodes?.length) onEnabled(state.recoveryCodes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.recoveryCodes]);

  return (
    <form action={action} className="mt-4 space-y-3">
      <label className="label" htmlFor="two-factor-confirm-code">
        Enter the 6-digit code
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="two-factor-confirm-code"
          name="code"
          required
          autoFocus
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={6}
          pattern="[0-9]*"
          placeholder="000000"
          className="input text-center font-mono text-lg tracking-[0.45em] sm:max-w-[220px]"
        />
        <SubmitButton className="btn-primary px-5 py-2.5 text-sm sm:w-auto" pendingText="Verifying…">
          <ShieldCheck className="h-4 w-4" /> Verify &amp; enable
        </SubmitButton>
      </div>
      {state.error && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
        </p>
      )}
      <button
        type="button"
        disabled={cancelling}
        onClick={() =>
          startCancel(async () => {
            await cancelTwoFactorAction().catch(() => {});
            onCancel();
          })
        }
        className="text-[11px] font-semibold text-slate-400 transition hover:text-white"
      >
        {cancelling ? "Cancelling…" : "Cancel setup"}
      </button>
    </form>
  );
}

function DisableForm({ onDisabled }: { onDisabled: () => void }) {
  const [state, action] = useActionState<TwoFactorActionState, FormData>(disableTwoFactorAction, {});

  useEffect(() => {
    if (state.success) onDisabled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.success]);

  return (
    <form action={action} className="mt-4 space-y-4 rounded-2xl border border-neon-red/25 bg-neon-red/[0.05] p-4">
      <div>
        <p className="text-xs font-semibold text-white">Disable two-step authentication</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          Confirm with your account password and a current authenticator code (or a recovery code).
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="two-factor-disable-password">
            Password
          </label>
          <input
            id="two-factor-disable-password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="input"
            placeholder="••••••••"
          />
        </div>
        <div>
          <label className="label" htmlFor="two-factor-disable-code">
            Verification code
          </label>
          <input
            id="two-factor-disable-code"
            name="code"
            required
            autoComplete="one-time-code"
            className="input font-mono"
            placeholder="000000 or recovery code"
          />
        </div>
      </div>
      {state.error && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
        </p>
      )}
      <SubmitButton className="btn-danger px-4 py-2 text-xs" pendingText="Disabling…">
        <ShieldOff className="h-3.5 w-3.5" /> Disable two-step authentication
      </SubmitButton>
    </form>
  );
}

function RegenerateForm({ onRegenerated }: { onRegenerated: (codes: string[]) => void }) {
  const [state, action] = useActionState<TwoFactorActionState, FormData>(regenerateRecoveryCodesAction, {});

  useEffect(() => {
    if (state.recoveryCodes?.length) onRegenerated(state.recoveryCodes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.recoveryCodes]);

  return (
    <form action={action} className="mt-4 space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
      <div>
        <p className="text-xs font-semibold text-white">Generate new recovery codes</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          Your existing recovery codes will stop working immediately. Enter a current authenticator code or a recovery
          code to continue.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          name="code"
          required
          autoComplete="one-time-code"
          placeholder="000000 or recovery code"
          className="input font-mono sm:max-w-[220px]"
        />
        <SubmitButton className="btn-primary px-4 py-2.5 text-xs sm:w-auto" pendingText="Generating…">
          <RefreshCw className="h-3.5 w-3.5" /> Regenerate codes
        </SubmitButton>
      </div>
      {state.error && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
        </p>
      )}
    </form>
  );
}

export function TwoFactorPanel({
  enabled,
  confirmedAt,
  recoveryCodesRemaining,
  email,
}: {
  enabled: boolean;
  confirmedAt: string | null;
  recoveryCodesRemaining: number;
  email: string;
}) {
  const router = useRouter();
  const [isEnabled, setIsEnabled] = useState(enabled);
  const [enabledAt, setEnabledAt] = useState<string | null>(confirmedAt);
  const [remaining, setRemaining] = useState(recoveryCodesRemaining);
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [mode, setMode] = useState<"regenerate" | "disable" | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [starting, startTransition] = useTransition();

  function beginSetup() {
    setStartError(null);
    setRecoveryCodes(null);
    setMode(null);
    startTransition(async () => {
      const res = await startTwoFactorAction();
      if ("error" in res) setStartError(res.error);
      else setSetup(res.setup);
    });
  }

  function handleEnabled(codes: string[]) {
    setIsEnabled(true);
    setEnabledAt(new Date().toISOString());
    setRemaining(codes.length);
    setSetup(null);
    setRecoveryCodes(codes);
    router.refresh();
  }

  function handleDisabled() {
    setIsEnabled(false);
    setEnabledAt(null);
    setRemaining(0);
    setMode(null);
    setRecoveryCodes(null);
    router.refresh();
  }

  function handleRegenerated(codes: string[]) {
    setRecoveryCodes(codes);
    setRemaining(codes.length);
    setMode(null);
    router.refresh();
  }

  const dateLabel = enabledAt
    ? new Date(enabledAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
    : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <section className="neon-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
                isEnabled
                  ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
                  : "border-brand/30 bg-brand/10 text-brand-bright"
              }`}
            >
              {isEnabled ? <ShieldCheck className="h-5 w-5" /> : <LockKeyhole className="h-5 w-5" />}
            </span>
            <div>
              <h2 className="text-sm font-semibold text-white">Two-step authentication (2FA)</h2>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500">
                Add a second layer of security. After your password, you&apos;ll enter a 6-digit code from an
                authenticator app to sign in.
              </p>
            </div>
          </div>
          <span
            className={`badge shrink-0 ${
              isEnabled
                ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
                : "border-white/10 bg-white/5 text-slate-400"
            }`}
          >
            {isEnabled ? (
              <>
                <CheckCircle2 className="h-3 w-3" /> Enabled
              </>
            ) : (
              "Not enabled"
            )}
          </span>
        </div>

        {recoveryCodes && <RecoveryCodes codes={recoveryCodes} onDismiss={() => setRecoveryCodes(null)} />}

        {isEnabled ? (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-3">
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500">Status</p>
                <p className="mt-1 text-xs font-semibold text-neon-lime">Active on this account</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-3">
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500">Enabled since</p>
                <p className="mt-1 text-xs font-semibold text-white">{dateLabel ?? "—"}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-3">
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500">Recovery codes left</p>
                <p className="mt-1 text-xs font-semibold text-white">{remaining} of 8</p>
              </div>
            </div>

            <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
              Signing in as <span className="text-slate-300">{email}</span> now requires a code from your
              authenticator app. Recovery codes are the only way in if you lose your device.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMode((m) => (m === "regenerate" ? null : "regenerate"))}
                className="btn-ghost px-4 py-2 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Generate new recovery codes
              </button>
              <button
                type="button"
                onClick={() => setMode((m) => (m === "disable" ? null : "disable"))}
                className="btn-danger px-4 py-2 text-xs"
              >
                <ShieldOff className="h-3.5 w-3.5" /> Disable 2FA
              </button>
            </div>

            {mode === "regenerate" && <RegenerateForm onRegenerated={handleRegenerated} />}
            {mode === "disable" && <DisableForm onDisabled={handleDisabled} />}
          </>
        ) : setup ? (
          <div className="mt-5 space-y-5">
            <div className="grid gap-5 sm:grid-cols-[auto,minmax(0,1fr)]">
              <div className="mx-auto rounded-2xl border border-white/10 bg-white p-3 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.8)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={setup.qr}
                  alt="QR code to add Recoverly to your authenticator app"
                  className="h-[210px] w-[210px]"
                />
              </div>
              <div className="space-y-4">
                <div>
                  <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">
                    <QrCode className="h-3.5 w-3.5" /> Step 1 · Scan the QR code
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    Open your authenticator app, tap add account and scan this code with your camera.
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Or enter this setup key manually
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <code className="min-w-0 flex-1 break-all rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-neon-cyan">
                      {setup.secret}
                    </code>
                    <CopyButton value={setup.secret} label="Copy key" />
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/25 p-4">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-neon-cyan">
                <KeyRound className="h-3.5 w-3.5" /> Step 2 · Confirm the code
              </p>
              <ConfirmSetupForm
                onEnabled={handleEnabled}
                onCancel={() => {
                  setSetup(null);
                  setStartError(null);
                }}
              />
            </div>
          </div>
        ) : (
          <>
            <ul className="mt-5 space-y-3 text-xs text-slate-400">
              <li className="flex items-start gap-2.5">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-neon-cyan" />
                Use Google Authenticator, Microsoft Authenticator, Authy, 1Password or any TOTP app.
              </li>
              <li className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-neon-violet" />
                Get 8 single-use recovery codes when you enable it — store them offline.
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-neon-lime" />
                Even if someone learns your password, they still need your device to sign in.
              </li>
            </ul>

            {startError && (
              <p className="mt-4 flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {startError}
              </p>
            )}

            <button
              type="button"
              onClick={beginSetup}
              disabled={starting}
              className="btn-primary mt-5 px-5 py-2.5 text-sm"
            >
              {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
              {starting ? "Preparing QR code…" : "Set up two-step authentication"}
            </button>
          </>
        )}
      </section>

      <aside className="space-y-6">
        <section className="neon-card">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-neon-amber" /> How it works
          </h2>
          <ol className="mt-4 space-y-4">
            {[
              ["Scan", "Add Recoverly to your authenticator app using the QR code or setup key."],
              ["Verify", "Enter the current 6-digit code to confirm the app is linked."],
              ["Save codes", "Store your 8 recovery codes somewhere safe and offline."],
              ["Sign in", "Next time you log in, enter your password then the code from the app."],
            ].map(([title, text], i) => (
              <li key={title} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-brand/30 bg-brand/10 font-mono text-[10px] font-bold text-brand-bright">
                  {i + 1}
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="neon-card border-brand/15">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-neon-lime" /> Good to know
          </h2>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Codes rotate every 30 seconds and each code can only be used once. If your phone is lost, sign in with
            a recovery code, then regenerate a fresh set from this page. Keep your email inbox secure too — it is
            used for security alerts.
          </p>
        </section>
      </aside>
    </div>
  );
}
