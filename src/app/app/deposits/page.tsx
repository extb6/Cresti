import Link from "next/link";
import { ArrowDownToLine, ArrowRight, Check, Clock, CreditCard, Info, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getControls } from "@/lib/controls";
import { PausedNotice } from "@/components/app/PausedNotice";
import { sql } from "@/lib/db";
import { money, statusColor, statusLabel } from "@/lib/format";
import { getPaymentMethods, methodDisplayName } from "@/lib/payment-methods";
import { cancelDepositAction } from "@/app/actions/wallet";
import { EmptyState, Panel, StatTile } from "@/components/ui/DashboardUI";
import { MethodIcon } from "@/components/app/MethodIcon";
import type { Deposit } from "@/lib/types";

type DepositWithProof = Deposit & { proof_url?: string };

export const metadata = { title: "Deposits" };
export const dynamic = "force-dynamic";

export default async function DepositsPage() {
  const user = await requireUser();
  const [controls, methods, res] = await Promise.all([
    getControls(),
    getPaymentMethods("deposit"),
    sql<DepositWithProof>(
      `SELECT id, user_id, ref, method, amount::float8 AS amount, fee::float8 AS fee, status, address, proof_url, created_at
       FROM deposits WHERE user_id = $1 ORDER BY created_at DESC`,
      [user.id],
    ),
  ]);
  const deposits = res.rows;
  const pending = deposits.filter((d) => d.status === "pending" || d.status === "awaiting_proof");
  const completedTotal = deposits.filter((d) => d.status === "completed").reduce((s, d) => s + d.amount, 0);
  const labelFor = (slug: string) => methodDisplayName(methods.find((m) => m.slug === slug), slug);
  const minDeposit = methods.length ? Math.min(...methods.map((m) => m.min_amount), 10) : 10;
  const awaitingProof = deposits.find((d) => d.status === "awaiting_proof");

  return (
    <div className="space-y-6">
      {!controls.deposits_enabled && <PausedNotice feature="New deposits" />}

      <div className="rounded-2xl border border-brand/25 bg-brand/[0.06] px-4 py-3.5">
        <p className="text-[10px] uppercase tracking-widest text-slate-400">Available balance</p>
        <p className="mt-1 font-mono text-2xl font-bold text-brand-bright">{money(user.balance)}</p>
      </div>

      {awaitingProof && (
        <Link
          href={`/app/deposits/confirm/${awaitingProof.id}`}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neon-amber/30 bg-neon-amber/[0.07] px-4 py-3.5 transition hover:border-neon-amber/60"
        >
          <span className="flex items-start gap-2.5 text-xs text-neon-amber">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <span className="block font-semibold">You have a deposit waiting for payment confirmation</span>
              <span className="mt-0.5 block text-neon-amber/80">
                {awaitingProof.ref} · {money(awaitingProof.amount)} via {labelFor(awaitingProof.method)} — upload your
                receipt to finish.
              </span>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neon-amber">
            Continue <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      )}

      {/* Page 1 — choose a deposit method */}
      <section className="neon-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-white">
              <CreditCard className="h-5 w-5 text-brand-bright" /> Choose a deposit method
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Pick how you want to fund your account. Next you&apos;ll enter the amount, then complete the payment.
            </p>
          </div>
          <span className="badge border-white/10 bg-white/[0.03] text-[11px] text-slate-400">
            Step 1 of 3
          </span>
        </div>

        {methods.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={CreditCard}
              title="No deposit methods available"
              description="Deposit methods are currently unavailable. Please check back shortly."
            />
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {methods.map((m) => (
              <Link
                key={m.id}
                href={`/app/deposits/${m.slug}`}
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
                    <Sparkles className="h-3 w-3" /> {m.rate_label}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Lock className="h-3 w-3 text-neon-lime" /> {m.secure_label || "Secure & encrypted"}
                  </span>
                  {m.processing === "automatic" && (
                    <span className="inline-flex items-center gap-1 text-neon-cyan">
                      <Sparkles className="h-3 w-3" /> Instant · auto-verified
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-end justify-between gap-2 border-t border-white/[0.06] pt-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Deposit fee</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-100">
                      {m.fee_pct > 0 ? `${m.fee_pct}%` : "0% · Free"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Min deposit</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-100">{money(m.min_amount)}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <p className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-slate-400">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-neon-amber" />
          After choosing a method you&apos;ll enter the amount, then get the payment address or bank details with a QR
          code. Upload your payment receipt to confirm — once approved, the deposit reflects in your balance.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-1">
        <Panel title="Deposit history" subtitle="All your deposit requests and their current status." icon={Clock}>
          {deposits.length === 0 ? (
            <EmptyState icon={ArrowDownToLine} title="No deposits yet" description="Create your first deposit to start funding your account." />
          ) : (
            <div className="space-y-3">
              {deposits.map((d) => (
                <div key={d.id} className="rounded-xl border border-white/10 bg-black/30 p-4 transition hover:border-brand/25">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs text-slate-400">{d.ref}</p>
                      <p className="mt-0.5 text-sm font-semibold text-white">
                        {money(d.amount)} <span className="font-normal text-slate-400">· {labelFor(d.method)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`badge ${statusColor(d.status)}`}>
                        {d.status === "awaiting_proof" ? "Awaiting payment" : statusLabel(d.status)}
                      </span>
                      {d.status === "awaiting_proof" && (
                        <Link href={`/app/deposits/confirm/${d.id}`} className="text-[11px] font-semibold text-brand-bright hover:underline">
                          Complete payment
                        </Link>
                      )}
                      {(d.status === "pending" || d.status === "awaiting_proof") && (
                        <form action={cancelDepositAction}>
                          <input type="hidden" name="id" value={d.id} />
                          <button type="submit" className="text-[11px] text-slate-400 hover:text-neon-red">Cancel</button>
                        </form>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                    <span className="break-all font-mono text-[11px] text-slate-400">{d.address}</span>
                    <span className="flex items-center gap-2">
                      {d.proof_url && (
                        <a href={d.proof_url} target="_blank" rel="noopener noreferrer" className="text-[10px] font-semibold text-brand-bright hover:underline">
                          View proof
                        </a>
                      )}
                      <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                        <Check className="h-3 w-3" /> Deposit details
                      </span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* Summary tiles moved below the deposit section */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Total deposited" value={money(completedTotal)} icon={ArrowDownToLine} accent="text-neon-lime" ring="border-neon-lime/25 bg-neon-lime/10" />
        <StatTile label="Pending" value={String(pending.length)} icon={Clock} accent="text-neon-amber" ring="border-neon-amber/25 bg-neon-amber/10" />
        <StatTile label="Min deposit" value={money(minDeposit)} icon={ShieldCheck} accent="text-brand-bright" />
      </div>
    </div>
  );
}
