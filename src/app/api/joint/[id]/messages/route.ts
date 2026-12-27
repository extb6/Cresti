import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getJointMessages, isActiveJointMember } from "@/lib/joint";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const jointId = Number(id);
  if (!Number.isFinite(jointId)) return Response.json({ error: "Not found" }, { status: 404 });
  const active = await isActiveJointMember(jointId, user.id);
  if (!active) return Response.json({ error: "This joint account is no longer active." }, { status: 403 });
  const afterParam = Number(req.nextUrl.searchParams.get("after") || 0);
  const after = Number.isFinite(afterParam) && afterParam > 0 ? Math.floor(afterParam) : 0;
  const messages = await getJointMessages(jointId, after, 200);
  return Response.json({
    messages,
    me: { id: user.id, name: user.name, username: user.username },
  });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const jointId = Number(id);
  if (!Number.isFinite(jointId)) return Response.json({ error: "Not found" }, { status: 404 });
  const active = await isActiveJointMember(jointId, user.id);
  if (!active) return Response.json({ error: "This joint account is no longer active." }, { status: 403 });
  let payload: { body?: string } = {};
  try {
    payload = (await req.json()) as { body?: string };
  } catch {
    return Response.json({ error: "Invalid message." }, { status: 400 });
  }
  const body = String(payload.body || "").trim().slice(0, 1000);
  if (!body) return Response.json({ error: "Write a message first." }, { status: 400 });
  const res = await sql<{ id: number; created_at: string }>(
    "INSERT INTO joint_messages (joint_id, user_id, body) VALUES ($1,$2,$3) RETURNING id, created_at",
    [jointId, user.id, body],
  );
  const row = res.rows[0];
  return Response.json({
    message: {
      id: row.id,
      user_id: user.id,
      name: user.name,
      username: user.username,
      avatar: user.avatar_url || "",
      body,
      created_at: row.created_at,
    },
  });
}
