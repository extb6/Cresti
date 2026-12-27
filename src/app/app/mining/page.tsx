import Link from "next/link";
import { Calculator, Cpu, ShieldCheck, TrendingUp, Zap } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getMiningPlans, getUserMining } from "@/lib/crypto-earn";
import { kycBlockMessage } from "@/lib/kyc";
import { money } from "@/lib/format";
import { activateMiningAction, closeMiningAction } from "@/app/actions/crypto-earn";
import { EarnPlanCard } from "@/components/app/EarnPlanCard";
import { EmptyState, Panel, StatTile } from "@/components/ui/DashboardUI";
import { IncomeCalculator } from "@/components/site/IncomeCalculator";

export const metadata = { title: "Cloud Mining" };
export const dynamic = "force-dynamic";

export default async function MiningPage() {
  const user = await requireUser();
  const [plans, positions, settings, kycMsg] = await Promise.all([
    getMiningPlans(),
    getUserMining(user.id),
    getSettings(),
    kycBlockMessage(user, "mining"),
  ]);
  const active = positions.filter((p) => p.status === "active");
  const allocated = active.reduce((s, p) => s + p.amount, 0);
  const earned = positions.reduce((s, p) => s + p.earned, 0);
  const daily = active.reduce((s, p) => s + (p.amount * p.rate) / 100, 0);
  const disabled = settings.mining_enabled === "false";

  return (
    <div className="space-y-6">

      {kycMsg && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neon-amber/30 bg-neon-amber/[0.07] px-4 py-3 text-xs text-neon-amber">
          <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0" /> {kycMsg}</span>
          <Link href="/app/settings?tab=kyc" className="font-semibold underline underline-offset-2">Verify identity</Link>
        </div>
      )}


      <Panel title="Cloud mining contracts" subtitle="Pick a rig, choose your power allocation and collect daily mining rewards.">
        {disabled ? (
          <p className="py-8 text-center text-sm text-slate-400">Cloud mining is temporarily paused by the platform.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {plans.map((p) => (
              <EarnPlanCard
                key={p.id}
                action={activateMiningAction}
                cta="Start mining"
                plan={{
                  id: p.id,
                  name: p.name,
                  coin: p.coin,
                  headline: `${p.hashrate} · ${p.duration_days} days`,
                  subline: `${p.hashrate} managed hashrate`,
                  dailyRate: p.daily_rate,
                  min: p.min_amount,
                  max: p.max_amount,
                  badge: p.coin,
                  accent: "mining",
                }}
              />
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Your mining contracts" subtitle="Monitor your rigs, earned income and contract end dates.">
        {positions.length === 0 ? (
          <EmptyState icon={Cpu} title="No active rigs yet" description="Start a cloud mining contract above to earn daily percentage income." />
        ) : (
          <div className="space-y-3">
            {positions.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 p-4">
                <div>
                  <p className="text-sm font-semibold text-white">{p.plan_name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {money(p.amount)} · {p.rate}% / day · mined {money(p.earned)} · ends {new Date(p.ends_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`badge ${p.status === "active" ? "border-brand/30 bg-brand/10 text-brand-bright" : "border-white/10 text-slate-400"}`}>
                    {p.status}
                  </span>
                  {p.status === "active" && (
                    <form action={closeMiningAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <button type="submit" className="text-[11px] font-semibold text-slate-400 hover:text-neon-red">Stop &amp; return principal</button>
                    </form>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <section className="neon-card">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand/25 bg-brand/10 text-brand-bright">
            <Calculator className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">Mining income calculator</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Estimate your daily and total mining rewards for every cloud mining contract.
            </p>
          </div>
        </div>
        <IncomeCalculator
          embedded
          products={plans.map((p) => ({ id: String(p.id), label: `${p.name} (${p.coin})`, dailyPct: p.daily_rate }))}
        />
      </section>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="Active hashrate power" value={money(allocated)} icon={Cpu} accent="text-brand-bright" />
          <StatTile label="Daily mining income" value={money(daily)} icon={TrendingUp} accent="text-neon-lime" />
          <StatTile label="Total mined" value={money(earned)} icon={Zap} accent="text-neon-cyan" />
        </div>
    </div>
  );
}
