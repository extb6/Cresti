import Link from "next/link";
import { Users, Wallet, Unplug, MessageCircle, Settings2, ShieldAlert } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { money } from "@/lib/format";
import { adminDisconnectJointAction } from "@/app/actions/joint";
import { saveJointSettingsAction } from "@/app/actions/site";
import { AdminForm, CheckRow } from "@/components/admin/AdminForm";

export const metadata = { title: "Admin · Joint Accounts" };
export const dynamic = "force-dynamic";

type JointRow = {
  id: number;
  name: string;
  status: string;
  balance: number;
  created_at: string;
  disconnected_at: string | null;
  owner_name: string;
  owner_username: string;
  active_members: number;
  invited_members: number;
  active_plans: number;
  total_profit: number;
};

type MemberRow = {
  joint_id: number;
  user_id: number;
  name: string;
  username: string;
  role: string;
  status: string;
  contributed: number;
};

export default async function AdminJointPage() {
  await requireAdmin();
  const [settings, jointsRes, membersRes, statsRes] = await Promise.all([
    getSettings(),
    sql<JointRow>(
      `SELECT j.id, j.name, j.status, j.balance::float8 AS balance, j.created_at, j.disconnected_at,
              u.name AS owner_name, u.username AS owner_username,
              (SELECT COUNT(*)::int FROM joint_members m WHERE m.joint_id = j.id AND m.status = 'active') AS active_members,
              (SELECT COUNT(*)::int FROM joint_members m WHERE m.joint_id = j.id AND m.status = 'invited') AS invited_members,
              (SELECT COUNT(*)::int FROM joint_plans p WHERE p.joint_id = j.id AND p.status = 'active') AS active_plans,
              COALESCE((SELECT SUM(p.profit)::float8 FROM joint_plans p WHERE p.joint_id = j.id), 0) AS total_profit
       FROM joint_accounts j JOIN users u ON u.id = j.created_by
       ORDER BY (j.status = 'active') DESC, j.created_at DESC LIMIT 200`,
    ),
    sql<MemberRow>(
      `SELECT m.joint_id, m.user_id, u.name, u.username, m.role, m.status,
              COALESCE((SELECT SUM(c.amount)::float8 FROM joint_contributions c WHERE c.joint_id = m.joint_id AND c.user_id = m.user_id), 0) AS contributed
       FROM joint_members m JOIN users u ON u.id = m.user_id
       ORDER BY (m.role = 'owner') DESC, m.id ASC`,
    ),
    sql<{ total: number; active: number; disconnected: number; pooled: number }>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status = 'active')::int AS active,
              COUNT(*) FILTER (WHERE status = 'disconnected')::int AS disconnected,
              COALESCE(SUM(CASE WHEN status = 'active' THEN balance ELSE 0 END), 0)::float8 AS pooled
       FROM joint_accounts`,
    ),
  ]);
  const joints = jointsRes.rows;
  const stats = statsRes.rows[0] ?? { total: 0, active: 0, disconnected: 0, pooled: 0 };
  const membersByJoint = new Map<number, MemberRow[]>();
  for (const m of membersRes.rows) {
    const list = membersByJoint.get(m.joint_id) ?? [];
    list.push(m);
    membersByJoint.set(m.joint_id, list);
  }

  return (
    <div className="space-y-6">

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total joint accounts", value: String(stats.total), icon: Users, accent: "text-brand-bright" },
          { label: "Active", value: String(stats.active), icon: Users, accent: "text-neon-lime" },
          { label: "Disconnected", value: String(stats.disconnected), icon: Unplug, accent: "text-neon-red" },
          { label: "Pooled balance", value: money(Number(stats.pooled)), icon: Wallet, accent: "text-neon-cyan" },
        ].map((s) => (
          <div key={s.label} className="neon-card p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{s.label}</p>
              <s.icon className={`h-4 w-4 ${s.accent}`} />
            </div>
            <p className="mt-3 truncate font-mono text-2xl font-bold text-white">{s.value}</p>
          </div>
        ))}
      </div>

      <section className="neon-card max-w-2xl p-5">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-brand-bright">
          <Settings2 className="h-4 w-4" /> Joint account controls
        </h2>
        <div className="mt-4">
          <AdminForm action={saveJointSettingsAction} className="space-y-3">
            <CheckRow
              name="joint_enabled"
              label="Allow users to create joint accounts"
              hint="When off, existing joint accounts keep working but no new joint accounts can be created."
              checked={settings.joint_enabled !== "false"}
            />
          </AdminForm>
        </div>
      </section>

      {joints.length === 0 ? (
        <div className="neon-card py-12 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-600" />
          <p className="mt-3 text-sm text-slate-400">No joint accounts have been created yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {joints.map((j) => {
            const members = membersByJoint.get(j.id) ?? [];
            return (
              <article key={j.id} className="neon-card">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">{j.name}</h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Created by @{j.owner_username} ·{" "}
                      {new Date(j.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      j.status === "active"
                        ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
                        : "border-neon-red/30 bg-neon-red/10 text-neon-red"
                    }`}
                  >
                    {j.status === "active" ? "Active" : "Disconnected"}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                    <p className="text-slate-500">Joint wallet</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-100">{money(j.balance)}</p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                    <p className="text-slate-500">Members</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-100">
                      {j.active_members} active{j.invited_members > 0 ? ` · ${j.invited_members} invited` : ""}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                    <p className="text-slate-500">Active plans</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-100">{j.active_plans}</p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                    <p className="text-slate-500">Plan profit</p>
                    <p className="mt-0.5 font-mono font-semibold text-neon-lime">{money(j.total_profit)}</p>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  {members.map((m) => (
                    <div key={`${m.joint_id}-${m.user_id}`} className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2 text-[11px]">
                      <span className="min-w-0 truncate text-slate-300">
                        <span className="font-semibold text-white">{m.name}</span> @{m.username}
                        <span className="ml-1.5 text-slate-500">{m.role === "owner" ? "owner" : "member"}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-slate-400">{money(m.contributed)}</span>
                        <span
                          className={`badge ${
                            m.status === "active"
                              ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
                              : m.status === "invited"
                                ? "border-neon-amber/30 bg-neon-amber/10 text-neon-amber"
                                : "border-white/10 bg-white/5 text-slate-400"
                          }`}
                        >
                          {m.status}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>

                {j.status === "active" ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <MessageCircle className="h-3.5 w-3.5" /> Member chat is live for active members
                    </p>
                    <form action={adminDisconnectJointAction}>
                      <input type="hidden" name="joint_id" value={j.id} />
                      <button
                        type="submit"
                        className="btn-danger px-3 py-1.5 text-[11px]"
                        disabled={j.active_plans > 0}
                        title={j.active_plans > 0 ? "Wait for active joint plans to complete" : "Disconnect and split balance"}
                      >
                        <Unplug className="h-3.5 w-3.5" /> Disconnect &amp; split
                      </button>
                    </form>
                  </div>
                ) : (
                  <p className="mt-4 flex items-center gap-1.5 border-t border-white/[0.06] pt-3 text-[11px] text-slate-500">
                    <ShieldAlert className="h-3.5 w-3.5" /> Disconnected
                    {j.disconnected_at
                      ? ` on ${new Date(j.disconnected_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                      : ""}
                    . Chat page removed for all members.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      <p className="text-center text-[11px] text-slate-500">
        Users manage their own joint accounts at{" "}
        <Link href="/app/joint" className="text-brand-bright hover:underline">/app/joint</Link>.
      </p>
    </div>
  );
}
