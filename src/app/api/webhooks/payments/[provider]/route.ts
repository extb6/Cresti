import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { sql } from "@/lib/db";
import { finalizeDeposit } from "@/lib/deposit-settle";
import {
  GATEWAY_BY_ID,
  getGatewayRow,
  isGatewayProvider,
  verifyGatewayPayment,
  siteBaseUrl,
} from "@/lib/payment-gateways";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ provider: string }> };

/** Flip an awaiting deposit to pending and credit it. Idempotent. */
async function completeDeposit(ref: string, providerName: string, txid?: string): Promise<boolean> {
  if (!ref) return false;
  const res = await sql<{ id: number; status: string }>(
    "SELECT id, status FROM deposits WHERE ref = $1",
    [ref],
  );
  const dep = res.rows[0];
  if (!dep) return false;
  if (dep.status === "completed") return true;
  if (dep.status !== "awaiting_proof" && dep.status !== "pending") return false;
  if (txid) {
    await sql("UPDATE deposits SET gateway_txid = $1 WHERE id = $2", [txid, dep.id]).catch(() => {});
  }
  await sql("UPDATE deposits SET status = 'pending' WHERE id = $1 AND status = 'awaiting_proof'", [dep.id]);
  await finalizeDeposit(dep.id, `Automatic deposit — ${providerName}`);
  return true;
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

let paygatePemCache = "";

async function paygatePublicKey(): Promise<string> {
  if (paygatePemCache) return paygatePemCache;
  const res = await fetch("https://paygate.to/docs/paygate_callback_public.pem", {
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Could not fetch PayGate.to public key.");
  const pem = await res.text();
  if (!pem.includes("BEGIN PUBLIC KEY")) throw new Error("Invalid PayGate.to public key.");
  paygatePemCache = pem;
  return pem;
}

export async function GET(req: NextRequest, { params }: Params) {
  const { provider } = await params;
  if (!isGatewayProvider(provider)) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  }
  if (provider === "paygate") return handlePaygate(req);
  if (provider === "bcon") return handleBcon(req);
  if (provider === "paymento") return handlePaymento(req);
  return NextResponse.json({ ok: true, message: "NowPayments IPN expects POST." });
}

export async function POST(req: NextRequest, { params }: Params) {
  const { provider } = await params;
  if (!isGatewayProvider(provider)) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  }
  if (provider === "nowpayments") return handleNowPayments(req);
  if (provider === "paymento") return handlePaymento(req);
  if (provider === "bcon") return handleBcon(req);
  return handlePaygate(req);
}

async function handlePaygate(req: NextRequest): Promise<NextResponse> {
  try {
    const rawQuery = req.nextUrl.search.replace(/^\?/, "");
    const query = req.nextUrl.searchParams;
    const ref = query.get("ref") || "";
    if (!ref) return new NextResponse("missing ref", { status: 400 });

    // PayGate.to signs "<registered callback URL>?<raw query>" with RSA-SHA256.
    const signature = req.headers.get("x-paygate-signature") || "";
    const keyId = req.headers.get("x-paygate-key-id") || "v1";
    if (signature) {
      try {
        const pem = await paygatePublicKey();
        const signed = `${siteBaseUrl()}/api/webhooks/payments/paygate?${rawQuery}`;
        const ok = crypto.verify(
          "sha256",
          Buffer.from(signed, "utf8"),
          pem,
          Buffer.from(signature, "base64"),
        );
        if (!ok) {
          console.warn("[paygate] callback signature mismatch", keyId);
          return new NextResponse("invalid signature", { status: 403 });
        }
      } catch (err) {
        console.error("[paygate] signature verification error", err);
        return new NextResponse("signature error", { status: 403 });
      }
    } else if (process.env.NODE_ENV === "production") {
      return new NextResponse("missing signature", { status: 403 });
    }

    const txid = query.get("txid_in") || "";
    const providerName = GATEWAY_BY_ID.paygate.name;
    await completeDeposit(ref, providerName, txid);
    return new NextResponse("ok", { status: 200 });
  } catch (err) {
    console.error("[paygate] webhook error", err);
    return new NextResponse("error", { status: 500 });
  }
}

async function handleNowPayments(req: NextRequest): Promise<NextResponse> {
  try {
    const raw = await req.text();
    const gw = await getGatewayRow("nowpayments");
    const secret = (gw.config.ipn_secret || "").trim();
    if (secret) {
      const signature = req.headers.get("x-nowpayments-sig") || "";
      let sortedPayload = "";
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const sorted = Object.keys(parsed)
          .sort()
          .reduce<Record<string, unknown>>((acc, key) => {
            acc[key] = parsed[key];
            return acc;
          }, {});
        sortedPayload = JSON.stringify(sorted);
      } catch {
        return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
      }
      const expected = crypto.createHmac("sha512", secret).update(sortedPayload).digest("hex");
      if (!signature || !safeEqualHex(signature.toLowerCase(), expected.toLowerCase())) {
        return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
      }
    }

    const body = JSON.parse(raw) as {
      payment_id?: string | number;
      payment_status?: string;
      order_id?: string;
      actually_paid?: number | string;
    };
    const status = String(body.payment_status || "").toLowerCase();
    const ref = String(body.order_id || "");
    if (!ref) return NextResponse.json({ ok: true, ignored: true });
    if (["finished", "confirmed", "sending"].includes(status)) {
      await completeDeposit(ref, GATEWAY_BY_ID.nowpayments.name, String(body.payment_id || ""));
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[nowpayments] webhook error", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}

async function handlePaymento(req: NextRequest): Promise<NextResponse> {
  try {
    const raw = await req.text();
    const gw = await getGatewayRow("paymento");
    const secret = (gw.config.ipn_secret || "").trim();
    if (!secret) {
      return NextResponse.json({ error: "Paymento IPN secret is not configured" }, { status: 400 });
    }
    const signature = req.headers.get("x-hmac-sha256-signature") || "";
    const expected = crypto.createHmac("sha256", secret).update(raw, "utf8").digest("hex").toUpperCase();
    if (!signature || !safeEqualHex(signature.toUpperCase(), expected)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
    let body: { Token?: string; OrderId?: string; OrderStatus?: number };
    try {
      body = JSON.parse(raw) as typeof body;
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const ref = String(body.OrderId || "");
    const token = String(body.Token || "");
    const orderStatus = Number(body.OrderStatus ?? 0);
    if (!ref) return NextResponse.json({ ok: true, ignored: true });

    if (orderStatus === 7 || orderStatus === 8) {
      const verify = await verifyGatewayPayment("paymento", gw.config, { gateway_ref: token });
      if (verify.paid) {
        await completeDeposit(ref, GATEWAY_BY_ID.paymento.name, token);
      }
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: true, ignored: true });
  } catch (err) {
    console.error("[paymento] webhook error", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}

async function handleBcon(req: NextRequest): Promise<NextResponse> {
  try {
    const query = req.nextUrl.searchParams;
    let body: Record<string, unknown> = {};
    if (req.method === "POST") {
      const raw = await req.text().catch(() => "");
      if (raw) {
        try {
          body = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          body = Object.fromEntries(new URLSearchParams(raw));
        }
      }
    }
    const get = (key: string): string => {
      const fromQuery = query.get(key);
      if (fromQuery) return fromQuery;
      const fromBody = body[key];
      return typeof fromBody === "string" || typeof fromBody === "number" ? String(fromBody) : "";
    };

    const ref = get("external_id") || get("order_id");
    const txid = get("txid") || get("transaction_id") || get("transaction_hash");
    if (!ref) return NextResponse.json({ ok: true, ignored: true });

    if (!txid) return NextResponse.json({ ok: true, ignored: "missing txid" });

    const gw = await getGatewayRow("bcon");
    const verify = await verifyGatewayPayment("bcon", gw.config, {
      gateway_ref: ref,
      gateway_txid: txid,
    });
    if (verify.paid) {
      await completeDeposit(ref, GATEWAY_BY_ID.bcon.name, txid);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[bcon] webhook error", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
