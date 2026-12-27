"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, Clock, Gift, ShieldAlert, X } from "lucide-react";
import { money } from "@/lib/format";

function todayKey() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Shows a KYC reminder popup the first time the user opens the dashboard each day. */
export function KycReminder({
  userId,
  status,
  reward = 0,
}: {
  userId: number;
  status: string;
  reward?: number;
}) {
  const [open, setOpen] = useState(false);
  const verified = status === "verified";

  useEffect(() => {
    if (verified) return;
    try {
      const key = `rc_kyc_popup_${userId}`;
      if (localStorage.getItem(key) !== todayKey()) setOpen(true);
    } catch {
      /* storage unavailable */
    }
  }, [userId, verified]);

  function dismiss() {
    try {
      localStorage.setItem(`rc_kyc_popup_${userId}`, todayKey());
    } catch {
      /* ignore */
    }
    setOpen(false);
  }

  if (!open || verified) return null;

  const pending = status === "pending";
  const rejected = status === "rejected";

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="KYC verification reminder">
      <button type="button" aria-label="Close reminder" onClick={dismiss} className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-brand/25 bg-ink-900 shadow-panel">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-brand/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-16 h-44 w-44 rounded-full bg-neon-violet/20 blur-3xl" />
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="relative p-6">
          <span className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${pending ? "border-neon-amber/35 bg-neon-amber/10 text-neon-amber" : "border-brand/35 bg-brand/15 text-brand-bright"}`}>
            {pending ? <Clock className="h-5 w-5" /> : <BadgeCheck className="h-5 w-5" />}
          </span>
          <h2 className="mt-4 text-lg font-bold tracking-[-0.02em] text-white">
            {pending ? "Your KYC is still under review" : rejected ? "Re-submit your KYC verification" : "Verify your identity (KYC)"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            {pending
              ? "We're reviewing your documents. You'll be notified as soon as a decision is made — no action needed right now."
              : rejected
                ? "Your previous KYC submission was declined. Submit an updated document to unlock all features."
                : "Complete KYC verification to unlock KYC-gated features, the Ambassador programme and your one-time verification reward."}
          </p>
          {!pending && reward > 0 && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-neon-lime/25 bg-neon-lime/10 px-3 py-1 text-[11px] font-semibold text-neon-lime">
              <Gift className="h-3.5 w-3.5" /> Get {money(reward)} when your KYC is approved
            </p>
          )}
          {pending && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-neon-amber/25 bg-neon-amber/10 px-3 py-1 text-[11px] font-semibold text-neon-amber">
              <ShieldAlert className="h-3.5 w-3.5" /> Status: Pending review
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Link href="/app/kyc" onClick={dismiss} className="btn-primary flex-1 justify-center px-4 py-2.5 text-xs">
              <BadgeCheck className="h-4 w-4" /> {pending ? "View KYC status" : rejected ? "Re-submit KYC" : "Verify KYC now"}
            </Link>
            <button type="button" onClick={dismiss} className="btn-ghost flex-1 justify-center px-4 py-2.5 text-xs">
              Remind me tomorrow
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
