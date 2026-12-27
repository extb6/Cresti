import Link from "next/link";
import { ArrowRight, Layers, ShieldCheck, Sparkles, TrendingUp, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getPlans, featureName, planAmountLabel, payoutFrequencyLabel } from "@/lib/plans";
import { sql } from "@/lib/db";
import { money } from "@/lib/format";
import { PageHeader, Panel, StatTile } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";

export const metadata = { title: "Plans Overview" };
export const dynamic = "force-dynamic";

export default async function PlansOverviewPage() {
  const user = await requireUser();
  const [plans, statsRes] = await Promise.all([
    getPlans(),
    sql<{ total: number; active: number; capital: number; profit: number }>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status = 'active')::int AS active,
              COALESCE(SUM(CASE WHEN status = 'active' THEN capital ELSE 0 END), 0)::float8 AS capital,
              COALESCE(SUM(profit), 0)::float8 AS profit
       FROM plan_activations WHERE user_id = $1`,
      [user.id],
    ),
  ]);
  const stats = statsRes.rows[0] ?? { total: 0, active: 0, capital: 0, profit: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auto trading plans overview"
        description="How auto trading plans work, every plan available across all sectors, and quick links to your active plans and history."
        actions={
          <Link href="/app/plans" className="btn-primary px-4 py-2 text-xs">
            Browse plans <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <FeatureSubNav base="/app/plans" current="overview" />


      <Panel title="How auto trading plans work" subtitle="Four steps from allocation to payout." icon={ShieldCheck}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "1. Choose any plan", body: "All loyalty levels can activate any plan. Plans reserved for KYC-verified members are clearly marked." },
            { title: "2. Allocate capital", body: "Enter an amount within the plan's range, or the fixed amount for fixed plans." },
            { title: "3. Daily profit accrues", body: "Profit accrues at the plan's daily rate and credits to your available balance." },
            { title: "4. Capital returns", body: "At the end of the cycle your full capital is returned with all earned profit." },
          ].map((s) => (
            <div key={s.title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
              <p className="text-sm font-semibold text-white">{s.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{s.body}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="All available plans" subtitle="Live plan terms across every sector." icon={Layers}>
        {plans.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
            No plans are available right now.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {plans.map((p) => (
              <div key={p.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{p.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">{featureName(p.feature_slug)}</p>
                  </div>
                  <span className="badge shrink-0 border-brand/30 bg-brand/10 text-brand-bright">
                    {p.daily_min}%–{p.daily_max}% / day
                  </span>
                </div>
                <dl className="mt-3 space-y-1.5 text-[11px]">
                  <div className="flex justify-between"><dt className="text-slate-500">Amount</dt><dd className="font-mono text-slate-200">{planAmountLabel(p)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Duration</dt><dd className="text-slate-200">{p.duration} days</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Payouts</dt><dd className="text-slate-200">{payoutFrequencyLabel(p.payout_frequency)}</dd></div>
                  {p.kyc_required && <div className="flex justify-between"><dt className="text-slate-500">Access</dt><dd className="text-neon-amber">KYC verified only</dd></div>}
                </dl>
              </div>
            ))}
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Available plans" value={String(plans.length)} icon={Layers} accent="text-brand-bright" sub="Across all sectors" />
          <StatTile label="Active plans" value={String(stats.active)} icon={TrendingUp} accent="text-neon-cyan" ring="border-neon-cyan/25 bg-neon-cyan/10" sub={`${stats.total} total activated`} />
          <StatTile label="Capital working" value={money(Number(stats.capital))} icon={Wallet} accent="text-neon-violet" ring="border-neon-violet/25 bg-neon-violet/10" sub="In active plans" />
          <StatTile label="Total profit" value={money(Number(stats.profit))} icon={Sparkles} accent="text-neon-lime" ring="border-neon-lime/25 bg-neon-lime/10" sub="All-time plan earnings" />
        </div>
    </div>
  );
}
