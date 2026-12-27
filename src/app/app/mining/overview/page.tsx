import Link from "next/link";
import { ArrowRight, Cpu, Layers, ShieldCheck, TrendingUp, Zap } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getMiningPlans, getUserMining } from "@/lib/crypto-earn";
import { money } from "@/lib/format";
import { PageHeader, Panel, StatTile } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";

export const metadata = { title: "Mining Overview" };
export const dynamic = "force-dynamic";

export default async function MiningOverviewPage() {
  const user = await requireUser();
  const [plans, positions, settings] = await Promise.all([
    getMiningPlans(),
    getUserMining(user.id),
    getSettings(),
  ]);
  const active = positions.filter((p) => p.status === "active");
  const allocated = active.reduce((s, p) => s + p.amount, 0);
  const earned = positions.reduce((s, p) => s + p.earned, 0);
  const daily = active.reduce((s, p) => s + (p.amount * p.rate) / 100, 0);
  const disabled = settings.mining_enabled === "false";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cloud mining overview"
        description="See how cloud mining works, compare every contract and move to active contracts or history."
        actions={
          <Link href="/app/mining" className="btn-primary px-4 py-2 text-xs">
            Start mining <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <FeatureSubNav base="/app/mining" current="overview" />

      {disabled && (
        <div className="rounded-2xl border border-neon-amber/25 bg-neon-amber/[0.06] px-4 py-3 text-xs text-neon-amber">
          Cloud mining is temporarily paused by the platform.
        </div>
      )}


      <Panel title="How cloud mining works" subtitle="Four steps from hashrate to daily payouts." icon={ShieldCheck}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "1. Choose a contract", body: "Pick a mining contract by coin, hashrate, daily rate and duration." },
            { title: "2. Allocate power", body: "Enter an amount within the contract's minimum and maximum limits." },
            { title: "3. Get daily payouts", body: "Mining rewards accrue every 24 hours and credit to your available balance." },
            { title: "4. Close anytime", body: "Stop a contract early to return principal, or let it complete for the full term." },
          ].map((s) => (
            <div key={s.title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
              <p className="text-sm font-semibold text-white">{s.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{s.body}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Available mining contracts" subtitle="Live contract terms. Open the feature page to start mining." icon={Cpu}>
        {plans.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
            No mining contracts are available right now.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {plans.map((p) => (
              <div key={p.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">{p.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">{p.coin} · {p.hashrate}</p>
                  </div>
                  <span className="badge border-brand/30 bg-brand/10 text-brand-bright">{p.daily_rate}% / day</span>
                </div>
                <dl className="mt-3 space-y-1.5 text-[11px]">
                  <div className="flex justify-between"><dt className="text-slate-500">Duration</dt><dd className="text-slate-200">{p.duration_days} days</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Range</dt><dd className="font-mono text-slate-200">{money(p.min_amount)}–{money(p.max_amount)}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Active hashrate power" value={money(allocated)} icon={Cpu} accent="text-brand-bright" sub={`${active.length} active contract${active.length === 1 ? "" : "s"}`} />
          <StatTile label="Daily mining income" value={money(daily)} icon={TrendingUp} accent="text-neon-lime" ring="border-neon-lime/25 bg-neon-lime/10" sub="Estimated at current rates" />
          <StatTile label="Total mined" value={money(earned)} icon={Zap} accent="text-neon-cyan" ring="border-neon-cyan/25 bg-neon-cyan/10" sub="All-time mining rewards" />
          <StatTile label="Contracts available" value={String(plans.length)} icon={Layers} accent="text-neon-violet" ring="border-neon-violet/25 bg-neon-violet/10" sub="Across supported coins" />
        </div>
    </div>
  );
}
