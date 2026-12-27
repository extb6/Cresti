import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Clock,
  HandCoins,
  MessageCircle,
  ShieldAlert,
  Users,
  Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import {
  getJointMembers,
  getJointPlans,
  getJointTransactions,
  isActiveJointMember,
} from "@/lib/joint";
import { getPlans } from "@/lib/plans";
import { money } from "@/lib/format";
import { PageHeader, Panel, StatTile } from "@/components/ui/DashboardUI";
import {
  JointContributeForm,
  JointDisconnectButton,
  JointPlanForm,
  JointWithdrawButton,
} from "@/components/app/JointForms";

export const metadata = { title: "Joint Account" };
export const dynamic = "force-dynamic";

export default async function JointAccountDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const jointId = Number(id);
  if (!Number.isFinite(jointId)) notFound();

  const accRes = await sql<{
    id: number;
    name: string;
    status: string;
    balance: number;
    my_role: string;
    my_status: string;
    disconnected_at: string | null;
  }>(
    `SELECT j.id, j.name, j.status, j.balance::float8 AS balance, m.role AS my_role, m.status AS my_status, j.disconnected_at
     FROM joint_accounts j JOIN joint_members m ON m.joint_id = j.id AND m.user_id = $2
     WHERE j.id = $1`,
    [jointId, user.id],
  );
  const acc = accRes.rows[0];
  if (!acc) notFound();

  const [members, jointPlans, ledger, allPlans, canChat] = await Promise.all([
    getJointMembers(jointId),
    getJointPlans(jointId),
    getJointTransactions(jointId, 40),
    getPlans(),
    isActiveJointMember(jointId, user.id),
  ]);

  const isActive = acc.status === "active" && acc.my_status === "active";
  const activeMembers = members.filter((m) => m.status === "active");
  const activePlans = jointPlans.filter((p) => p.status === "active");
  const totalProfit = jointPlans.reduce((sum, p) => sum + Number(p.profit), 0);
  const planOptions = allPlans
    .filter((p) => p.feature_slug === "plans" || p.feature_slug === "bots")
    .map((p) => ({
      id: p.id,
      name: p.name,
      amount_type: p.amount_type,
      min_amount: p.min_amount,
      max_amount: p.max_amount,
      fixed_amount: p.fixed_amount,
      duration: p.duration,
      daily_min: p.daily_min,
      daily_max: p.daily_max,
      kyc_required: p.kyc_required,
    }));
  const usablePlans = planOptions.length > 0 ? planOptions : allPlans.map((p) => ({
    id: p.id,
    name: p.name,
    amount_type: p.amount_type,
    min_amount: p.min_amount,
    max_amount: p.max_amount,
    fixed_amount: p.fixed_amount,
    duration: p.duration,
    daily_min: p.daily_min,
    daily_max: p.daily_max,
    kyc_required: p.kyc_required,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={acc.name}
        description={
          acc.status === "disconnected"
            ? "This joint account has been disconnected. Its chat and shared tools are no longer available."
            : "Pool funds with your members, run a shared plan and split everything equally."
        }
        actions={
          <>
            <Link href="/app/joint" className="btn-ghost px-4 py-2 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" /> All joint accounts
            </Link>
            {canChat && (
              <Link href={`/app/joint/${jointId}/chat`} className="btn-primary px-4 py-2 text-xs">
                <MessageCircle className="h-3.5 w-3.5" /> Member chat
              </Link>
            )}
          </>
        }
      />

      {acc.status === "disconnected" && (
        <div className="flex items-start gap-2 rounded-2xl border border-neon-red/25 bg-neon-red/[0.06] px-4 py-3 text-xs text-neon-red">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Joint account disconnected</p>
            <p className="mt-0.5 text-neon-red/80">
              Any remaining balance was split equally across active members. The private chat page has been removed.
            </p>
          </div>
        </div>
      )}


      {isActive ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Contribute funds" subtitle="Transfer from your own available balance into the joint wallet." icon={HandCoins}>
            <JointContributeForm jointId={jointId} balance={Number(user.balance)} />
          </Panel>

          <Panel title="Start a joint plan" subtitle="Use the pooled joint wallet. Returns accumulate in the joint wallet." icon={Activity}>
            {activeMembers.length < 2 ? (
              <p className="rounded-xl border border-neon-amber/25 bg-neon-amber/[0.07] px-3 py-2 text-xs text-neon-amber">
                At least two active members are required before a joint plan can start.
              </p>
            ) : (
              <JointPlanForm
                jointId={jointId}
                plans={usablePlans}
                jointBalance={Number(acc.balance)}
                kycVerified={user.kyc_status === "verified"}
              />
            )}
          </Panel>

          <Panel title="Withdraw & split equally" subtitle="Splits the entire joint wallet equally into each member's available balance." icon={Wallet}>
            {activePlans.length > 0 ? (
              <p className="rounded-xl border border-neon-amber/25 bg-neon-amber/[0.07] px-3 py-2 text-xs text-neon-amber">
                {activePlans.length} joint plan{activePlans.length === 1 ? " is" : "s are"} still running. Wait for
                completion so all capital and earnings accumulate in the joint wallet before splitting.
              </p>
            ) : (
              <>
                <p className="mb-3 text-xs leading-relaxed text-slate-400">
                  Current joint wallet: <span className="font-mono text-slate-200">{money(acc.balance)}</span>. Each of the{" "}
                  {activeMembers.length} active member{activeMembers.length === 1 ? "" : "s"} receives{" "}
                  <span className="font-mono text-neon-lime">
                    {money(activeMembers.length ? Math.floor((Number(acc.balance) / activeMembers.length) * 100) / 100 : 0)}
                  </span>.
                </p>
                <JointWithdrawButton jointId={jointId} balance={Number(acc.balance)} disabled={activeMembers.length === 0} />
              </>
            )}
          </Panel>

          <Panel title="Disconnect joint account" subtitle="Disconnecting splits any remaining balance equally and removes the member chat." icon={ShieldAlert}>
            {activePlans.length > 0 ? (
              <p className="rounded-xl border border-neon-amber/25 bg-neon-amber/[0.07] px-3 py-2 text-xs text-neon-amber">
                Active joint plans must complete before this joint account can be disconnected.
              </p>
            ) : (
              <>
                <p className="mb-3 text-xs leading-relaxed text-slate-400">
                  This is permanent. The shared wallet, plans and the private member chat page disappear for everyone.
                </p>
                <JointDisconnectButton jointId={jointId} />
              </>
            )}
          </Panel>
        </div>
      ) : acc.status === "active" && acc.my_status === "invited" ? (
        <div className="rounded-2xl border border-neon-amber/25 bg-neon-amber/[0.06] px-4 py-3 text-xs text-neon-amber">
          You have been invited to this joint account. Accept the invitation from the{" "}
          <Link href="/app/joint" className="font-semibold underline">Joint Accounts</Link> page to contribute, start plans and chat.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Panel title="Members" subtitle="Contributions and membership status." icon={Users}>
          <div className="space-y-2.5">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/20 text-xs font-bold text-white">
                    {m.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {m.name} <span className="font-normal text-slate-500">@{m.username}</span>
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {m.role === "owner" ? "Owner" : "Member"} ·{" "}
                      <span
                        className={
                          m.status === "active"
                            ? "text-neon-lime"
                            : m.status === "invited"
                              ? "text-neon-amber"
                              : "text-slate-500"
                        }
                      >
                        {m.status === "active" ? "Active" : m.status === "invited" ? "Invited" : "Declined"}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-semibold text-slate-200">{money(m.contributed)}</p>
                  <p className="text-[10px] text-slate-500">contributed</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Joint plans" subtitle="Shared plans funded from the joint wallet." icon={Activity}>
          {jointPlans.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
              No joint plans yet. Contribute funds, then start a plan together.
            </p>
          ) : (
            <div className="space-y-2.5">
              {jointPlans.map((p) => {
                const remaining = Math.max(0, Math.ceil((new Date(p.expires_at).getTime() - Date.now()) / 86_400_000));
                return (
                  <div key={p.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-white">{p.plan_name}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500">
                          <Clock className="h-3 w-3" />
                          {p.status === "active" ? `${remaining} day${remaining === 1 ? "" : "s"} left` : "Completed"}
                        </p>
                      </div>
                      <span
                        className={`badge ${
                          p.status === "active"
                            ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
                            : "border-white/10 bg-white/5 text-slate-400"
                        }`}
                      >
                        {p.status === "active" ? "Active" : "Completed"}
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <p className="text-slate-500">Capital</p>
                        <p className="font-mono text-slate-200">{money(p.capital)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Profit</p>
                        <p className="font-mono text-neon-lime">+{money(p.profit)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Ends</p>
                        <p className="font-mono text-slate-200">
                          {new Date(p.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Joint wallet ledger" subtitle="Every contribution, plan and payout on this joint account." icon={Wallet}>
        {ledger.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-slate-500">
            No joint wallet activity yet.
          </p>
        ) : (
          <div className="divide-y divide-white/5">
            {ledger.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-200">{t.description}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {t.user_name ? `${t.user_name} · ` : ""}
                    {new Date(t.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <span className={`font-mono text-xs font-semibold ${t.type === "credit" ? "text-neon-lime" : "text-neon-red"}`}>
                  {t.type === "credit" ? "+" : "−"}
                  {money(t.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Panel>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Joint wallet balance"
            value={money(acc.balance)}
            icon={Wallet}
            accent="text-neon-lime"
            ring="border-neon-lime/25 bg-neon-lime/10"
            sub="Shared across members"
          />
          <StatTile
            label="Active members"
            value={String(activeMembers.length)}
            icon={Users}
            accent="text-brand-bright"
            ring="border-brand/25 bg-brand/10"
            sub="Equal share each"
          />
          <StatTile
            label="Active joint plans"
            value={String(activePlans.length)}
            icon={Activity}
            accent="text-neon-violet"
            ring="border-neon-violet/25 bg-neon-violet/10"
            sub="Earning into joint wallet"
          />
          <StatTile
            label="Total plan profit"
            value={money(totalProfit)}
            icon={HandCoins}
            accent="text-neon-cyan"
            ring="border-neon-cyan/25 bg-neon-cyan/10"
            sub="Accumulated so far"
          />
        </div>
    </div>
  );
}
