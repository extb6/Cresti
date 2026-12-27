import { History } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getUserStaking } from "@/lib/crypto-earn";
import { money } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";

export const metadata = { title: "Staking History" };
export const dynamic = "force-dynamic";

export default async function StakingHistoryPage() {
  const user = await requireUser();
  const positions = await getUserStaking(user.id);
  const totalEarned = positions.reduce((s, p) => s + p.earned, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Staking history" description="Every staking position you have opened, with rewards earned and final status." />
      <FeatureSubNav base="/app/staking" current="history" />


      <Panel title="All staking positions" subtitle="Newest first." icon={History}>
        {positions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
            No staking history yet.
          </p>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 font-mono text-[10px] uppercase tracking-widest text-slate-500">
                  <th className="py-2.5 font-medium">Pool</th>
                  <th className="py-2.5 font-medium">Amount</th>
                  <th className="py-2.5 font-medium">Rate</th>
                  <th className="py-2.5 font-medium">Earned</th>
                  <th className="py-2.5 font-medium">Started</th>
                  <th className="py-2.5 font-medium">Ended</th>
                  <th className="py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.id} className="border-b border-white/[0.04] last:border-0">
                    <td className="py-3">
                      <p className="font-medium text-white">{p.plan_name}</p>
                      <p className="font-mono text-[10px] text-slate-500">{p.coin}</p>
                    </td>
                    <td className="py-3 font-mono text-slate-200">{money(p.amount)}</td>
                    <td className="py-3 font-mono text-slate-400">{p.rate}% / day</td>
                    <td className="py-3 font-mono font-semibold text-neon-lime">+{money(p.earned)}</td>
                    <td className="py-3 text-slate-400">{new Date(p.started_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className="py-3 text-slate-400">{new Date(p.ends_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className="py-3 text-right">
                      <span className={`badge ${p.status === "active" ? "border-brand/30 bg-brand/10 text-brand-bright" : "border-white/10 bg-white/5 text-slate-400"}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Total positions</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{positions.length}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Total rewards earned</p>
            <p className="mt-3 font-mono text-2xl font-bold text-neon-lime">{money(totalEarned)}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Completed</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{positions.filter((p) => p.status !== "active").length}</p>
          </div>
        </div>
    </div>
  );
}
