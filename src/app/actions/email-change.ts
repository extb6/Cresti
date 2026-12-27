"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  clearEmailChange,
  requestEmailChange,
  resendEmailChangeCode,
  verifyEmailChangeCode,
  type EmailChangeResult,
} from "@/lib/email-change";

export type EmailChangeActionState = EmailChangeResult;

function refreshAccountPaths(): void {
  revalidatePath("/app", "layout");
  revalidatePath("/admin", "layout");
  revalidatePath("/app/settings");
  revalidatePath("/app/profile");
  revalidatePath("/admin/settings");
}

export async function requestEmailChangeAction(newEmail: string): Promise<EmailChangeActionState> {
  const user = await requireUser();
  const res = await requestEmailChange(user, newEmail);
  if (res.success) refreshAccountPaths();
  return res;
}

export async function resendEmailChangeCodeAction(): Promise<EmailChangeActionState> {
  const user = await requireUser();
  const res = await resendEmailChangeCode(user);
  if (res.success) refreshAccountPaths();
  return res;
}

export async function verifyEmailChangeAction(code: string): Promise<EmailChangeActionState> {
  const user = await requireUser();
  const res = await verifyEmailChangeCode(user.id, code);
  if (res.success) refreshAccountPaths();
  return res;
}

export async function cancelEmailChangeAction(): Promise<EmailChangeActionState> {
  const user = await requireUser();
  await clearEmailChange(user.id);
  refreshAccountPaths();
  return { success: "Email change cancelled." };
}
