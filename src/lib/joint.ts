import { sql, withTransaction } from "./db";
import { notifyUser } from "./notify";
import { money } from "./format";

const DAY_MS = 86_400_000;

export type JointAccount = {
  id: number;
  name: string;
  status: string;
  balance: number;
  created_by: number;
  created_at: string;
  disconnected_at: string | null;
  members: number;
  my_status: string;
  my_role: string;
};

export type JointMember = {
  id: number;
  user_id: number;
  name: string;
  username: string;
  email: string;
  role: string;
  status: string;
  joined_at: string | null;
  contributed: number;
};

export type JointPlanRow = {
  id: number;
  plan_id: number;
  plan_name: string;
  feature_slug: string;
  capital: number;
  profit: number;
  expires_at: string;
  status: string;
  created_at: string;
};

export async function getJointAccountsForUser(userId: number): Promise<JointAccount[]> {
  const res = await sql<JointAccount>(
    `SELECT j.id, j.name, j.status, j.balance::float8 AS balance, j.created_by, j.created_at, j.disconnected_at,
            (SELECT COUNT(*)::int FROM joint_members m2 WHERE m2.joint_id = j.id AND m2.status = 'active') AS members,
            m.status AS my_status, m.role AS my_role
     FROM joint_accounts j
     JOIN joint_members m ON m.joint_id = j.id AND m.user_id = $1
     ORDER BY (j.status = 'active') DESC, j.created_at DESC`,
    [userId],
  );
  return res.rows;
}

export async function getJointPendingInvites(userId: number): Promise<JointAccount[]> {
  const res = await sql<JointAccount>(
    `SELECT j.id, j.name, j.status, j.balance::float8 AS balance, j.created_by, j.created_at, j.disconnected_at,
            (SELECT COUNT(*)::int FROM joint_members m2 WHERE m2.joint_id = j.id AND m2.status = 'active') AS members,
            m.status AS my_status, m.role AS my_role
     FROM joint_accounts j
     JOIN joint_members m ON m.joint_id = j.id AND m.user_id = $1
     WHERE m.status = 'invited' AND j.status = 'active'
     ORDER BY j.created_at DESC`,
    [userId],
  );
  return res.rows;
}

export async function getJointMembers(jointId: number): Promise<JointMember[]> {
  const res = await sql<JointMember>(
    `SELECT m.id, m.user_id, u.name, u.username, u.email, m.role, m.status, m.joined_at,
            COALESCE((SELECT SUM(c.amount)::float8 FROM joint_contributions c WHERE c.joint_id = m.joint_id AND c.user_id = m.user_id), 0) AS contributed
     FROM joint_members m JOIN users u ON u.id = m.user_id
     WHERE m.joint_id = $1 ORDER BY (m.role = 'owner') DESC, m.id ASC`,
    [jointId],
  );
  return res.rows;
}

export async function getJointPlans(jointId: number): Promise<JointPlanRow[]> {
  const res = await sql<JointPlanRow>(
    `SELECT jp.id, jp.plan_id, p.name AS plan_name, p.feature_slug, jp.capital::float8 AS capital,
            jp.profit::float8 AS profit, jp.expires_at, jp.status, jp.created_at
     FROM joint_plans jp JOIN plans p ON p.id = jp.plan_id
     WHERE jp.joint_id = $1 ORDER BY jp.created_at DESC`,
    [jointId],
  );
  return res.rows;
}

export async function getJointTransactions(jointId: number, limit = 40) {
  const res = await sql<{ id: number; type: string; amount: number; description: string; user_name: string | null; created_at: string }>(
    `SELECT t.id, t.type, t.amount::float8 AS amount, t.description, u.name AS user_name, t.created_at
     FROM joint_transactions t LEFT JOIN users u ON u.id = t.user_id
     WHERE t.joint_id = $1 ORDER BY t.created_at DESC LIMIT $2`,
    [jointId, limit],
  );
  return res.rows;
}

export type JointMessage = {
  id: number;
  user_id: number;
  name: string;
  username: string;
  avatar: string;
  body: string;
  created_at: string;
};

export async function getJointMessages(jointId: number, afterId = 0, limit = 100): Promise<JointMessage[]> {
  const res = await sql<JointMessage>(
    `SELECT msg.id, msg.user_id, u.name, u.username, COALESCE(u.avatar_url, '') AS avatar, msg.body, msg.created_at
     FROM joint_messages msg JOIN users u ON u.id = msg.user_id
     WHERE msg.joint_id = $1 AND msg.id > $2
     ORDER BY msg.id ASC LIMIT $3`,
    [jointId, afterId, limit],
  );
  return res.rows;
}

export async function isActiveJointMember(jointId: number, userId: number): Promise<boolean> {
  const res = await sql<{ status: string; joint_status: string }>(
    `SELECT m.status, j.status AS joint_status
     FROM joint_members m JOIN joint_accounts j ON j.id = m.joint_id
     WHERE m.joint_id = $1 AND m.user_id = $2`,
    [jointId, userId],
  );
  const row = res.rows[0];
  return Boolean(row && row.status === "active" && row.joint_status === "active");
}

/** Accrue daily returns on a joint account's active shared plans into the joint wallet. */
export async function accrueJointPlansForUser(userId: number): Promise<void> {
  const res = await sql<{ joint_id: number }>(
    `SELECT DISTINCT jp.joint_id
     FROM joint_plans jp
     JOIN joint_members m ON m.joint_id = jp.joint_id AND m.user_id = $1 AND m.status = 'active'
     JOIN joint_accounts j ON j.id = jp.joint_id AND j.status = 'active'
     WHERE jp.status = 'active'`,
    [userId],
  );
  for (const row of res.rows) {
    await accrueJointAccount(row.joint_id);
  }
}

export async function accrueJointAccount(jointId: number): Promise<void> {
  const plans = await sql<{
    id: number; joint_id: number; capital: number; profit: number; expires_at: string; last_accrued_at: string;
    status: string; plan_name: string; daily_min: number; daily_max: number;
  }>(
    `SELECT jp.id, jp.joint_id, jp.capital::float8 AS capital, jp.profit::float8 AS profit, jp.expires_at,
            jp.last_accrued_at, jp.status, p.name AS plan_name,
            p.daily_min::float8 AS daily_min, p.daily_max::float8 AS daily_max
     FROM joint_plans jp JOIN plans p ON p.id = jp.plan_id
     WHERE jp.joint_id = $1 AND jp.status = 'active'`,
    [jointId],
  );
  const now = Date.now();
  for (const row of plans.rows) {
    const expires = new Date(row.expires_at).getTime();
    const last = new Date(row.last_accrued_at).getTime();
    if (Math.floor((Math.min(now, expires) - last) / DAY_MS) <= 0) continue;
    await withTransaction(async (client) => {
      const locked = await client.query<{
        id: number; capital: string; profit: string; expires_at: string; last_accrued_at: string; status: string;
        daily_min: number; daily_max: number; plan_name: string; joint_status: string;
      }>(
        `SELECT jp.id, jp.capital::text, jp.profit::text, jp.expires_at, jp.last_accrued_at, jp.status,
                p.daily_min::float8 AS daily_min, p.daily_max::float8 AS daily_max, p.name AS plan_name,
                j.status AS joint_status
         FROM joint_plans jp JOIN plans p ON p.id = jp.plan_id JOIN joint_accounts j ON j.id = jp.joint_id
         WHERE jp.id = $1 FOR UPDATE OF jp`,
        [row.id],
      );
      const plan = locked.rows[0];
      if (!plan || plan.status !== "active" || plan.joint_status !== "active") return;
      const actLast = new Date(plan.last_accrued_at).getTime();
      const actExpires = new Date(plan.expires_at).getTime();
      const days = Math.min(60, Math.floor((Math.min(now, actExpires) - actLast) / DAY_MS));
      if (days <= 0) return;
      let totalProfit = 0;
      for (let d = 0; d < days; d += 1) {
        const pct = plan.daily_min + Math.random() * (plan.daily_max - plan.daily_min);
        totalProfit += Math.round(Number(plan.capital) * (pct / 100) * 100) / 100;
      }
      const completed = now >= actExpires;
      const credit = totalProfit + (completed ? Number(plan.capital) : 0);
      await client.query(
        `UPDATE joint_plans SET profit = $1, last_accrued_at = $2, status = $3 WHERE id = $4`,
        [
          (Number(plan.profit) + totalProfit).toFixed(2),
          new Date(actLast + days * DAY_MS).toISOString(),
          completed ? "completed" : "active",
          plan.id,
        ],
      );
      await client.query("UPDATE joint_accounts SET balance = balance + $1, updated_at = NOW() WHERE id = $2", [
        credit.toFixed(2),
        jointId,
      ]);
      await client.query(
        `INSERT INTO joint_transactions (joint_id, type, amount, description)
         VALUES ($1,'credit',$2,$3)`,
        [jointId, totalProfit.toFixed(2), `Joint plan earnings — ${plan.plan_name}`],
      );
      if (completed) {
        await client.query(
          `INSERT INTO joint_transactions (joint_id, type, amount, description)
           VALUES ($1,'credit',$2,$3)`,
          [jointId, Number(plan.capital).toFixed(2), `Joint capital returned — ${plan.plan_name}`],
        );
      }
    });
  }
}

/** Cron helper: accrue every active joint plan. */
export async function accrueAllJoint(): Promise<void> {
  const res = await sql<{ joint_id: number }>(
    "SELECT DISTINCT joint_id FROM joint_plans WHERE status = 'active'",
  );
  for (const row of res.rows) {
    await accrueJointAccount(row.joint_id).catch(() => {});
  }
}

/** Split a joint wallet balance equally among active members and credit their main balances. */
export async function splitJointBalance(
  jointId: number,
  opts: { actorId?: number; reason?: string } = {},
): Promise<{ total: number; perMember: number; members: number }> {
  const result = await withTransaction(async (client) => {
    const accRes = await client.query<{ balance: string; status: string; name: string }>(
      "SELECT balance::text, status, name FROM joint_accounts WHERE id = $1 FOR UPDATE",
      [jointId],
    );
    const acc = accRes.rows[0];
    if (!acc) throw new Error("Joint account not found.");
    const balance = Number(acc.balance);
    const membersRes = await client.query<{ user_id: number }>(
      "SELECT user_id FROM joint_members WHERE joint_id = $1 AND status = 'active' ORDER BY id ASC",
      [jointId],
    );
    const members = membersRes.rows;
    if (members.length === 0) throw new Error("No active members in this joint account.");
    if (balance <= 0) return { total: 0, perMember: 0, members: members.length, userIds: members.map((m) => m.user_id) };
    const perMember = Math.floor((balance / members.length) * 100) / 100;
    const totalDistributed = perMember * members.length;
    for (const m of members) {
      await client.query("UPDATE users SET balance = balance + $1 WHERE id = $2", [perMember.toFixed(2), m.user_id]);
      await client.query(
        "INSERT INTO transactions (user_id, type, amount, description) VALUES ($1,'credit',$2,$3)",
        [m.user_id, perMember.toFixed(2), `Joint account share — ${acc.name}`],
      );
    }
    await client.query(
      "UPDATE joint_accounts SET balance = balance - $1, updated_at = NOW() WHERE id = $2",
      [totalDistributed.toFixed(2), jointId],
    );
    await client.query(
      "INSERT INTO joint_transactions (joint_id, user_id, type, amount, description) VALUES ($1,$2,'debit',$3,$4)",
      [jointId, opts.actorId ?? null, totalDistributed.toFixed(2), opts.reason ?? `Earnings split equally to ${members.length} members`],
    );
    return { total: totalDistributed, perMember, members: members.length, userIds: members.map((m) => m.user_id) };
  });
  for (const uid of result.userIds) {
    await notifyUser(uid, {
      kind: "wallet",
      title: `Joint account payout — ${money(result.perMember)}`,
      body: `Your equal share of ${money(result.total)} from the joint wallet was credited to your available balance.`,
      link: "/app/joint",
    }).catch(() => {});
  }
  return { total: result.total, perMember: result.perMember, members: result.members };
}
