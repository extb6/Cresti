"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { setSetting } from "@/lib/settings";
import {
  GATEWAY_BY_ID,
  gatewayIsConfigured,
  getGatewayRow,
  isGatewayProvider,
  recordGatewayCheck,
  saveGatewayRow,
  testGatewayConnection,
  type GatewayProvider,
} from "@/lib/payment-gateways";

export type IntegrationState = { error?: string; success?: string };

export async function saveGatewayAction(_prev: IntegrationState, formData: FormData): Promise<IntegrationState> {
  await requireAdmin();
  const providerRaw = String(formData.get("provider") || "").trim();
  if (!isGatewayProvider(providerRaw)) return { error: "Unknown payment gateway." };
  const provider: GatewayProvider = providerRaw;
  const meta = GATEWAY_BY_ID[provider];
  const enabled = formData.get("enabled") === "on";

  const existing = await getGatewayRow(provider);
  const config: Record<string, string> = {};
  for (const field of meta.fields) {
    const submitted = String(formData.get(field.key) || "").trim().slice(0, 2000);
    config[field.key] =
      field.type === "password" && !submitted ? existing.config[field.key] || "" : submitted;
  }

  if (enabled && !gatewayIsConfigured(provider, config)) {
    const missing = meta.fields.filter((f) => f.required && !config[f.key]).map((f) => f.label);
    return { error: `Fill in the required fields before enabling ${meta.name}: ${missing.join(", ")}.` };
  }

  await saveGatewayRow(provider, config, enabled);

  let note = "";
  if (enabled) {
    const result = await testGatewayConnection(provider, config);
    await recordGatewayCheck(provider, result.ok ? "" : result.message);
    note = result.ok ? ` ${result.message}` : ` Connection check failed: ${result.message}`;
  }

  revalidatePath("/admin/gateways");
  revalidatePath("/admin/deposits");
  revalidatePath("/admin/withdrawals");
  revalidatePath("/app/deposits");
  revalidatePath("/app/withdrawals");
  return {
    success: `${meta.name} settings saved${enabled ? " and enabled" : " (disabled)"}.${note}`,
  };
}

export async function testGatewayAction(_prev: IntegrationState, formData: FormData): Promise<IntegrationState> {
  await requireAdmin();
  const providerRaw = String(formData.get("provider") || "").trim();
  if (!isGatewayProvider(providerRaw)) return { error: "Unknown payment gateway." };
  const provider: GatewayProvider = providerRaw;
  const meta = GATEWAY_BY_ID[provider];

  const existing = await getGatewayRow(provider);
  const config: Record<string, string> = {};
  for (const field of meta.fields) {
    const submitted = String(formData.get(field.key) || "").trim().slice(0, 2000);
    config[field.key] =
      field.type === "password" && !submitted ? existing.config[field.key] || "" : submitted;
  }
  if (!gatewayIsConfigured(provider, config)) {
    return { error: "Fill in the required fields first, then test the connection." };
  }
  const result = await testGatewayConnection(provider, config);
  await recordGatewayCheck(provider, result.ok ? "" : result.message);
  revalidatePath("/admin/gateways");
  return result.ok ? { success: result.message } : { error: result.message };
}

const LIVE_CHAT_PROVIDERS = ["none", "tawkto", "crisp", "intercom", "tidio", "livechat", "smartsupp", "custom"] as const;

export async function saveLiveChatAction(_prev: IntegrationState, formData: FormData): Promise<IntegrationState> {
  await requireAdmin();
  const enabled = formData.get("live_chat_enabled") === "on";
  const providerRaw = String(formData.get("live_chat_provider") || "none").trim();
  const provider = (LIVE_CHAT_PROVIDERS as readonly string[]).includes(providerRaw) ? providerRaw : "none";
  const showPublic = formData.get("live_chat_show_public") === "on";
  const showApp = formData.get("live_chat_show_app") === "on";

  const values: Record<string, string> = {
    live_chat_provider: provider,
    live_chat_show_public: showPublic ? "true" : "false",
    live_chat_show_app: showApp ? "true" : "false",
  };
  const keys = [
    "live_chat_tawk_property",
    "live_chat_tawk_widget",
    "live_chat_crisp_id",
    "live_chat_intercom_id",
    "live_chat_tidio_id",
    "live_chat_livechat_license",
    "live_chat_smartsupp_key",
  ];
  for (const key of keys) values[key] = String(formData.get(key) || "").trim().slice(0, 300);
  values.live_chat_widget_code = String(formData.get("live_chat_widget_code") || "").trim().slice(0, 20000);

  if (enabled) {
    if (provider === "none") return { error: "Choose a live chat provider before enabling the widget." };
    if (provider === "custom" && !values.live_chat_widget_code) {
      return { error: "Paste your live chat embed code before enabling the widget." };
    }
    if (provider === "tawkto" && (!values.live_chat_tawk_property || !values.live_chat_tawk_widget)) {
      return { error: "Enter both the Tawk.to property ID and widget ID." };
    }
    if (provider === "crisp" && !values.live_chat_crisp_id) return { error: "Enter your Crisp website ID." };
    if (provider === "intercom" && !values.live_chat_intercom_id) return { error: "Enter your Intercom app ID." };
    if (provider === "tidio" && !values.live_chat_tidio_id) return { error: "Enter your Tidio public key." };
    if (provider === "livechat" && !values.live_chat_livechat_license) return { error: "Enter your LiveChat license number." };
    if (provider === "smartsupp" && !values.live_chat_smartsupp_key) return { error: "Enter your Smartsupp key." };
  }

  for (const [key, value] of Object.entries(values)) await setSetting(key, value);
  await setSetting("live_chat_enabled", enabled ? "true" : "false");

  revalidatePath("/admin/live-chat");
  revalidatePath("/", "layout");
  return { success: enabled ? "Live chat widget is live." : "Live chat settings saved (widget hidden)." };
}
