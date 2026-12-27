"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  clearTwoFactorChallenge,
  createSession,
  getTwoFactorChallenge,
  requireUser,
  verifyPassword,
} from "@/lib/auth";
import { sql } from "@/lib/db";
import { notifyUser } from "@/lib/notify";
import { accrueUser } from "@/lib/profit";
import { syncReferralLevel } from "@/lib/bonuses";
import { sendLoginAlert } from "@/lib/login-alert";
import {
  cancelTwoFactorSetup,
  confirmTwoFactorSetup,
  disableTwoFactor,
  regenerateRecoveryCodes,
  startTwoFactorSetup,
  verifySecondFactor,
  type TwoFactorSetup,
} from "@/lib/two-factor";

export type TwoFactorActionState = {
  error?: string;
  success?: string;
  recoveryCodes?: string[];
};

export type StartTwoFactorState = { error: string } | { success: string; setup: TwoFactorSetup };

function safeNext(next: string): string {
  return next.startsWith("/") && !next.startsWith("//") ? next : "/app";
}

function clean(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Step 1 of setup — create a pending TOTP secret and return the QR code. */
export async function startTwoFactorAction(): Promise<StartTwoFactorState> {
  const user = await requireUser();
  if (user.role !== "user") {
    return { error: "Two-step authentication is managed from the admin console." };
  }
  try {
    const res = await startTwoFactorSetup(user.id, user.email);
    if (!res.ok) return { error: res.error };
    return { success: "Scan the QR code with your authenticator app.", setup: res.setup };
  } catch {
    return { error: "Could not start two-step authentication. Please try again." };
  }
}

export async function cancelTwoFactorAction(): Promise<void> {
  const user = await requireUser();
  await cancelTwoFactorSetup(user.id);
  revalidatePath("/app/settings");
}

/** Step 2 of setup — confirm a code from the authenticator and enable 2FA. */
export async function confirmTwoFactorAction(
  _prev: TwoFactorActionState,
  formData: FormData,
): Promise<TwoFactorActionState> {
  const user = await requireUser();
  const code = clean(formData.get("code"));
  if (!/^\d{6}$/.test(code.replace(/\s+/g, ""))) {
    return { error: "Enter the 6-digit code shown in your authenticator app." };
  }
  const res = await confirmTwoFactorSetup(user.id, code);
  if (!res.ok) return { error: res.error };

  await notifyUser(user.id, {
    kind: "security",
    title: "Two-step authentication enabled",
    body: "Your account now asks for a 6-digit code from your authenticator app whenever you sign in.",
    link: "/app/settings?tab=two-factor",
    email: {
      event: "account_status",
      headline: "Two-step authentication is now on.",
      details: [
        { label: "Account", value: `@${user.username}` },
        { label: "Status", value: "Enabled" },
        { label: "Recovery codes", value: `${res.recoveryCodes.length} generated` },
      ],
    },
  }).catch(() => {});

  revalidatePath("/app/settings");
  revalidatePath("/app/profile");
  return {
    success: "Two-step authentication is enabled. Save your recovery codes somewhere safe.",
    recoveryCodes: res.recoveryCodes,
  };
}

/** Disable 2FA — requires the account password plus a valid code or recovery code. */
export async function disableTwoFactorAction(
  _prev: TwoFactorActionState,
  formData: FormData,
): Promise<TwoFactorActionState> {
  const user = await requireUser();
  const password = String(formData.get("password") || "");
  const code = clean(formData.get("code"));
  if (!password || !code) return { error: "Enter your password and a verification code." };

  const pwRes = await sql<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!(await verifyPassword(password, pwRes.rows[0].password_hash))) {
    return { error: "Your password is incorrect." };
  }

  const verified = await verifySecondFactor(user.id, code);
  if (!verified.ok) return { error: verified.error ?? "That verification code isn't valid." };

  await disableTwoFactor(user.id);
  await notifyUser(user.id, {
    kind: "security",
    title: "Two-step authentication disabled",
    body: "Your account no longer requires an authenticator code when signing in. If this wasn't you, change your password immediately.",
    link: "/app/settings?tab=two-factor",
    email: {
      event: "account_status",
      headline: "Two-step authentication was turned off.",
      details: [
        { label: "Account", value: `@${user.username}` },
        { label: "Status", value: "Disabled" },
      ],
    },
  }).catch(() => {});

  revalidatePath("/app/settings");
  revalidatePath("/app/profile");
  return { success: "Two-step authentication has been disabled." };
}

/** Replace all recovery codes — requires a valid authenticator or recovery code. */
export async function regenerateRecoveryCodesAction(
  _prev: TwoFactorActionState,
  formData: FormData,
): Promise<TwoFactorActionState> {
  const user = await requireUser();
  const code = clean(formData.get("code"));
  if (!code) return { error: "Enter a code from your authenticator app." };

  const verified = await verifySecondFactor(user.id, code);
  if (!verified.ok) return { error: verified.error ?? "That verification code isn't valid." };

  const res = await regenerateRecoveryCodes(user.id);
  if (!res.ok) return { error: res.error };

  await notifyUser(user.id, {
    kind: "security",
    title: "Recovery codes regenerated",
    body: "Your old recovery codes no longer work. Store the new codes somewhere safe.",
    link: "/app/settings?tab=two-factor",
    email: {
      event: "account_status",
      headline: "New two-step recovery codes were generated.",
      details: [
        { label: "Account", value: `@${user.username}` },
        { label: "Recovery codes", value: `${res.recoveryCodes.length} new codes` },
      ],
    },
  }).catch(() => {});

  revalidatePath("/app/settings");
  return { success: "New recovery codes generated. Your old codes no longer work.", recoveryCodes: res.recoveryCodes };
}

/** Step 2 of sign-in — verify the code against the short-lived challenge cookie. */
export async function verifyTwoFactorLoginAction(
  _prev: TwoFactorActionState,
  formData: FormData,
): Promise<TwoFactorActionState> {
  const challenge = await getTwoFactorChallenge();
  if (!challenge) return { error: "Your verification session expired. Please sign in again." };

  const code = clean(formData.get("code"));
  if (!code) return { error: "Enter the code from your authenticator app." };

  const verified = await verifySecondFactor(challenge.uid, code);
  if (!verified.ok) return { error: verified.error ?? "That code isn't valid." };

  const res = await sql<{ id: number; role: string; email: string; status: string; username: string }>(
    "SELECT id, role, email, status, username FROM users WHERE id = $1",
    [challenge.uid],
  );
  const user = res.rows[0];
  if (!user || user.status === "suspended") {
    await clearTwoFactorChallenge();
    return { error: "This account is unavailable. Contact support." };
  }

  await clearTwoFactorChallenge();
  await createSession({ id: user.id, role: user.role, email: user.email });
  await accrueUser(user.id).catch(() => {});
  await syncReferralLevel(user.id).catch(() => {});
  await sendLoginAlert(user.id, user.email);

  if (verified.usedRecovery) {
    await notifyUser(user.id, {
      kind: "security",
      title: "Recovery code used to sign in",
      body: "One of your two-step recovery codes was used. If this wasn't you, change your password and regenerate your codes.",
      link: "/app/settings?tab=two-factor",
    }).catch(() => {});
  }

  redirect(safeNext(challenge.next));
}

/** Abandon the pending 2FA challenge and return to the password step. */
export async function cancelTwoFactorLoginAction(): Promise<void> {
  await clearTwoFactorChallenge();
  redirect("/login");
}
