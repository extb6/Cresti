import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock, CreditCard, Info, Lock, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getControls } from "@/lib/controls";
import { PausedNotice } from "@/components/app/PausedNotice";
import { sql } from "@/lib/db";
import { money, statusColor, statusLabel } from "@/lib/format";
import { getPaymentMethods, methodDisplayName } from "@/lib/payment-methods";
import { getSettings, numSetting } from "@/lib/settings";
import { cancelWithdrawalAction } from "@/app/actions/wallet";
import { EmptyState, Panel, StatTile } from "@/components/ui/DashboardUI";
import { MethodIcon } from "@/components/app/MethodIcon";
import type { Withdrawal } from "@/lib/types";

export const metadata = { title: "Withdrawals" };
export const dynamic = "force-dynamic";

export default async function WithdrawalsPage() {
  const user = await requireUser();
  const [controls, methods, settings, res] = await Promise.all([
    getControls(),
    getPaymentMethods("withdrawal"),
    getSettings(),
    sql<Withdrawal>(
      `SELECT id, user_id, ref, method, address, amount::float8 AS amount, fee::float8 AS fee, status, created_at
       FROM withdrawals WHERE user_id = $1 ORDER BY created_at DESC`,
      [user.id],
    ),
  ]);
  const withdrawals = res.rows;
  const pendingTotal = withdrawals.filter((w) => w.status === "pending").reduce((s, w) => s + w.amount, 0);
  const paidTotal = withdrawals.filter((w) => w.status === "completed").reduce((s, w) => s + w.amount, 0);
  const labelFor = (slug: string) => methodDisplayName(methods.find((m) => m.slug === slug), slug);
  const globalFeePct = numSetting(settings, "withdraw_fee_pct", 1);

  return (
    <div className="space-y-6">
      {!controls.withdrawals_enabled && <PausedNotice feature="New withdrawals" />}

      <div className="rounded-2xl border border-neon-lime/20 bg-neon-lime/[0.06] px-4 py-3.5">
        <p className="text-[10px] uppercase tracking-widest text-slate-400">Available to withdraw</p>
        <p className="mt-1 font-mono text-2xl font-bold text-neon-lime">{money(user.balance)}</p>
      </div>

      {/* Page 1 — choose a withdrawal method */}
      <section className="neon-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-white">
              <Wallet className="h-5 w-5 text-brand-bright" /> Choose a withdrawal method
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Select where you want your payout sent. Next you&apos;ll enter the amount, paste your wallet address and
              choose the network.
            </p>
          </div>
          <span className="badge border-white/10 bg-white/[0.03] text-[11px] text-slate-400">Step 1 of 2</span>
        </div>

        {methods.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={Wallet}
              title="No withdrawal methods available"
              description="Withdrawal methods are currently unavailable. Please check back shortly."
            />
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {methods.map((m) => (
              <Link
                key={m.id}
                href={`/app/withdrawals/${m.slug}`}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.045] via-white/[0.015] to-transparent p-4 transition hover:border-brand/45 hover:shadow-[0_18px_50px_-24px_rgba(91,140,255,0.75)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <MethodIcon icon={m.icon} name={m.name} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{m.name}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {m.network || (m.category === "bank" || m.category === "bank_transfer" ? "Bank transfer" : "Crypto")}
                      </p>
                    </div>
                  </div>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 text-slate-500 transition group-hover:border-brand/50 group-hover:bg-brand/15 group-hover:text-brand-bright">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>

                {m.rate_label && (
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/20 bg-neon-cyan/[0.07] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-neon-cyan">
                    {m.rate_label}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Lock className="h-3 w-3 text-neon-lime" /> {m.secure_label || "Secure & encrypted"}
                  </span>
                </div>

                <div className="mt-4 flex items-end justify-between gap-2 border-t border-white/[0.06] pt-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Processing fee</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-100">
                      {globalFeePct + m.fee_pct}%
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Min withdrawal</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-100">{money(m.min_amount)}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <p className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-slate-400">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-neon-amber" />
          Withdrawals are reviewed by our operations team, usually within 24 hours. Declined requests are refunded in full.
        </p>
      </section>

      <Panel title="Withdrawal history" subtitle="All your payout requests and their current status." icon={Clock}>
        {withdrawals.length === 0 ? (
          <EmptyState icon={Wallet} title="No withdrawals yet" description="Your payout requests will appear here." />
        ) : (
          <div className="space-y-3">
            {withdrawals.map((w) => (
              <div key={w.id} className="rounded-xl border border-white/10 bg-black/30 p-4 transition hover:border-brand/25">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-slate-400">{w.ref}</p>
                    <p className="mt-0.5 text-sm font-semibold text-white">
                      {money(w.amount)} <span className="font-normal text-slate-400">· {labelFor(w.method)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`badge ${statusColor(w.status)}`}>{statusLabel(w.status)}</span>
                    {w.status === "pending" && (
                      <form action={cancelWithdrawalAction}>
                        <input type="hidden" name="id" value={w.id} />
                        <button type="submit" className="text-[11px] text-slate-400 hover:text-neon-red">Cancel</button>
                      </form>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="break-all font-mono">{w.address}</span>
                  <span className="font-mono">fee {money(w.fee)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Summary tiles moved below the withdrawal section */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Available to withdraw" value={money(user.balance)} icon={Wallet} accent="text-neon-lime" ring="border-neon-lime/25 bg-neon-lime/10" />
        <StatTile label="Paid out" value={money(paidTotal)} icon={ArrowUpRight} accent="text-brand-bright" />
        <StatTile label="Pending" value={money(pendingTotal)} icon={CreditCard} accent="text-neon-amber" ring="border-neon-amber/25 bg-neon-amber/10" />
      </div>
    </div>
  );
}
