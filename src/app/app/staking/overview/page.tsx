import Link from "next/link";
import { ArrowRight, Coins, Layers, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getStakingPlans, getUserStaking } from "@/lib/crypto-earn";
import { money } from "@/lib/format";
import { PageHeader, Panel, StatTile } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";

export const metadata = { title: "Staking Overview" };
export const dynamic = "force-dynamic";

export default async function StakingOverviewPage() {
  const user = await requireUser();
  const [plans, positions, settings] = await Promise.all([
    getStakingPlans(),
    getUserStaking(user.id),
    getSettings(),
  ]);
  const active = positions.filter((p) => p.status === "active");
  const staked = active.reduce((s, p) => s + p.amount, 0);
  const earned = positions.reduce((s, p) => s + p.earned, 0);
  const daily = active.reduce((s, p) => s + (p.amount * p.rate) / 100, 0);
  const disabled = settings.staking_enabled === "false";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staking overview"
        description="Understand how crypto staking works, see every available pool and jump straight into active positions or history."
        actions={
          <Link href="/app/staking" className="btn-primary px-4 py-2 text-xs">
            Stake now <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <FeatureSubNav base="/app/staking" current="overview" />

      {disabled && (
        <div className="rounded-2xl border border-neon-amber/25 bg-neon-amber/[0.06] px-4 py-3 text-xs text-neon-amber">
          Staking is temporarily paused by the platform.
        </div>
      )}


      <Panel title="How staking works" subtitle="Four steps from idle assets to daily rewards." icon={ShieldCheck}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "1. Pick a pool", body: "Choose a staking pool by coin, APR and lock period." },
            { title: "2. Allocate funds", body: "Enter an amount within the pool's minimum and maximum limits and confirm." },
            { title: "3. Earn daily", body: "Rewards accrue every 24 hours and credit automatically to your available balance." },
            { title: "4. Unstake anytime", body: "Flexible pools let you return principal on demand; locked pools release at term end." },
          ].map((s) => (
            <div key={s.title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
              <p className="text-sm font-semibold text-white">{s.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{s.body}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Available staking pools" subtitle="Live pool terms. Open the feature page to activate." icon={Coins}>
        {plans.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
            No staking pools are available right now.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {plans.map((p) => (
              <div key={p.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">{p.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">{p.coin}</p>
                  </div>
                  <span className="badge border-brand/30 bg-brand/10 text-brand-bright">{p.apr}% APR</span>
                </div>
                <dl className="mt-3 space-y-1.5 text-[11px]">
                  <div className="flex justify-between"><dt className="text-slate-500">Daily rate</dt><dd className="font-mono text-neon-lime">{p.daily_rate}%</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Lock</dt><dd className="text-slate-200">{p.lock_days ? `${p.lock_days} days` : "Flexible"}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Range</dt><dd className="font-mono text-slate-200">{money(p.min_amount)}–{money(p.max_amount)}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Currently staked" value={money(staked)} icon={Coins} accent="text-brand-bright" sub={`${active.length} active position${active.length === 1 ? "" : "s"}`} />
          <StatTile label="Daily rewards" value={money(daily)} icon={TrendingUp} accent="text-neon-lime" ring="border-neon-lime/25 bg-neon-lime/10" sub="Estimated at current rates" />
          <StatTile label="Total earned" value={money(earned)} icon={Sparkles} accent="text-neon-cyan" ring="border-neon-cyan/25 bg-neon-cyan/10" sub="All-time staking rewards" />
          <StatTile label="Available pools" value={String(plans.length)} icon={Layers} accent="text-neon-violet" ring="border-neon-violet/25 bg-neon-violet/10" sub="Across supported coins" />
        </div>
    </div>
  );
}
