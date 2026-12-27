"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth";
import { sql, withTransaction } from "@/lib/db";
import { getSettings, numSetting } from "@/lib/settings";
import { notifyUser } from "@/lib/notify";
import { money } from "@/lib/format";
import { getRewardAmounts, grantBonusOnce } from "@/lib/bonuses";
import { splitJointBalance } from "@/lib/joint";

export type ActionState = { error?: string; success?: string };

function cleanHandle(v: string): string {
  return v.trim().replace(/^@/, "").toLowerCase();
}

async function grantJointBonuses(jointId: number, memberIds: number[]) {
  if (memberIds.length < 2) return;
  const rewards = await getRewardAmounts();
  for (const uid of memberIds) {
    await grantBonusOnce({
      userId: uid,
      reference: `JOINT-${jointId}-${uid}`,
      category: "bonus",
      featureSlug: "joint",
      title: "Joint account bonus",
      description: "Your joint account is now active with two or more members.",
      amount: rewards.joint,
      link: "/app/joint",
    }).catch(() => {});
  }
}

export async function createJointAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const settings = await getSettings();
  if (settings.joint_enabled === "false") return { error: "Joint accounts are temporarily paused." };
  const name = String(formData.get("name") || "").trim().slice(0, 60);
  const rawInvites = String(formData.get("invites") || "");
  const handles = Array.from(
    new Set(
      rawInvites
        .split(/[\s,;\n]+/)
        .map(cleanHandle)
        .filter(Boolean),
    ),
  ).slice(0, 5);
  if (name.length < 2) return { error: "Give your joint account a name." };
  if (handles.length === 0) return { error: "Add at least one username or email to invite." };

  const invited: { id: number; name: string }[] = [];
  for (const h of handles) {
    const res = await sql<{ id: number; name: string }>(
      "SELECT id, name FROM users WHERE (lower(username) = $1 OR lower(email) = $1) AND role = 'user' AND status <> 'suspended'",
      [h],
    );
    const target = res.rows[0];
    if (!target) return { error: `No active member found for "${h}".` };
    if (target.id === user.id) return { error: "You cannot invite yourself." };
    invited.push(target);
  }

  let jointId = 0;
  try {
    jointId = await withTransaction(async (client) => {
      const acc = await client.query<{ id: number }>(
        "INSERT INTO joint_accounts (name, status, created_by) VALUES ($1,'active',$2) RETURNING id",
        [name, user.id],
      );
      const id = acc.rows[0].id;
      await client.query(
        "INSERT INTO joint_members (joint_id, user_id, role, status, invited_by, joined_at) VALUES ($1,$2,'owner','active',$2,NOW())",
        [id, user.id],
      );
      for (const inv of invited) {
        await client.query(
          `INSERT INTO joint_members (joint_id, user_id, role, status, invited_by)
           VALUES ($1,$2,'member','invited',$3)
           ON CONFLICT (joint_id, user_id) DO NOTHING`,
          [id, inv.id, user.id],
        );
      }
      return id;
    });
  } catch {
    return { error: "Could not create the joint account. Try again." };
  }

  for (const inv of invited) {
    await notifyUser(inv.id, {
      kind: "account",
      title: "Joint account invitation",
      body: `${user.name} (@${user.username}) invited you to join the joint account "${name}". Accept to contribute, plan and chat together.`,
      link: "/app/joint",
      email: {
        event: "joint_invite",
        headline: `You've been invited to a joint account.`,
        details: [
          { label: "Joint account", value: name },
          { label: "Invited by", value: `@${user.username}` },
        ],
        ctaHref: "/app/joint",
      },
    }).catch(() => {});
  }
  revalidatePath("/app/joint");
  return { success: `Joint account "${name}" created. Invitations sent to ${invited.length} member${invited.length === 1 ? "" : "s"}.` };
}

export async function respondJointInviteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const jointId = Number(formData.get("joint_id"));
  const decision = String(formData.get("decision") || "");
  if (!Number.isFinite(jointId) || !["accept", "decline"].includes(decision)) return { error: "Invalid request." };
  const res = await sql<{ id: number; status: string; name: string }>(
    `SELECT m.id, m.status, j.name FROM joint_members m JOIN joint_accounts j ON j.id = m.joint_id
     WHERE m.joint_id = $1 AND m.user_id = $2 AND m.status = 'invited' AND j.status = 'active'`,
    [jointId, user.id],
  );
  const member = res.rows[0];
  if (!member) return { error: "Invitation not found or already answered." };
  if (decision === "decline") {
    await sql("UPDATE joint_members SET status = 'declined' WHERE id = $1", [member.id]);
    revalidatePath("/app/joint");
    return { success: "Invitation declined." };
  }
  await sql("UPDATE joint_members SET status = 'active', joined_at = NOW() WHERE id = $1", [member.id]);
  const active = await sql<{ user_id: number }>(
    "SELECT user_id FROM joint_members WHERE joint_id = $1 AND status = 'active'",
    [jointId],
  );
  const ids = active.rows.map((r) => r.user_id);
  if (ids.length >= 2) {
    await grantJointBonuses(jointId, ids);
    for (const uid of ids) {
      await notifyUser(uid, {
        kind: "account",
        title: `Joint account "${member.name}" is active`,
        body: `${ids.length} members are now connected. Contribute funds, start a shared plan and chat together.`,
        link: `/app/joint/${jointId}`,
      }).catch(() => {});
    }
  }
  revalidatePath("/app/joint");
  revalidatePath(`/app/joint/${jointId}`);
  return { success: `You joined "${member.name}".` };
}

export async function contributeJointAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const jointId = Number(formData.get("joint_id"));
  const amount = Number(formData.get("amount"));
  if (!Number.isFinite(jointId)) return { error: "Joint account not found." };
  if (!Number.isFinite(amount) || amount < 1) return { error: "Enter a contribution of at least $1." };
  const membership = await sql<{ status: string; joint_status: string; name: string }>(
    `SELECT m.status, j.status AS joint_status, j.name
     FROM joint_members m JOIN joint_accounts j ON j.id = m.joint_id
     WHERE m.joint_id = $1 AND m.user_id = $2`,
    [jointId, user.id],
  );
  const row = membership.rows[0];
  if (!row || row.status !== "active") return { error: "You are not an active member of this joint account." };
  if (row.joint_status !== "active") return { error: "This joint account has been disconnected." };
  try {
    await withTransaction(async (client) => {
      const u = await client.query<{ balance: string }>("SELECT balance FROM users WHERE id = $1 FOR UPDATE", [user.id]);
      if (Number(u.rows[0].balance) < amount) throw new Error("Insufficient wallet balance. Deposit funds first.");
      await client.query("UPDATE users SET balance = balance - $1 WHERE id = $2", [amount.toFixed(2), user.id]);
      await client.query("UPDATE joint_accounts SET balance = balance + $1, updated_at = NOW() WHERE id = $2", [
        amount.toFixed(2),
        jointId,
      ]);
      await client.query("INSERT INTO joint_contributions (joint_id, user_id, amount) VALUES ($1,$2,$3)", [
        jointId,
        user.id,
        amount.toFixed(2),
      ]);
      await client.query(
        "INSERT INTO joint_transactions (joint_id, user_id, type, amount, description) VALUES ($1,$2,'credit',$3,$4)",
        [jointId, user.id, amount.toFixed(2), `Contribution from @${user.username}`],
      );
      await client.query(
        "INSERT INTO transactions (user_id, type, amount, description) VALUES ($1,'debit',$2,$3)",
        [user.id, amount.toFixed(2), `Joint contribution — ${row.name}`],
      );
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Contribution failed." };
  }
  revalidatePath(`/app/joint/${jointId}`);
  revalidatePath("/app/joint");
  revalidatePath("/app");
  return { success: `${money(amount)} transferred to the joint wallet.` };
}

export async function startJointPlanAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const jointId = Number(formData.get("joint_id"));
  const planId = Number(formData.get("plan_id"));
  const amount = Number(formData.get("amount"));
  if (!Number.isFinite(jointId) || !Number.isFinite(planId)) return { error: "Choose a valid plan." };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter a valid amount." };
  const membership = await sql<{ status: string; joint_status: string; name: string }>(
    `SELECT m.status, j.status AS joint_status, j.name
     FROM joint_members m JOIN joint_accounts j ON j.id = m.joint_id
     WHERE m.joint_id = $1 AND m.user_id = $2`,
    [jointId, user.id],
  );
  const member = membership.rows[0];
  if (!member || member.status !== "active") return { error: "You are not an active member of this joint account." };
  if (member.joint_status !== "active") return { error: "This joint account has been disconnected." };
  const activeMembers = await sql<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM joint_members WHERE joint_id = $1 AND status = 'active'",
    [jointId],
  );
  if (Number(activeMembers.rows[0].count) < 2) return { error: "At least two active members are required to start a joint plan." };
  let planName = "";
  try {
    await withTransaction(async (client) => {
      const pRes = await client.query<{
        id: number; name: string; amount_type: string; min_amount: string; max_amount: string;
        fixed_amount: string; duration: number; status: boolean; kyc_required: boolean;
      }>(
        "SELECT id, name, amount_type, min_amount::text, max_amount::text, fixed_amount::text, duration, status, kyc_required FROM plans WHERE id = $1 FOR SHARE",
        [planId],
      );
      const p = pRes.rows[0];
      if (!p || !p.status) throw new Error("This plan is not available right now.");
      if (p.kyc_required && user.kyc_status !== "verified") throw new Error("This plan requires KYC verification.");
      if (p.amount_type === "fixed") {
        if (Math.abs(amount - Number(p.fixed_amount)) > 0.001) throw new Error(`This fixed plan requires ${money(Number(p.fixed_amount))}.`);
      } else if (amount < Number(p.min_amount) || amount > Number(p.max_amount)) {
        throw new Error(`Amount must be between ${money(Number(p.min_amount))} and ${money(Number(p.max_amount))}.`);
      }
      const acc = await client.query<{ balance: string }>("SELECT balance FROM joint_accounts WHERE id = $1 FOR UPDATE", [jointId]);
      if (Number(acc.rows[0].balance) < amount) throw new Error("Joint wallet balance is too low. Contribute funds first.");
      await client.query("UPDATE joint_accounts SET balance = balance - $1, updated_at = NOW() WHERE id = $2", [
        amount.toFixed(2),
        jointId,
      ]);
      const expires = new Date(Date.now() + p.duration * 86_400_000);
      await client.query(
        `INSERT INTO joint_plans (joint_id, plan_id, capital, expires_at, status, last_accrued_at)
         VALUES ($1,$2,$3,$4,'active',NOW())`,
        [jointId, p.id, amount.toFixed(2), expires.toISOString()],
      );
      await client.query(
        "INSERT INTO joint_transactions (joint_id, user_id, type, amount, description) VALUES ($1,$2,'debit',$3,$4)",
        [jointId, user.id, amount.toFixed(2), `Joint plan activated — ${p.name}`],
      );
      planName = p.name;
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not start joint plan." };
  }
  const members = await sql<{ user_id: number }>("SELECT user_id FROM joint_members WHERE joint_id = $1 AND status = 'active'", [jointId]);
  for (const m of members.rows) {
    await notifyUser(m.user_id, {
      kind: "plan",
      title: `Joint plan started — ${planName}`,
      body: `${money(amount)} from the joint wallet is now earning in ${planName}. Earnings accumulate in the joint wallet.`,
      link: `/app/joint/${jointId}`,
    }).catch(() => {});
  }
  revalidatePath(`/app/joint/${jointId}`);
  revalidatePath("/app/joint");
  return { success: `Joint plan "${planName}" started with ${money(amount)}.` };
}

export async function withdrawJointAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const jointId = Number(formData.get("joint_id"));
  if (!Number.isFinite(jointId)) return { error: "Joint account not found." };
  const membership = await sql<{ status: string; joint_status: string }>(
    `SELECT m.status, j.status AS joint_status FROM joint_members m JOIN joint_accounts j ON j.id = m.joint_id
     WHERE m.joint_id = $1 AND m.user_id = $2`,
    [jointId, user.id],
  );
  const row = membership.rows[0];
  if (!row || row.status !== "active") return { error: "You are not an active member of this joint account." };
  if (row.joint_status !== "active") return { error: "This joint account has been disconnected." };
  const activePlans = await sql<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM joint_plans WHERE joint_id = $1 AND status = 'active'",
    [jointId],
  );
  if (Number(activePlans.rows[0].count) > 0) {
    return { error: "Wait until all joint plans complete before withdrawing. Earnings accumulate in the joint wallet." };
  }
  try {
    const res = await splitJointBalance(jointId, { actorId: user.id, reason: "Equal withdrawal to member balances" });
    if (res.total <= 0) return { error: "The joint wallet is empty." };
    revalidatePath(`/app/joint/${jointId}`);
    revalidatePath("/app/joint");
    revalidatePath("/app");
    return { success: `${money(res.total)} split equally — ${money(res.perMember)} credited to each of ${res.members} member${res.members === 1 ? "" : "s"}.` };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Withdrawal failed." };
  }
}

export async function disconnectJointAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const jointId = Number(formData.get("joint_id"));
  if (!Number.isFinite(jointId)) return { error: "Joint account not found." };
  const res = await sql<{ name: string; status: string }>(
    `SELECT j.name, j.status FROM joint_accounts j
     JOIN joint_members m ON m.joint_id = j.id AND m.user_id = $2 AND m.status = 'active'
     WHERE j.id = $1`,
    [jointId, user.id],
  );
  const acc = res.rows[0];
  if (!acc) return { error: "Only active members can disconnect this joint account." };
  if (acc.status !== "active") return { error: "This joint account is already disconnected." };
  const activePlans = await sql<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM joint_plans WHERE joint_id = $1 AND status = 'active'",
    [jointId],
  );
  if (Number(activePlans.rows[0].count) > 0) {
    return { error: "Active joint plans are still running. Wait for them to complete before disconnecting." };
  }
  await splitJointBalance(jointId, { actorId: user.id, reason: "Joint account disconnected — balance split equally" }).catch(() => {});
  await sql(
    "UPDATE joint_accounts SET status = 'disconnected', disconnected_by = $2, disconnected_at = NOW(), updated_at = NOW() WHERE id = $1",
    [jointId, user.id],
  );
  const members = await sql<{ user_id: number }>("SELECT user_id FROM joint_members WHERE joint_id = $1 AND status IN ('active','invited')", [jointId]);
  for (const m of members.rows) {
    await notifyUser(m.user_id, {
      kind: "account",
      title: `Joint account "${acc.name}" disconnected`,
      body: `The joint account was disconnected by @${user.username}. Its chat and shared tools are no longer available. Any remaining balance was split equally to members.`,
      link: "/app/joint",
    }).catch(() => {});
  }
  revalidatePath("/app/joint");
  revalidatePath(`/app/joint/${jointId}`);
  revalidatePath("/app");
  return { success: "Joint account disconnected." };
}

export async function adminDisconnectJointAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const jointId = Number(formData.get("joint_id"));
  if (!Number.isFinite(jointId)) return;
  const res = await sql<{ name: string; status: string }>("SELECT name, status FROM joint_accounts WHERE id = $1", [jointId]);
  const acc = res.rows[0];
  if (!acc || acc.status !== "active") return;
  await splitJointBalance(jointId, { reason: "Joint account disconnected by admin" }).catch(() => {});
  await sql("UPDATE joint_accounts SET status = 'disconnected', disconnected_at = NOW(), updated_at = NOW() WHERE id = $1", [jointId]);
  const members = await sql<{ user_id: number }>("SELECT user_id FROM joint_members WHERE joint_id = $1 AND status IN ('active','invited')", [jointId]);
  for (const m of members.rows) {
    await notifyUser(m.user_id, {
      kind: "account",
      title: `Joint account "${acc.name}" disconnected`,
      body: "An administrator disconnected this joint account. Its chat and shared tools are no longer available.",
      link: "/app/joint",
    }).catch(() => {});
  }
  revalidatePath("/admin/joint");
  revalidatePath("/app/joint");
}
