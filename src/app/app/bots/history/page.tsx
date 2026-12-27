import { History } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { money, pct, statusColor } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";
import type { Activation } from "@/lib/types";

export const metadata = { title: "Bots History" };
export const dynamic = "force-dynamic";

export default async function BotsHistoryPage() {
  const user = await requireUser();
  const [actsRes, histRes] = await Promise.all([
    sql<Activation>(
      `SELECT a.id, a.user_id, a.bot_id, a.capital::float8 AS capital, a.balance::float8 AS balance,
              a.profit::float8 AS profit, a.expires_at, a.status, a.last_accrued_at, a.created_at,
              b.name AS bot_name, b.color AS bot_color
       FROM bot_activations a JOIN bots b ON b.id = a.bot_id
       WHERE a.user_id = $1 ORDER BY a.created_at DESC LIMIT 100`,
      [user.id],
    ),
    sql<{ id: number; bot_name: string; profit: number; profit_percent: number; created_at: string }>(
      `SELECT h.id, b.name AS bot_name, h.profit::float8 AS profit, h.profit_percent::float8 AS profit_percent, h.created_at
       FROM bot_histories h JOIN bots b ON b.id = h.bot_id
       WHERE h.user_id = $1 ORDER BY h.id DESC LIMIT 60`,
      [user.id],
    ),
  ]);
  const activations = actsRes.rows;
  const histories = histRes.rows;
  const totalProfit = activations.reduce((s, a) => s + a.profit, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Bots history" description="All bot activations and every daily profit payout credited to your account." />
      <FeatureSubNav base="/app/bots" current="history" />


      <Panel title="All bot activations" subtitle="Newest first." icon={History}>
        {activations.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
            No bot activations yet.
          </p>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 font-mono text-[10px] uppercase tracking-widest text-slate-500">
                  <th className="py-2.5 font-medium">Bot</th>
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
                    <td className="py-3 font-medium text-white">{a.bot_name}</td>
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

      <Panel title="Daily profit payouts" subtitle="Each entry is a profit credit from a bot." icon={History}>
        {histories.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
            No payouts recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 font-mono text-[10px] uppercase tracking-widest text-slate-500">
                  <th className="py-2.5 font-medium">Bot</th>
                  <th className="py-2.5 font-medium">Date</th>
                  <th className="py-2.5 font-medium">Return</th>
                  <th className="py-2.5 text-right font-medium">Profit</th>
                </tr>
              </thead>
              <tbody>
                {histories.map((h) => (
                  <tr key={h.id} className="border-b border-white/[0.04] last:border-0">
                    <td className="py-3 text-slate-200">{h.bot_name}</td>
                    <td className="py-3 text-slate-400">{new Date(h.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className="py-3 font-mono text-neon-cyan">{pct(h.profit_percent)}</td>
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
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Total bot profit</p>
            <p className="mt-3 font-mono text-2xl font-bold text-neon-lime">+{money(totalProfit)}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Payout entries</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{histories.length}</p>
          </div>
        </div>
    </div>
  );
}
