import { History } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { featureName, payoutFrequencyLabel } from "@/lib/plans";
import { money, statusColor } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";

export const metadata = { title: "Plans History" };
export const dynamic = "force-dynamic";

type ActivationRow = {
  id: number;
  capital: number;
  profit: number;
  expires_at: string;
  created_at: string;
  status: string;
  plan_name: string;
  feature_slug: string;
  payout_frequency: string;
};

export default async function PlansHistoryPage() {
  const user = await requireUser();
  const [actsRes, histRes] = await Promise.all([
    sql<ActivationRow>(
      `SELECT a.id, a.capital::float8 AS capital, a.profit::float8 AS profit, a.expires_at, a.created_at,
              a.status, a.payout_frequency, p.name AS plan_name, p.feature_slug
       FROM plan_activations a JOIN plans p ON p.id = a.plan_id
       WHERE a.user_id = $1 ORDER BY a.created_at DESC LIMIT 100`,
      [user.id],
    ),
    sql<{ id: number; plan_name: string; profit: number; profit_percent: number; created_at: string }>(
      `SELECT h.id, p.name AS plan_name, h.profit::float8 AS profit, h.profit_percent::float8 AS profit_percent, h.created_at
       FROM plan_histories h JOIN plans p ON p.id = h.plan_id
       WHERE h.user_id = $1 ORDER BY h.id DESC LIMIT 60`,
      [user.id],
    ),
  ]);
  const activations = actsRes.rows;
  const histories = histRes.rows;
  const totalProfit = activations.reduce((s, a) => s + a.profit, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Plans history" description="All auto trading plan activations and every daily profit payout credited to your account." />
      <FeatureSubNav base="/app/plans" current="history" />


      <Panel title="All plan activations" subtitle="Newest first." icon={History}>
        {activations.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
            No plan activations yet.
          </p>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 font-mono text-[10px] uppercase tracking-widest text-slate-500">
                  <th className="py-2.5 font-medium">Plan</th>
                  <th className="py-2.5 font-medium">Sector</th>
                  <th className="py-2.5 font-medium">Capital</th>
                  <th className="py-2.5 font-medium">Profit</th>
                  <th className="py-2.5 font-medium">Started</th>
                  <th className="py-2.5 font-medium">Ended</th>
                  <th className="py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {activations.map((a) => (
                  <tr key={a.id} className="border-b border-white/[0.04] last:border-0">
                    <td className="py-3">
                      <p className="font-medium text-white">{a.plan_name}</p>
                      <p className="font-mono text-[10px] text-slate-500">{payoutFrequencyLabel(a.payout_frequency)}</p>
                    </td>
                    <td className="py-3 text-slate-400">{featureName(a.feature_slug)}</td>
                    <td className="py-3 font-mono text-slate-200">{money(a.capital)}</td>
                    <td className="py-3 font-mono font-semibold text-neon-lime">+{money(a.profit)}</td>
                    <td className="py-3 text-slate-400">{new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className="py-3 text-slate-400">{new Date(a.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className="py-3 text-right"><span className={`badge ${statusColor(a.status)}`}>{a.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Daily earnings" subtitle="Each entry is a profit credit from a plan." icon={History}>
        {histories.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
            No earnings recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 font-mono text-[10px] uppercase tracking-widest text-slate-500">
                  <th className="py-2.5 font-medium">Plan</th>
                  <th className="py-2.5 font-medium">Date</th>
                  <th className="py-2.5 font-medium">Return</th>
                  <th className="py-2.5 text-right font-medium">Profit</th>
                </tr>
              </thead>
              <tbody>
                {histories.map((h) => (
                  <tr key={h.id} className="border-b border-white/[0.04] last:border-0">
                    <td className="py-3 text-slate-200">{h.plan_name}</td>
                    <td className="py-3 text-slate-400">{new Date(h.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className="py-3 font-mono text-neon-cyan">{h.profit_percent.toFixed(2)}%</td>
                    <td className="py-3 text-right font-mono font-semibold text-neon-lime">+{money(h.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Total activations</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{activations.length}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Total plan profit</p>
            <p className="mt-3 font-mono text-2xl font-bold text-neon-lime">+{money(totalProfit)}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Earnings entries</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{histories.length}</p>
          </div>
        </div>
    </div>
  );
}
