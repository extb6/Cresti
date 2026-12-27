"use client";

import { useActionState, useState } from "react";
import { AlertCircle, ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import {
  cancelTwoFactorLoginAction,
  verifyTwoFactorLoginAction,
  type TwoFactorActionState,
} from "@/app/actions/two-factor";
import { SubmitButton } from "@/components/app/SubmitButton";

export function TwoFactorLoginForm({ email }: { email: string }) {
  const [state, formAction] = useActionState<TwoFactorActionState, FormData>(verifyTwoFactorLoginAction, {});
  const [useRecovery, setUseRecovery] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-brand/20 bg-brand/[0.06] px-3.5 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/30 bg-brand/10 text-brand-bright">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-white">{email}</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
            Step 2 of 2 · {useRecovery ? "recovery code" : "authenticator"}
          </p>
        </div>
      </div>

      <form action={formAction} className="space-y-4">
        {state.error && (
          <div className="flex items-start gap-2 rounded-xl border border-neon-red/30 bg-neon-red/10 px-4 py-3 text-sm text-neon-red">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {state.error}
          </div>
        )}
        <div>
          <label className="label" htmlFor="two-factor-code">
            {useRecovery ? "Recovery code" : "Authentication code"}
          </label>
          <input
            key={useRecovery ? "recovery" : "totp"}
            id="two-factor-code"
            name="code"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode={useRecovery ? "text" : "numeric"}
            maxLength={useRecovery ? 16 : 6}
            pattern={useRecovery ? undefined : "[0-9]*"}
            placeholder={useRecovery ? "XXXXX-XXXXX" : "000000"}
            className={`input text-center font-mono ${
              useRecovery ? "text-base tracking-[0.2em]" : "text-lg tracking-[0.45em]"
            }`}
          />
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {useRecovery
              ? "Enter one of the single-use recovery codes you saved when you enabled two-step authentication."
              : "Open your authenticator app and enter the current 6-digit code for Recoverly."}
          </p>
        </div>
        <SubmitButton pendingText="Verifying...">
          Verify &amp; sign in <ArrowRight className="h-4 w-4" />
        </SubmitButton>
        <button
          type="button"
          onClick={() => setUseRecovery((v) => !v)}
          className="flex w-full items-center justify-center gap-1.5 text-xs font-semibold text-neon-cyan transition hover:text-neon-cyan/80"
        >
          <KeyRound className="h-3.5 w-3.5" />
          {useRecovery ? "Use authenticator code instead" : "Use a recovery code instead"}
        </button>
      </form>

      <form action={cancelTwoFactorLoginAction}>
        <button type="submit" className="w-full text-center text-xs text-slate-400 transition hover:text-white">
          Use a different account
        </button>
      </form>
    </div>
  );
}
