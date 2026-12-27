import crypto from "node:crypto";
import QRCode from "qrcode";
import { sql } from "./db";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PERIOD = 30;
const DIGITS = 6;
const ISSUER = "Recoverly";

export type TwoFactorSetup = {
  secret: string;
  otpauth: string;
  qr: string;
};

export type TwoFactorState = {
  enabled: boolean;
  confirmedAt: string | null;
  recoveryCodesRemaining: number;
  hasPendingSetup: boolean;
};

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, "").replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
      value &= (1 << bits) - 1;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(bytes = 20): string {
  return base32Encode(crypto.randomBytes(bytes));
}

function hotp(secret: string, counter: number): string {
  const key = base32Decode(secret);
  const msg = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter % 0x100000000;
  msg.writeUInt32BE(high >>> 0, 0);
  msg.writeUInt32BE(low >>> 0, 4);
  const digest = crypto.createHmac("sha1", key).update(msg).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0");
}

/** Current TOTP step (30 second window). */
export function currentTotpStep(at: number = Date.now()): number {
  return Math.floor(at / 1000 / PERIOD);
}

/** Generate a 6-digit code for a secret and step — also used by tests/tools. */
export function generateTotpCode(secret: string, step: number = currentTotpStep()): string {
  return hotp(secret, step);
}

/** Verify a 6-digit code against the secret, allowing ±1 step for clock drift. */
export function verifyTotp(
  secret: string,
  token: string,
  window = 1,
): { ok: boolean; step: number } {
  const normalized = token.replace(/\D/g, "");
  if (!secret || !/^\d{6}$/.test(normalized)) return { ok: false, step: 0 };
  const step = currentTotpStep();
  const expected = Buffer.from(normalized);
  for (let offset = -window; offset <= window; offset += 1) {
    const candidate = hotp(secret, step + offset);
    const actual = Buffer.from(candidate);
    if (actual.length === expected.length && crypto.timingSafeEqual(actual, expected)) {
      return { ok: true, step: step + offset };
    }
  }
  return { ok: false, step: 0 };
}

export function buildOtpAuthUri(email: string, secret: string): string {
  const label = `${ISSUER}:${email}`;
  const params = new URLSearchParams({
    secret,
    issuer: ISSUER,
    algorithm: "SHA1",
    digits: String(DIGITS),
    period: String(PERIOD),
  });
  return `otpauth://totp/${encodeURIComponent(label)}?${params.toString()}`;
}

export function generateRecoveryCodes(count = 8): string[] {
  const codes = new Set<string>();
  while (codes.size < count) {
    let raw = "";
    for (let i = 0; i < 10; i += 1) raw += RECOVERY_ALPHABET[crypto.randomInt(0, RECOVERY_ALPHABET.length)];
    codes.add(`${raw.slice(0, 5)}-${raw.slice(5)}`);
  }
  return [...codes];
}

export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashRecoveryCode(code: string): string {
  return crypto.createHash("sha256").update(normalizeRecoveryCode(code)).digest("hex");
}

function parseRecoveryCodes(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string");
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function getTwoFactorState(userId: number): Promise<TwoFactorState> {
  const res = await sql<{
    two_factor_enabled: boolean;
    two_factor_confirmed_at: string | Date | null;
    recovery_count: string;
    has_pending: boolean;
  }>(
    `SELECT two_factor_enabled, two_factor_confirmed_at,
            COALESCE(jsonb_array_length(two_factor_recovery_codes), 0)::text AS recovery_count,
            (two_factor_pending_secret <> '') AS has_pending
     FROM users WHERE id = $1`,
    [userId],
  );
  const row = res.rows[0];
  const confirmed = row?.two_factor_confirmed_at ? new Date(row.two_factor_confirmed_at) : null;
  return {
    enabled: Boolean(row?.two_factor_enabled),
    confirmedAt: confirmed && !Number.isNaN(confirmed.getTime()) ? confirmed.toISOString() : null,
    recoveryCodesRemaining: Number(row?.recovery_count ?? 0),
    hasPendingSetup: Boolean(row?.has_pending),
  };
}

export async function startTwoFactorSetup(
  userId: number,
  email: string,
): Promise<{ ok: true; setup: TwoFactorSetup } | { ok: false; error: string }> {
  const state = await getTwoFactorState(userId);
  if (state.enabled) return { ok: false, error: "Two-step authentication is already enabled." };

  const secret = generateTotpSecret();
  const otpauth = buildOtpAuthUri(email, secret);
  const qr = await QRCode.toDataURL(otpauth, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 260,
    color: { dark: "#03110f", light: "#ffffff" },
  });
  await sql("UPDATE users SET two_factor_pending_secret = $1 WHERE id = $2", [secret, userId]);
  return { ok: true, setup: { secret, otpauth, qr } };
}

export async function cancelTwoFactorSetup(userId: number): Promise<void> {
  await sql("UPDATE users SET two_factor_pending_secret = '' WHERE id = $1 AND two_factor_enabled = FALSE", [userId]);
}

export async function confirmTwoFactorSetup(
  userId: number,
  code: string,
): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; error: string }> {
  const res = await sql<{
    two_factor_enabled: boolean;
    two_factor_pending_secret: string;
  }>("SELECT two_factor_enabled, two_factor_pending_secret FROM users WHERE id = $1", [userId]);
  const row = res.rows[0];
  if (!row) return { ok: false, error: "Account not found." };
  if (row.two_factor_enabled) return { ok: false, error: "Two-step authentication is already enabled." };
  if (!row.two_factor_pending_secret) return { ok: false, error: "Start the setup again to get a fresh QR code." };

  const verified = verifyTotp(row.two_factor_pending_secret, code);
  if (!verified.ok) {
    return { ok: false, error: "That code isn't valid. Check your authenticator app and try again." };
  }

  const recoveryCodes = generateRecoveryCodes();
  const hashes = recoveryCodes.map(hashRecoveryCode);
  await sql(
    `UPDATE users
     SET two_factor_enabled = TRUE,
         two_factor_secret = $1,
         two_factor_pending_secret = '',
         two_factor_recovery_codes = $2::jsonb,
         two_factor_confirmed_at = NOW(),
         two_factor_last_step = 0
     WHERE id = $3`,
    [row.two_factor_pending_secret, JSON.stringify(hashes), userId],
  );
  return { ok: true, recoveryCodes };
}

export async function disableTwoFactor(userId: number): Promise<void> {
  await sql(
    `UPDATE users
     SET two_factor_enabled = FALSE,
         two_factor_secret = '',
         two_factor_pending_secret = '',
         two_factor_recovery_codes = '[]'::jsonb,
         two_factor_confirmed_at = NULL,
         two_factor_last_step = 0
     WHERE id = $1`,
    [userId],
  );
}

export async function regenerateRecoveryCodes(userId: number): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; error: string }> {
  const state = await getTwoFactorState(userId);
  if (!state.enabled) return { ok: false, error: "Enable two-step authentication first." };
  const recoveryCodes = generateRecoveryCodes();
  const hashes = recoveryCodes.map(hashRecoveryCode);
  await sql("UPDATE users SET two_factor_recovery_codes = $1::jsonb WHERE id = $2", [JSON.stringify(hashes), userId]);
  return { ok: true, recoveryCodes };
}

/**
 * Verify a second factor (6-digit TOTP code or a single-use recovery code).
 * TOTP codes are replay-protected via two_factor_last_step.
 */
export async function verifySecondFactor(
  userId: number,
  raw: string,
): Promise<{ ok: boolean; usedRecovery?: boolean; error?: string }> {
  const res = await sql<{
    two_factor_enabled: boolean;
    two_factor_secret: string;
    two_factor_recovery_codes: unknown;
    two_factor_last_step: string;
  }>(
    `SELECT two_factor_enabled, two_factor_secret, two_factor_recovery_codes, two_factor_last_step::text
     FROM users WHERE id = $1`,
    [userId],
  );
  const row = res.rows[0];
  if (!row?.two_factor_enabled || !row.two_factor_secret) {
    return { ok: false, error: "Two-step authentication is not enabled on this account." };
  }

  const input = String(raw || "").trim();
  if (!input) return { ok: false, error: "Enter your authentication code." };

  const digits = input.replace(/\s+/g, "");
  if (/^\d{6}$/.test(digits)) {
    const verified = verifyTotp(row.two_factor_secret, digits);
    if (!verified.ok) {
      return { ok: false, error: "That code isn't valid. Check your authenticator app and try again." };
    }
    const lastStep = Number(row.two_factor_last_step || 0);
    if (verified.step <= lastStep) {
      return { ok: false, error: "This code was already used. Wait for your authenticator to show a new code." };
    }
    const updated = await sql(
      "UPDATE users SET two_factor_last_step = $1 WHERE id = $2 AND two_factor_last_step < $1",
      [verified.step, userId],
    );
    if (!updated.rowCount) {
      return { ok: false, error: "This code was already used. Wait for your authenticator to show a new code." };
    }
    return { ok: true };
  }

  const codes = parseRecoveryCodes(row.two_factor_recovery_codes);
  if (codes.length > 0) {
    const hash = hashRecoveryCode(input);
    const index = codes.indexOf(hash);
    if (index >= 0) {
      const remaining = codes.filter((_, i) => i !== index);
      await sql("UPDATE users SET two_factor_recovery_codes = $1::jsonb WHERE id = $2", [
        JSON.stringify(remaining),
        userId,
      ]);
      return { ok: true, usedRecovery: true };
    }
  }

  return {
    ok: false,
    error: "That code isn't valid. Use the 6-digit code from your authenticator app or one of your recovery codes.",
  };
}
