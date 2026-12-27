import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { sql } from "./db";
import { sendEventEmail } from "./email";

export const EMAIL_CHANGE_TTL_MINUTES = 15;
export const EMAIL_CHANGE_RESEND_COOLDOWN_SECONDS = 60;
export const EMAIL_CHANGE_MAX_ATTEMPTS = 5;
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function normalizeEmail(raw: string): string {
  return String(raw || "").trim().toLowerCase().slice(0, 254);
}

function codeHash(userId: number, code: string): string {
  const secret = process.env.JWT_SECRET || "recoverly-dev-secret-change-me";
  return createHmac("sha256", secret).update(`${userId}:${code}`).digest("hex");
}

export type EmailChangeResult = { error?: string; success?: string; pendingEmail?: string; email?: string };

/** Returns the pending (not yet verified) email address for a user, if any. */
export async function getPendingEmail(userId: number): Promise<string> {
  const res = await sql<{ pending_email: string }>("SELECT pending_email FROM users WHERE id = $1", [userId]);
  return res.rows[0]?.pending_email || "";
}

export async function clearEmailChange(userId: number): Promise<void> {
  await sql(
    `UPDATE users
        SET pending_email = '',
            email_change_code_hash = '',
            email_change_expires_at = NULL,
            email_change_last_sent_at = NULL,
            email_change_attempts = 0
      WHERE id = $1`,
    [userId],
  );
}

async function issueCode(
  user: { id: number; name: string; email: string },
  nextEmail: string,
): Promise<EmailChangeResult> {
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await sql(
    `UPDATE users
        SET pending_email = $1,
            email_change_code_hash = $2,
            email_change_expires_at = NOW() + ($3 || ' minutes')::interval,
            email_change_last_sent_at = NOW(),
            email_change_attempts = 0
      WHERE id = $4`,
    [nextEmail, codeHash(user.id, code), String(EMAIL_CHANGE_TTL_MINUTES), user.id],
  );

  const status = await sendEventEmail({
    to: nextEmail,
    userId: user.id,
    name: user.name,
    event: "email_change_code",
    subject: `${code} is your Recoverly verification code`,
    headline: "Confirm your new email address.",
    intro:
      "Enter this verification code to confirm your new email address. Your email will not change until the code is verified.",
    details: [
      { label: "Verification code", value: code },
      { label: "New email", value: nextEmail },
      { label: "Expires", value: `${EMAIL_CHANGE_TTL_MINUTES} minutes` },
    ],
    ctaLabel: "Open account settings",
    ctaHref: "/app/settings?tab=profile",
    force: true,
  });

  if (status !== "sent") {
    // Never leave a pending change behind when the code could not be delivered.
    await clearEmailChange(user.id);
    return { error: "We couldn't send the verification code to that address. Please try again later." };
  }

  return {
    success: `We sent a 6-digit verification code to ${nextEmail}.`,
    pendingEmail: nextEmail,
  };
}

export async function requestEmailChange(
  user: { id: number; name: string; email: string },
  rawEmail: string,
): Promise<EmailChangeResult> {
  const next = normalizeEmail(rawEmail);
  if (!next) return { error: "Enter your new email address." };
  if (!EMAIL_RE.test(next)) return { error: "Enter a valid email address." };
  if (next === String(user.email || "").trim().toLowerCase()) {
    return { error: "That is already your current email address." };
  }

  const clash = await sql("SELECT id FROM users WHERE lower(email) = $1 AND id <> $2", [next, user.id]);
  if (clash.rowCount && clash.rowCount > 0) return { error: "That email address is already in use." };

  const row = await sql<{ email_change_last_sent_at: Date | null }>(
    "SELECT email_change_last_sent_at FROM users WHERE id = $1",
    [user.id],
  );
  const lastSent = row.rows[0]?.email_change_last_sent_at;
  if (lastSent) {
    const elapsed = Date.now() - new Date(lastSent).getTime();
    const waitMs = EMAIL_CHANGE_RESEND_COOLDOWN_SECONDS * 1000 - elapsed;
    if (waitMs > 0) {
      const seconds = Math.ceil(waitMs / 1000);
      return { error: `Please wait ${seconds} second${seconds === 1 ? "" : "s"} before requesting another code.` };
    }
  }

  return issueCode(user, next);
}

export async function resendEmailChangeCode(user: {
  id: number;
  name: string;
  email: string;
}): Promise<EmailChangeResult> {
  const pending = await getPendingEmail(user.id);
  if (!pending) return { error: "No email change is pending. Enter a new email address first." };
  return requestEmailChange(user, pending);
}

export async function verifyEmailChangeCode(userId: number, rawCode: string): Promise<EmailChangeResult> {
  const code = String(rawCode || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code sent to your new email." };

  const res = await sql<{
    name: string;
    email: string;
    pending_email: string;
    email_change_code_hash: string;
    email_change_attempts: number;
    expired: boolean;
  }>(
    `SELECT name, email, pending_email, email_change_code_hash, email_change_attempts,
            (email_change_expires_at IS NOT NULL AND email_change_expires_at < NOW()) AS expired
       FROM users WHERE id = $1`,
    [userId],
  );
  const row = res.rows[0];
  if (!row || !row.pending_email || !row.email_change_code_hash) {
    return { error: "No email change is pending. Start again to request a code." };
  }
  if (row.expired) {
    await clearEmailChange(userId);
    return { error: "That code has expired. Request a new code." };
  }

  const attempts = Number(row.email_change_attempts || 0);
  if (attempts >= EMAIL_CHANGE_MAX_ATTEMPTS) {
    await clearEmailChange(userId);
    return { error: "Too many incorrect attempts. Request a new code." };
  }

  const expected = Buffer.from(row.email_change_code_hash, "hex");
  const actual = Buffer.from(codeHash(userId, code), "hex");
  const matches = expected.length === actual.length && timingSafeEqual(expected, actual);

  if (!matches) {
    const next = attempts + 1;
    if (next >= EMAIL_CHANGE_MAX_ATTEMPTS) {
      await clearEmailChange(userId);
      return { error: "Too many incorrect attempts. Request a new code." };
    }
    await sql("UPDATE users SET email_change_attempts = $1 WHERE id = $2", [next, userId]);
    const left = EMAIL_CHANGE_MAX_ATTEMPTS - next;
    return { error: `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} remaining.` };
  }

  const newEmail = normalizeEmail(row.pending_email);
  const clash = await sql("SELECT id FROM users WHERE lower(email) = $1 AND id <> $2", [newEmail, userId]);
  if (clash.rowCount && clash.rowCount > 0) {
    await clearEmailChange(userId);
    return { error: "That email address is no longer available. Please choose another." };
  }

  const oldEmail = row.email;
  try {
    await sql(
      `UPDATE users
          SET email = $1,
              email_verified = TRUE,
              email_verify_token = '',
              pending_email = '',
              email_change_code_hash = '',
              email_change_expires_at = NULL,
              email_change_last_sent_at = NULL,
              email_change_attempts = 0
        WHERE id = $2`,
      [newEmail, userId],
    );
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      await clearEmailChange(userId);
      return { error: "That email address is no longer available. Please choose another." };
    }
    throw err;
  }

  await sendEventEmail({
    to: newEmail,
    userId,
    name: row.name,
    event: "email_changed",
    headline: "Your email address was updated.",
    intro:
      "This address is now the email on your Recoverly account. Use it to sign in and receive security alerts.",
    details: [{ label: "New email", value: newEmail }],
  }).catch(() => {});

  if (oldEmail && oldEmail.toLowerCase() !== newEmail) {
    await sendEventEmail({
      to: oldEmail,
      userId,
      name: row.name,
      event: "email_changed",
      headline: "Your account email was changed.",
      intro:
        "The email address on your Recoverly account was changed. If you didn't make this change, contact support immediately.",
      details: [
        { label: "Previous email", value: oldEmail },
        { label: "New email", value: newEmail },
      ],
    }).catch(() => {});
  }

  return { success: `Email updated to ${newEmail}.`, email: newEmail };
}
