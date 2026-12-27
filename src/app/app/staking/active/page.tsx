import Link from "next/link";
import { ArrowRight, Coins } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getUserStaking } from "@/lib/crypto-earn";
import { closeStakingAction } from "@/app/actions/crypto-earn";
import { money } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";

export const metadata = { title: "Active Staking" };
export const dynamic = "force-dynamic";

function pctBetween(start: string, end: string) {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (e <= s) return 100;
  return Math.max(0, Math.min(100, Math.round(((Date.now() - s) / (e - s)) * 100)));
}

export default async function StakingActivePage() {
  const user = await requireUser();
  const positions = await getUserStaking(user.id);
  const active = positions.filter((p) => p.status === "active");
  const staked = active.reduce((s, p) => s + p.amount, 0);
  const daily = active.reduce((s, p) => s + (p.amount * p.rate) / 100, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Active staking plans"
        description="Monitor every staking position currently earning for you. Rewards credit automatically each day."
        actions={
          <Link href="/app/staking" className="btn-primary px-4 py-2 text-xs">
            New stake <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <FeatureSubNav base="/app/staking" current="active" />


      <Panel title="Active positions" subtitle="Unstake flexible positions at any time." icon={Coins}>
        {active.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
            <p className="text-sm text-slate-400">No active staking positions.</p>
            <Link href="/app/staking" className="btn-primary mt-4 inline-flex px-4 py-2 text-xs">
              Browse staking pools
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {active.map((p) => (
              <div key={p.id} className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{p.plan_name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {p.coin} · {p.rate}% / day · started {new Date(p.started_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="badge border-brand/30 bg-brand/10 text-brand-bright">Active</span>
                    <form action={closeStakingAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <button type="submit" className="text-[11px] font-semibold text-slate-400 hover:text-neon-red">
                        Unstake principal
                      </button>
                    </form>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="font-mono text-sm text-white">{money(p.amount)}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Staked</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="font-mono text-sm text-neon-lime">+{money(p.earned)}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Earned</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="font-mono text-sm text-white">
                      {new Date(p.ends_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Ends</p>
                  </div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand to-neon-violet"
                    style={{ width: `${pctBetween(p.started_at, p.ends_at)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Active positions</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{active.length}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Total staked</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{money(staked)}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Daily rewards</p>
            <p className="mt-3 font-mono text-2xl font-bold text-neon-lime">{money(daily)}</p>
          </div>
        </div>
    </div>
  );
}
