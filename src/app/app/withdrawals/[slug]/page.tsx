import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote, Lock, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getControls } from "@/lib/controls";
import { PausedNotice } from "@/components/app/PausedNotice";
import { getPaymentMethod } from "@/lib/payment-methods";
import { getSettings, numSetting } from "@/lib/settings";
import { getSavedWallets } from "@/app/actions/wallets";
import { money } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { MethodIcon } from "@/components/app/MethodIcon";
import { WithdrawAmountForm } from "@/components/app/WithdrawAmountForm";

export const metadata = { title: "New Withdrawal" };
export const dynamic = "force-dynamic";

export default async function WithdrawMethodPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const method = await getPaymentMethod("withdrawal", slug);
  if (!method) notFound();
  const [controls, settings, wallets] = await Promise.all([
    getControls(),
    getSettings(),
    getSavedWallets(user.id),
  ]);
  const globalFeePct = numSetting(settings, "withdraw_fee_pct", 1);
  const totalFeePct = globalFeePct + method.fee_pct;
  const isCrypto = method.category === "crypto";

  return (
    <div className="space-y-6">
      {!controls.withdrawals_enabled && <PausedNotice feature="New withdrawals" />}

      <PageHeader
        title={`Withdraw via ${method.name}`}
        description="Enter the amount, paste your wallet address and choose the network. Your request then goes through review before approval."
        actions={
          <Link href="/app/withdrawals" className="btn-ghost px-4 py-2 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> All methods
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <Panel title="Selected method" subtitle="Step 1 of 2 complete" icon={Wallet}>
            <div className="flex items-start gap-3">
              <MethodIcon icon={method.icon} name={method.name} size="lg" />
              <div className="min-w-0">
                <p className="text-base font-semibold text-white">{method.name}</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {method.network || (isCrypto ? "Crypto" : "Bank transfer")} · {method.currency}
                </p>
                {method.rate_label && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/20 bg-neon-cyan/[0.07] px-2.5 py-1 font-mono text-[11px] font-semibold text-neon-cyan">
                    <Sparkles className="h-3 w-3" /> {method.rate_label}
                  </p>
                )}
              </div>
            </div>

            <dl className="mt-5 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                <dt className="text-slate-500">Processing fee</dt>
                <dd className="font-mono font-semibold text-slate-100">{totalFeePct}%</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                <dt className="text-slate-500">Minimum withdrawal</dt>
                <dd className="font-mono font-semibold text-slate-100">{money(method.min_amount)}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                <dt className="text-slate-500">Maximum withdrawal</dt>
                <dd className="font-mono font-semibold text-slate-100">{money(Math.min(method.max_amount, 100000))}</dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-lime/25 bg-neon-lime/[0.07] px-2.5 py-1 text-neon-lime">
                <Lock className="h-3 w-3" /> {method.secure_label || "Secure & encrypted"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-slate-300">
                <ShieldCheck className="h-3 w-3 text-slate-400" /> {method.processing === "automatic" ? "Fast payout" : "Reviewed before payout"}
              </span>
            </div>
          </Panel>

          <div className="rounded-2xl border border-neon-lime/20 bg-neon-lime/[0.06] px-4 py-3.5">
            <p className="text-[10px] uppercase tracking-widest text-slate-400">Available balance</p>
            <p className="mt-1 font-mono text-2xl font-bold text-neon-lime">{money(user.balance)}</p>
          </div>
        </div>

        <Panel title="Withdrawal details" subtitle="Step 2 of 2 — enter amount, address and network." icon={Banknote}>
          <WithdrawAmountForm
            method={{
              slug: method.slug,
              name: method.name,
              network: method.network,
              category: method.category,
              currency: method.currency,
              min_amount: method.min_amount,
              max_amount: method.max_amount,
              fee_pct: method.fee_pct,
              instructions: method.instructions,
            }}
            globalFeePct={globalFeePct}
            wallets={wallets}
            balance={Number(user.balance)}
          />
        </Panel>
      </div>
    </div>
  );
}
