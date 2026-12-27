import Link from "next/link";
import { ArrowRight, HandCoins, MessageCircle, Plus, Users, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getJointAccountsForUser, getJointPendingInvites } from "@/lib/joint";
import { money } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { JointCreateForm, JointInviteActions } from "@/components/app/JointForms";

export const metadata = { title: "Joint Accounts" };
export const dynamic = "force-dynamic";

export default async function JointAccountsPage() {
  const user = await requireUser();
  const [accounts, invites, settings] = await Promise.all([
    getJointAccountsForUser(user.id),
    getJointPendingInvites(user.id),
    getSettings(),
  ]);
  const enabled = settings.joint_enabled !== "false";
  const active = accounts.filter((a) => a.status === "active" && a.my_status === "active");
  const totalBalance = active.reduce((sum, a) => sum + Number(a.balance), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Joint Accounts"
        description="Combine two or more accounts into one joint wallet. Contribute together, run a shared plan, split the returns equally and chat live with your members."
        actions={
          <Link href="/features/joint-accounts" className="btn-ghost px-4 py-2 text-xs">
            How it works <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {invites.length > 0 && (
        <Panel title="Pending invitations" subtitle="Accept to activate the joint account and unlock its shared wallet and chat." icon={Users}>
          <div className="space-y-3">
            {invites.map((inv) => (
              <div key={inv.id} className="flex flex-col gap-3 rounded-2xl border border-brand/25 bg-brand/[0.05] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{inv.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {inv.members} active member{inv.members === 1 ? "" : "s"} · Joint wallet {money(inv.balance)}
                  </p>
                </div>
                <div className="w-full sm:w-64">
                  <JointInviteActions jointId={inv.id} name={inv.name} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <Panel title="Create a joint account" subtitle="Invite one or more members to pool funds together." icon={Plus}>
          <JointCreateForm enabled={enabled} />
        </Panel>

        <Panel
          title="Your joint accounts"
          subtitle={active.length > 0 ? `${active.length} active · ${money(totalBalance)} in shared wallets` : "No active joint accounts yet."}
          icon={Users}
        >
          {accounts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-10 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm text-slate-400">You are not part of any joint account yet.</p>
              <p className="mt-1 text-xs text-slate-500">Create one and invite members, or accept an invitation.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.map((acc) => {
                const isActive = acc.status === "active" && acc.my_status === "active";
                const isInvited = acc.status === "active" && acc.my_status === "invited";
                return (
                  <div
                    key={acc.id}
                    className={`rounded-2xl border p-4 ${
                      isActive ? "border-brand/25 bg-brand/[0.04]" : "border-white/10 bg-black/20"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                          {acc.name}
                          <span
                            className={`badge ${
                              isActive
                                ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
                                : isInvited
                                  ? "border-neon-amber/30 bg-neon-amber/10 text-neon-amber"
                                  : "border-white/10 bg-white/5 text-slate-400"
                            }`}
                          >
                            {acc.status === "disconnected" ? "Disconnected" : isInvited ? "Invitation pending" : "Active"}
                          </span>
                          {acc.my_role === "owner" && (
                            <span className="badge border-white/10 bg-white/5 text-slate-400">Owner</span>
                          )}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {acc.members} active member{acc.members === 1 ? "" : "s"} · Joint wallet{" "}
                          <span className="font-mono text-slate-200">{money(acc.balance)}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isActive && (
                          <Link href={`/app/joint/${acc.id}/chat`} className="btn-ghost px-3 py-1.5 text-[11px]">
                            <MessageCircle className="h-3.5 w-3.5" /> Chat
                          </Link>
                        )}
                        {isActive || acc.my_status === "active" ? (
                          <Link href={`/app/joint/${acc.id}`} className="btn-primary px-3 py-1.5 text-[11px]">
                            Manage <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <Panel title="How joint accounts work" subtitle="Four simple steps from invitation to equal payout." icon={HandCoins}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Users, title: "1. Invite members", body: "Create a joint account and invite at least one other member. Once two members accept, it becomes active and each member earns a bonus." },
            { icon: Wallet, title: "2. Contribute funds", body: "Each member transfers money from their own available balance into the shared joint wallet." },
            { icon: HandCoins, title: "3. Start a joint plan", body: "Use the pooled joint wallet to activate any plan. Daily earnings and bonuses accumulate back into the joint wallet." },
            { icon: MessageCircle, title: "4. Chat, split & withdraw", body: "Members chat live in the private joint chat. When plans complete, withdraw to split the joint balance equally into every member's balance." },
          ].map((s) => (
            <div key={s.title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-brand-bright">
                <s.icon className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold text-white">{s.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{s.body}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
