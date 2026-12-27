import Link from "next/link";
import { ArrowRight, Bot as BotIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { money, statusColor } from "@/lib/format";
import { daysRemaining, progressPct } from "@/lib/profit";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";
import type { Activation } from "@/lib/types";

export const metadata = { title: "Active Bot Plans" };
export const dynamic = "force-dynamic";

export default async function BotsActivePage() {
  const user = await requireUser();
  const actsRes = await sql<Activation>(
    `SELECT a.id, a.user_id, a.bot_id, a.capital::float8 AS capital, a.balance::float8 AS balance,
            a.profit::float8 AS profit, a.expires_at, a.status, a.last_accrued_at, a.created_at,
            b.name AS bot_name, b.color AS bot_color
     FROM bot_activations a JOIN bots b ON b.id = a.bot_id
     WHERE a.user_id = $1 AND a.status = 'active' ORDER BY a.created_at DESC`,
    [user.id],
  );
  const active = actsRes.rows;
  const capital = active.reduce((s, a) => s + a.capital, 0);
  const profit = active.reduce((s, a) => s + a.profit, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Active bot plans"
        description="Every Recoverly Bot currently running for you, with live profit and cycle progress."
        actions={
          <Link href="/app/bots" className="btn-primary px-4 py-2 text-xs">
            Activate a bot <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <FeatureSubNav base="/app/bots" current="active" />


      <Panel title="Running bots" subtitle="Profit accrues automatically each day." icon={BotIcon}>
        {active.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
            <p className="text-sm text-slate-400">No active bot positions.</p>
            <Link href="/app/bots" className="btn-primary mt-4 inline-flex px-4 py-2 text-xs">
              Browse bots
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {active.map((a) => (
              <div key={a.id} className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{a.bot_name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      Started {new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </p>
                  </div>
                  <span className={`badge ${statusColor(a.status)}`}>{a.status}</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="font-mono text-sm text-white">{money(a.capital)}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Capital</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="font-mono text-sm text-neon-lime">+{money(a.profit)}</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Profit</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] py-2">
                    <p className="font-mono text-sm text-white">{daysRemaining(a.expires_at)}d</p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Remaining</p>
                  </div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-neon-violet to-brand"
                    style={{ width: `${progressPct(a.created_at, a.expires_at)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Active bots</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{active.length}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Capital allocated</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{money(capital)}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Profit accrued</p>
            <p className="mt-3 font-mono text-2xl font-bold text-neon-lime">+{money(profit)}</p>
          </div>
        </div>
    </div>
  );
}
