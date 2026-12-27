"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  MailCheck,
  Pencil,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  cancelEmailChangeAction,
  requestEmailChangeAction,
  resendEmailChangeCodeAction,
  verifyEmailChangeAction,
  type EmailChangeActionState,
} from "@/app/actions/email-change";

export function EmailChangeForm({
  currentEmail,
  verified = false,
  pendingEmail: initialPendingEmail = "",
}: {
  currentEmail: string;
  verified?: boolean;
  pendingEmail?: string;
}) {
  const router = useRouter();
  const uid = useId();
  const [pendingEmail, setPendingEmail] = useState(initialPendingEmail);
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [code, setCode] = useState("");
  const [state, setState] = useState<EmailChangeActionState>({});
  const [pending, startTransition] = useTransition();

  const showCodeStep = Boolean(pendingEmail) && !editing;

  function run(task: () => Promise<EmailChangeActionState>, onSuccess?: (res: EmailChangeActionState) => void) {
    startTransition(async () => {
      const res = await task();
      setState(res);
      if (res.success) onSuccess?.(res);
    });
  }

  function sendCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(
      () => requestEmailChangeAction(newEmail),
      (res) => {
        if (res.pendingEmail) {
          setPendingEmail(res.pendingEmail);
          setEditing(false);
          setNewEmail("");
          setCode("");
        }
      },
    );
  }

  function verifyCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(
      () => verifyEmailChangeAction(code),
      () => {
        setPendingEmail("");
        setEditing(false);
        setCode("");
        router.refresh();
      },
    );
  }

  function resend() {
    run(() => resendEmailChangeCodeAction());
  }

  function cancelPending() {
    run(
      () => cancelEmailChangeAction(),
      () => {
        setPendingEmail("");
        setCode("");
      },
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="label">Email address</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="break-all text-sm font-medium text-white">{currentEmail}</span>
            {verified ? (
              <span className="badge border-neon-lime/30 bg-neon-lime/10 text-neon-lime">
                <CheckCircle2 className="h-3 w-3" /> Verified
              </span>
            ) : (
              <span className="badge border-neon-amber/30 bg-neon-amber/10 text-neon-amber">Unverified</span>
            )}
          </div>
          <p className="mt-1.5 max-w-xl text-[11px] leading-relaxed text-slate-500">
            Used to sign in and receive security alerts. To change it, we&apos;ll send a 6-digit verification code to
            the new address first.
          </p>
        </div>
        {!editing && !showCodeStep && (
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setState({});
            }}
            className="btn-ghost shrink-0 px-3.5 py-2 text-xs"
          >
            <Pencil className="h-3.5 w-3.5" /> Change email
          </button>
        )}
      </div>

      {editing && (
        <form onSubmit={sendCode} className="mt-4 space-y-3 rounded-xl border border-white/10 bg-black/20 p-3.5">
          <div>
            <label className="label" htmlFor={`${uid}-new-email`}>
              New email address
            </label>
            <input
              id={`${uid}-new-email`}
              name="new_email"
              type="email"
              required
              autoComplete="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="you@example.com"
              className="input max-w-md"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              Your email stays as <span className="text-slate-300">{currentEmail}</span> until you enter the code sent
              to the new address.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={pending} className="btn-primary px-4 py-2 text-xs">
              {pending ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {pending ? "Sending code…" : "Send verification code"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setEditing(false);
                setNewEmail("");
                setState({});
              }}
              className="btn-ghost px-4 py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {showCodeStep && (
        <form onSubmit={verifyCode} className="mt-4 space-y-3 rounded-xl border border-brand/25 bg-brand/[0.05] p-3.5">
          <div className="flex items-start gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand/30 bg-brand/10 text-brand-bright">
              <MailCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-semibold text-white">Verify your new email</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                Enter the 6-digit code we sent to <span className="font-medium text-white">{pendingEmail}</span>. The
                code expires in 15 minutes.
              </p>
            </div>
          </div>
          <div>
            <label className="label" htmlFor={`${uid}-code`}>
              Verification code
            </label>
            <input
              id={`${uid}-code`}
              name="code"
              required
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="input max-w-[220px] text-center font-mono text-lg tracking-[0.45em]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={pending || code.length !== 6} className="btn-primary px-4 py-2 text-xs">
              {pending ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              {pending ? "Verifying…" : "Verify & update email"}
            </button>
            <button type="button" disabled={pending} onClick={resend} className="btn-ghost px-4 py-2 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`} /> Resend code
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setEditing(true);
                setNewEmail(pendingEmail);
                setState({});
              }}
              className="btn-ghost px-4 py-2 text-xs"
            >
              Use a different email
            </button>
            <button type="button" disabled={pending} onClick={cancelPending} className="btn-ghost px-4 py-2 text-xs">
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          </div>
        </form>
      )}

      {state.error && (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
        </p>
      )}
      {state.success && (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-neon-lime/30 bg-neon-lime/10 px-3 py-2 text-xs text-neon-lime">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.success}
        </p>
      )}
    </div>
  );
}
