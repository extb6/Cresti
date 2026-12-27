// Client-safe metadata for the supported automatic payment gateways.
export type GatewayProvider = "nowpayments" | "paygate" | "bcon" | "paymento";

export type GatewayField = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "password" | "url" | "select";
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
};

export type GatewayProviderMeta = {
  id: GatewayProvider;
  name: string;
  tagline: string;
  description: string;
  accent: string;
  docsUrl: string;
  badge: string;
  fields: GatewayField[];
  notes: string[];
};

export const GATEWAY_PROVIDERS: GatewayProviderMeta[] = [
  {
    id: "nowpayments",
    name: "NowPayments",
    tagline: "Non-custodial crypto payment gateway",
    description:
      "Create a direct crypto payment for each deposit. NowPayments returns a one-time wallet address and amount; payments are confirmed by IPN and credited automatically.",
    accent: "#22d3ee",
    docsUrl: "https://documenter.getpostman.com/view/7907941/S1a32n38",
    badge: "Crypto",
    fields: [
      { key: "api_key", label: "API key", type: "password", required: true, placeholder: "NOWPAYMENTS_API_KEY", hint: "Account → API keys in your NowPayments dashboard." },
      { key: "ipn_secret", label: "IPN secret", type: "password", placeholder: "IPN secret (recommended)", hint: "Used to verify IPN callbacks. Set the same value under Store settings → IPN." },
      { key: "pay_currency", label: "Default pay currency", placeholder: "usdttrc20", hint: "Code from GET /v1/currencies, e.g. usdttrc20, usdterc20, btc, eth." },
    ],
    notes: [
      "Payments settle to your NowPayments account balance.",
      "Set the IPN callback URL below in your NowPayments store settings.",
    ],
  },
  {
    id: "paygate",
    name: "PayGate.to",
    tagline: "No-KYC crypto forwarding gateway",
    description:
      "Each deposit gets a unique forwarding address that pays straight to your own wallet. No API key is required — you only need your dedicated API host and payout wallet.",
    accent: "#34f0a8",
    docsUrl: "https://paygate.to/knowledge-base/developers/crypto-payment-api-without-kyc/index.html",
    badge: "Crypto",
    fields: [
      {
        key: "api_host",
        label: "Dedicated API host",
        type: "url",
        required: true,
        placeholder: "https://api-yourshop-1a2b3c4d5e6f7a8b9c0d1e2f.paygate.to",
        hint: "The dedicated endpoint issued to you at paygate.to — the shared api.paygate.to no longer accepts requests.",
      },
      { key: "payout_wallet", label: "Payout wallet address", required: true, placeholder: "Your wallet address on the selected coin/network" },
      { key: "ticker", label: "Coin / network ticker", required: true, placeholder: "trc20/usdt", hint: "Examples: btc, trc20/usdt, erc20/usdt, bep20/usdt, polygon_usdc. Check GET /crypto/info.php." },
    ],
    notes: [
      "Payments are forwarded to your wallet automatically after confirmation.",
      "Each deposit uses a unique callback so every user gets a fresh address.",
    ],
  },
  {
    id: "bcon",
    name: "Bcon",
    tagline: "Non-custodial P2P crypto gateway",
    description:
      "Bcon creates a tracked receiving address per deposit and sends a callback when the payment confirms. Configure the store API key and the asset/network you want to accept.",
    accent: "#fbbf24",
    docsUrl: "https://bcon.global/integrations/api/",
    badge: "Crypto",
    fields: [
      { key: "api_key", label: "Store API key", type: "password", required: true, placeholder: "Bearer key from your Bcon store", hint: "Store settings → Copy generated keys." },
      { key: "payment_currency", label: "Payment currency", required: true, placeholder: "USDT", hint: "Ticker from your Bcon dashboard, e.g. USDT, BTC, ETH, USDC." },
      {
        key: "chain",
        label: "Network / chain",
        type: "select",
        required: true,
        options: [
          { value: "tron", label: "Tron" },
          { value: "ethereum", label: "Ethereum" },
          { value: "binance", label: "BNB Smart Chain" },
          { value: "bitcoin", label: "Bitcoin" },
          { value: "solana", label: "Solana" },
        ],
      },
    ],
    notes: [
      "Payments arrive at your Bcon store wallet without KYC.",
      "Callbacks are verified against Bcon's transactions API before a deposit is credited.",
    ],
  },
  {
    id: "paymento",
    name: "Paymento",
    tagline: "Hosted non-custodial crypto checkout",
    description:
      "Paymento hosts the checkout page where the user picks an asset and pays. Your store receives signed IPN callbacks and confirms each payment through the verify API.",
    accent: "#5eead4",
    docsUrl: "https://docs.paymento.io/api-documentation/api-overview",
    badge: "Hosted checkout",
    fields: [
      { key: "api_key", label: "Merchant API key", type: "password", required: true, placeholder: "Api-Key from app.paymento.io" },
      { key: "ipn_secret", label: "IPN secret key", type: "password", required: true, placeholder: "Secret key from your Paymento dashboard", hint: "Used to verify X-HMAC-SHA256-Signature on callbacks." },
    ],
    notes: [
      "Users are redirected to pay.paymento.io to complete payment, then return to your deposit page.",
      "Set the IPN URL below in your Paymento payment settings (POST or PUT).",
    ],
  },
];

export const GATEWAY_BY_ID: Record<GatewayProvider, GatewayProviderMeta> = Object.fromEntries(
  GATEWAY_PROVIDERS.map((g) => [g.id, g]),
) as Record<GatewayProvider, GatewayProviderMeta>;

export function isGatewayProvider(value: string): value is GatewayProvider {
  return value === "nowpayments" || value === "paygate" || value === "bcon" || value === "paymento";
}

export function gatewayIsConfigured(provider: GatewayProvider, config: Record<string, string>): boolean {
  const meta = GATEWAY_BY_ID[provider];
  if (!meta) return false;
  return meta.fields.filter((f) => f.required).every((f) => Boolean((config[f.key] || "").trim()));
}

