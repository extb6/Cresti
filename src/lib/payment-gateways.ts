import { sql } from "./db";
import {
  GATEWAY_PROVIDERS,
  GATEWAY_BY_ID,
  isGatewayProvider,
  gatewayIsConfigured,
  type GatewayProvider,
  type GatewayField,
  type GatewayProviderMeta,
} from "./gateway-providers";

export * from "./gateway-providers";

export type GatewayRow = {
  provider: GatewayProvider;
  enabled: boolean;
  config: Record<string, string>;
  last_check: string | null;
  last_error: string;
  updated_at: string;
};

function normalizeConfig(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

/** Make sure every supported provider has a row, then return them all. */
export async function getGatewayRows(): Promise<GatewayRow[]> {
  for (const g of GATEWAY_PROVIDERS) {
    await sql(
      "INSERT INTO payment_gateways (provider) VALUES ($1) ON CONFLICT (provider) DO NOTHING",
      [g.id],
    ).catch(() => {});
  }
  const res = await sql<{
    provider: GatewayProvider;
    enabled: boolean;
    config: unknown;
    last_check: string | null;
    last_error: string;
    updated_at: string;
  }>(
    `SELECT provider, enabled, config, last_check, last_error, updated_at
     FROM payment_gateways ORDER BY provider ASC`,
  );
  const rows = res.rows.map((r) => ({
    ...r,
    config: normalizeConfig(r.config),
  }));
  const order = GATEWAY_PROVIDERS.map((g) => g.id);
  rows.sort((a, b) => order.indexOf(a.provider) - order.indexOf(b.provider));
  return rows;
}

export async function getGatewayRow(provider: GatewayProvider): Promise<GatewayRow> {
  const rows = await getGatewayRows();
  return (
    rows.find((r) => r.provider === provider) ?? {
      provider,
      enabled: false,
      config: {},
      last_check: null,
      last_error: "",
      updated_at: "",
    }
  );
}

/** Providers that are switched on and have every required field filled. */
export async function getConnectedGateways(): Promise<Set<GatewayProvider>> {
  const rows = await getGatewayRows().catch(() => [] as GatewayRow[]);
  const set = new Set<GatewayProvider>();
  for (const r of rows) {
    if (r.enabled && gatewayIsConfigured(r.provider, r.config)) set.add(r.provider);
  }
  return set;
}

export async function saveGatewayRow(
  provider: GatewayProvider,
  config: Record<string, string>,
  enabled: boolean,
): Promise<void> {
  await sql(
    `INSERT INTO payment_gateways (provider, enabled, config, updated_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (provider) DO UPDATE
     SET enabled = EXCLUDED.enabled, config = EXCLUDED.config, updated_at = NOW()`,
    [provider, enabled, JSON.stringify(config)],
  );
}

export async function recordGatewayCheck(provider: GatewayProvider, error: string): Promise<void> {
  await sql(
    "UPDATE payment_gateways SET last_check = NOW(), last_error = $2, updated_at = NOW() WHERE provider = $1",
    [provider, error],
  ).catch(() => {});
}

export function siteBaseUrl(): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (env && env.startsWith("http")) return env.replace(/\/+$/, "");
  return "https://recoverly.live";
}

export function gatewayWebhookUrl(provider: GatewayProvider): string {
  return `${siteBaseUrl()}/api/webhooks/payments/${provider}`;
}

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  try {
    const json = JSON.parse(text) as Record<string, unknown>;
    const msg = json.message || json.error || json.Message || (json.body as string);
    if (typeof msg === "string" && msg) return `${res.status}: ${msg}`;
  } catch {
    /* not JSON */
  }
  return `${res.status}: ${text.slice(0, 160) || res.statusText}`;
}

export type GatewayCharge = {
  /** "address" = show wallet + QR; "redirect" = send the user to payUrl. */
  kind: "address" | "redirect";
  address: string;
  payUrl: string;
  gatewayRef: string;
  payCurrency: string;
  payAmount: string;
  instructions: string;
};

/**
 * Ask the provider to create a payment for a deposit. Throws with a readable
 * message when the gateway rejects the request.
 */
export async function createGatewayCharge(
  provider: GatewayProvider,
  config: Record<string, string>,
  params: { ref: string; amount: number; email: string; name: string; returnUrl: string },
): Promise<GatewayCharge> {
  const amount = params.amount;
  const timeout = () => AbortSignal.timeout(15000);

  if (provider === "nowpayments") {
    const apiKey = config.api_key.trim();
    const payCurrency = (config.pay_currency || "usdttrc20").trim().toLowerCase();
    const res = await fetch("https://api.nowpayments.io/v1/payment", {
      method: "POST",
      headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        price_amount: amount,
        price_currency: "usd",
        pay_currency: payCurrency,
        order_id: params.ref,
        order_description: `Deposit ${params.ref}`,
        ipn_callback_url: gatewayWebhookUrl("nowpayments"),
      }),
      signal: timeout(),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`NowPayments rejected the request — ${await readError(res)}`);
    const json = (await res.json()) as {
      payment_id?: string | number;
      pay_address?: string;
      pay_amount?: string | number;
      pay_currency?: string;
      message?: string;
    };
    if (!json.pay_address || !json.payment_id) {
      throw new Error(json.message || "NowPayments did not return a payment address.");
    }
    return {
      kind: "address",
      address: json.pay_address,
      payUrl: "",
      gatewayRef: String(json.payment_id),
      payCurrency: String(json.pay_currency || payCurrency).toUpperCase(),
      payAmount: String(json.pay_amount ?? ""),
      instructions: `Send the exact crypto amount to the address below. Your deposit is credited automatically once the network confirms it.`,
    };
  }

  if (provider === "paygate") {
    const host = config.api_host.trim().replace(/\/+$/, "");
    const ticker = (config.ticker || "trc20/usdt").trim().replace(/^\/+|\/+$/g, "");
    const wallet = config.payout_wallet.trim();
    const callback = `${gatewayWebhookUrl("paygate")}?ref=${encodeURIComponent(params.ref)}`;
    const url = `${host}/crypto/${ticker}/wallet.php?address=${encodeURIComponent(wallet)}&callback=${encodeURIComponent(callback)}`;
    const res = await fetch(url, { signal: timeout(), cache: "no-store" });
    if (!res.ok) throw new Error(`PayGate.to rejected the request — ${await readError(res)}`);
    const json = (await res.json()) as { address_in?: string; ipn_token?: string; status?: string; message?: string };
    if (!json.address_in || !json.ipn_token) {
      throw new Error(json.message || "PayGate.to did not return a receiving address.");
    }
    let payAmount = "";
    try {
      const conv = await fetch(
        `${host}/crypto/${ticker}/convert.php?from=usd&value=${encodeURIComponent(amount.toFixed(2))}`,
        { signal: timeout(), cache: "no-store" },
      );
      if (conv.ok) {
        const cj = (await conv.json()) as { status?: string; value_coin?: string };
        if (cj.status === "success" && cj.value_coin) payAmount = String(cj.value_coin);
      }
    } catch {
      /* conversion is optional */
    }
    return {
      kind: "address",
      address: json.address_in,
      payUrl: "",
      gatewayRef: json.ipn_token,
      payCurrency: ticker.toUpperCase(),
      payAmount,
      instructions: `Send the crypto to the address below. It is forwarded to our wallet automatically once confirmed.`,
    };
  }

  if (provider === "bcon") {
    const apiKey = config.api_key.trim();
    const res = await fetch("https://external-api.bcon.global/api/v2/address", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        payment_currency: (config.payment_currency || "USDT").trim().toUpperCase(),
        origin_amount: String(amount),
        origin_currency: "USD",
        external_id: params.ref,
        chain: (config.chain || "tron").trim().toLowerCase(),
      }),
      signal: timeout(),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Bcon rejected the request — ${await readError(res)}`);
    const json = (await res.json()) as {
      status?: string;
      data?: { address?: string; payment_amount?: string; payment_currency?: string };
      message?: string;
    };
    const data = json.data;
    if (!data?.address) throw new Error(json.message || "Bcon did not return a payment address.");
    return {
      kind: "address",
      address: data.address,
      payUrl: "",
      gatewayRef: params.ref,
      payCurrency: String(data.payment_currency || config.payment_currency || "USDT").toUpperCase(),
      payAmount: String(data.payment_amount || ""),
      instructions: `Send the exact amount to the address below. Your deposit is credited automatically after confirmation.`,
    };
  }

  // Paymento — hosted checkout
  const apiKey = config.api_key.trim();
  const res = await fetch("https://api.paymento.io/v1/payment/request", {
    method: "POST",
    headers: { "Api-Key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      fiatAmount: amount.toFixed(2),
      fiatCurrency: "USD",
      returnUrl: params.returnUrl,
      orderId: params.ref,
      emailAddress: params.email,
      additionalData: [{ key: "OrderId", value: params.ref }],
    }),
    signal: timeout(),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Paymento rejected the request — ${await readError(res)}`);
  const json = (await res.json()) as { success?: boolean; message?: string; body?: string };
  if (!json.success || !json.body) {
    throw new Error(json.message || "Paymento did not return a checkout token.");
  }
  const token = String(json.body);
  return {
    kind: "redirect",
    address: "",
    payUrl: `https://pay.paymento.io/${token}`,
    gatewayRef: token,
    payCurrency: "USD",
    payAmount: amount.toFixed(2),
    instructions: `Complete the payment on the secure Paymento checkout page. Your deposit is credited automatically once the payment is confirmed.`,
  };
}

export type GatewayVerifyResult = { paid: boolean; status: string };

/** Poll a provider for the status of a deposit payment. */
export async function verifyGatewayPayment(
  provider: GatewayProvider,
  config: Record<string, string>,
  deposit: { gateway_ref: string; pay_currency?: string; gateway_txid?: string },
): Promise<GatewayVerifyResult> {
  const timeout = () => AbortSignal.timeout(12000);
  const ref = deposit.gateway_ref || "";

  if (provider === "nowpayments") {
    if (!ref) return { paid: false, status: "missing_reference" };
    const res = await fetch(`https://api.nowpayments.io/v1/payment/${encodeURIComponent(ref)}`, {
      headers: { "x-api-key": config.api_key.trim() },
      signal: timeout(),
      cache: "no-store",
    });
    if (!res.ok) return { paid: false, status: "unavailable" };
    const json = (await res.json()) as { payment_status?: string };
    const status = String(json.payment_status || "waiting");
    return { paid: ["finished", "confirmed", "sending"].includes(status), status };
  }

  if (provider === "paygate") {
    if (!ref) return { paid: false, status: "missing_reference" };
    const host = config.api_host.trim().replace(/\/+$/, "");
    const ticker = (deposit.pay_currency || config.ticker || "trc20/usdt").trim();
    const res = await fetch(
      `${host}/crypto/payment-status.php?ipn_token=${encodeURIComponent(ref)}&ticker=${encodeURIComponent(ticker)}`,
      { signal: timeout(), cache: "no-store" },
    );
    if (!res.ok) return { paid: false, status: "unavailable" };
    const json = (await res.json()) as { status?: string };
    const status = String(json.status || "unpaid");
    return { paid: status === "paid", status };
  }

  if (provider === "bcon") {
    const txid = deposit.gateway_txid || "";
    if (!txid) return { paid: false, status: "awaiting_confirmation" };
    const res = await fetch(`https://external-api.bcon.global/api/v1/transactions/${encodeURIComponent(txid)}`, {
      headers: { Authorization: `Bearer ${config.api_key.trim()}`, Accept: "application/json" },
      signal: timeout(),
      cache: "no-store",
    });
    if (!res.ok) return { paid: false, status: "unavailable" };
    const json = (await res.json()) as { data?: { transaction?: { status?: string } } };
    const status = String(json.data?.transaction?.status || "unconfirmed");
    return { paid: status === "confirmed", status };
  }

  // Paymento
  if (!ref) return { paid: false, status: "missing_reference" };
  const res = await fetch("https://api.paymento.io/v1/payment/verify", {
    method: "POST",
    headers: { "Api-Key": config.api_key.trim(), "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ token: ref }),
    signal: timeout(),
    cache: "no-store",
  });
  if (!res.ok) return { paid: false, status: "unavailable" };
  const json = (await res.json()) as { success?: boolean; body?: { orderStatus?: number } };
  const orderStatus = Number(json.body?.orderStatus ?? 0);
  return { paid: Boolean(json.success) && (orderStatus === 7 || orderStatus === 8), status: String(orderStatus) };
}

/** Lightweight credential/connectivity check used by the admin "Test connection" button. */
export async function testGatewayConnection(
  provider: GatewayProvider,
  config: Record<string, string>,
): Promise<{ ok: boolean; message: string }> {
  const timeout = () => AbortSignal.timeout(12000);
  try {
    if (provider === "nowpayments") {
      const res = await fetch(
        `https://api.nowpayments.io/v1/estimate?amount=1&currency_from=usd&currency_to=${encodeURIComponent((config.pay_currency || "usdttrc20").trim())}`,
        { headers: { "x-api-key": config.api_key.trim() }, signal: timeout(), cache: "no-store" },
      );
      if (!res.ok) return { ok: false, message: `NowPayments responded ${await readError(res)}` };
      return { ok: true, message: "Connected to NowPayments — API key accepted." };
    }
    if (provider === "paygate") {
      const host = config.api_host.trim().replace(/\/+$/, "");
      const ticker = (config.ticker || "trc20/usdt").trim().replace(/^\/+|\/+$/g, "");
      const res = await fetch(`${host}/crypto/${ticker}/convert.php?from=usd&value=10`, { signal: timeout(), cache: "no-store" });
      if (!res.ok) return { ok: false, message: `PayGate.to responded ${await readError(res)}` };
      const json = (await res.json()) as { status?: string };
      if (json.status !== "success") return { ok: false, message: "PayGate.to did not accept the ticker. Check the coin/network ticker." };
      return { ok: true, message: "Connected to PayGate.to — dedicated host and ticker are valid." };
    }
    if (provider === "bcon") {
      const res = await fetch("https://external-api.bcon.global/api/v1/stores/", {
        headers: { Authorization: `Bearer ${config.api_key.trim()}`, Accept: "application/json" },
        signal: timeout(),
        cache: "no-store",
      });
      if (!res.ok) return { ok: false, message: `Bcon responded ${await readError(res)}` };
      const json = (await res.json()) as { status?: string };
      if (json.status !== "Ok") return { ok: false, message: "Bcon did not accept the API key." };
      return { ok: true, message: "Connected to Bcon — store key accepted." };
    }
    const res = await fetch("https://api.paymento.io/v1/languages", {
      headers: { "Api-Key": config.api_key.trim(), Accept: "application/json" },
      signal: timeout(),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, message: `Paymento responded ${await readError(res)}` };
    return { ok: true, message: "Connected to Paymento — API key accepted." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Connection failed." };
  }
}
