import Link from "next/link";
import { ArrowRight, Bot as BotIcon, Layers, ShieldCheck, TrendingUp, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { money } from "@/lib/format";
import { PageHeader, Panel, StatTile } from "@/components/ui/DashboardUI";
import { FeatureSubNav } from "@/components/app/FeatureSubNav";
import type { Bot, Activation } from "@/lib/types";

export const metadata = { title: "Bots Overview" };
export const dynamic = "force-dynamic";

export default async function BotsOverviewPage() {
  const user = await requireUser();
  const [botsRes, actsRes] = await Promise.all([
    sql<Bot>(
      `SELECT id, name, slug, tagline, daily_min::float8 AS daily_min, daily_max::float8 AS daily_max,
              min::float8 AS min, max::float8 AS max, duration, duration_type, status, color, logo, unlock_level
       FROM bots WHERE status = TRUE ORDER BY id ASC`,
    ),
    sql<Activation>(
      `SELECT a.id, a.user_id, a.bot_id, a.capital::float8 AS capital, a.balance::float8 AS balance,
              a.profit::float8 AS profit, a.expires_at, a.status, a.last_accrued_at, a.created_at,
              b.name AS bot_name, b.color AS bot_color
       FROM bot_activations a JOIN bots b ON b.id = a.bot_id
       WHERE a.user_id = $1 ORDER BY a.created_at DESC`,
      [user.id],
    ),
  ]);
  const bots = botsRes.rows;
  const activations = actsRes.rows;
  const active = activations.filter((a) => a.status === "active");
  const totalProfit = activations.reduce((s, a) => s + a.profit, 0);
  const capital = active.reduce((s, a) => s + a.capital, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recoverly Bots overview"
        description="Automated trading bots that accrue daily profit into your balance. Compare bots, review active positions or check your history."
        actions={
          <Link href="/app/bots" className="btn-primary px-4 py-2 text-xs">
            Activate a bot <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <FeatureSubNav base="/app/bots" current="overview" />


      <Panel title="How Recoverly Bots work" subtitle="Four steps from activation to daily profit." icon={ShieldCheck}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "1. Choose a bot", body: "Compare daily return range, capital limits and cycle duration." },
            { title: "2. Activate capital", body: "Allocate funds from your available balance to start the bot." },
            { title: "3. Profit accrues daily", body: "The bot trades automatically and profit credits to your balance every day." },
            { title: "4. Cycle completes", body: "At the end of the cycle your capital is returned with all accrued profit." },
          ].map((s) => (
            <div key={s.title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
              <p className="text-sm font-semibold text-white">{s.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{s.body}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Available bots" subtitle="Live bot terms. Open the feature page to activate." icon={BotIcon}>
        {bots.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
            No bots are available right now.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {bots.map((b) => (
              <div key={b.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/40">
                      {b.logo ? <img src={b.logo} alt="" className="h-8 w-8 object-contain" /> : <BotIcon className="h-4 w-4 text-neon-violet" />}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{b.name}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-500">{b.duration} {b.duration_type}</p>
                    </div>
                  </div>
                  <span className="badge border-neon-violet/30 bg-neon-violet/10 text-neon-violet">
                    {b.daily_min}%–{b.daily_max}% / day
                  </span>
                </div>
                <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{b.tagline}</p>
                <p className="mt-3 font-mono text-[11px] text-slate-300">
                  {money(b.min)} – {money(b.max)}
                </p>
              </div>
            ))}
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Available bots" value={String(bots.length)} icon={BotIcon} accent="text-neon-violet" ring="border-neon-violet/25 bg-neon-violet/10" sub="Ready to activate" />
          <StatTile label="Active positions" value={String(active.length)} icon={Layers} accent="text-brand-bright" sub={`${money(capital)} allocated`} />
          <StatTile label="Bot profit" value={money(totalProfit)} icon={TrendingUp} accent="text-neon-lime" ring="border-neon-lime/25 bg-neon-lime/10" sub="Earned across all bots" />
          <StatTile label="Available balance" value={money(user.balance)} icon={Wallet} accent="text-neon-cyan" ring="border-neon-cyan/25 bg-neon-cyan/10" sub="Ready to allocate" />
        </div>
    </div>
  );
}
