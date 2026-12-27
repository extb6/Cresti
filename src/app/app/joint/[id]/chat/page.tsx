import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, MessageCircle, ShieldCheck, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getJointMembers, getJointMessages, isActiveJointMember } from "@/lib/joint";
import { PageHeader } from "@/components/ui/DashboardUI";
import { JointChat } from "@/components/app/JointChat";

export const metadata = { title: "Joint Chat" };
export const dynamic = "force-dynamic";

export default async function JointChatPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const jointId = Number(id);
  if (!Number.isFinite(jointId)) notFound();

  // Chat exists only for active members of an active joint account.
  // Once disconnected (by members or admin) this page disappears for everyone.
  const active = await isActiveJointMember(jointId, user.id);
  if (!active) redirect("/app/joint");

  const accRes = await sql<{ name: string; status: string }>(
    "SELECT name, status FROM joint_accounts WHERE id = $1",
    [jointId],
  );
  const acc = accRes.rows[0];
  if (!acc || acc.status !== "active") redirect("/app/joint");

  const [messages, members] = await Promise.all([getJointMessages(jointId, 0, 100), getJointMembers(jointId)]);
  const activeMembers = members.filter((m) => m.status === "active");

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${acc.name} — Member chat`}
        description="Private live chat for active members of this joint account. Visible only to its members and removed when the joint account is disconnected."
        actions={
          <Link href={`/app/joint/${jointId}`} className="btn-ghost px-4 py-2 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to joint account
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-lime/25 bg-neon-lime/10 px-3 py-1 text-[11px] font-medium text-neon-lime">
          <ShieldCheck className="h-3.5 w-3.5" /> Members only
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-slate-300">
          <Users className="h-3.5 w-3.5 text-slate-400" /> {activeMembers.length} active member{activeMembers.length === 1 ? "" : "s"}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-slate-300">
          <MessageCircle className="h-3.5 w-3.5 text-slate-400" /> Live · updates automatically
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {activeMembers.map((m) => (
          <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[11px] text-slate-400">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand/25 text-[9px] font-bold text-white">
              {m.name.slice(0, 1).toUpperCase()}
            </span>
            {m.name}
          </span>
        ))}
      </div>

      <JointChat jointId={jointId} meId={user.id} initialMessages={messages} />
    </div>
  );
}
