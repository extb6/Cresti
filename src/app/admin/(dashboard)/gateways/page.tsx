import Link from "next/link";
import { ArrowUpRight, CreditCard, PlugZap } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  GATEWAY_BY_ID,
  GATEWAY_PROVIDERS,
  gatewayIsConfigured,
  gatewayWebhookUrl,
  getGatewayRows,
} from "@/lib/payment-gateways";
import { getPaymentMethods } from "@/lib/payment-methods";
import { GatewayCard } from "@/components/admin/GatewayCard";

export const metadata = { title: "Admin · Payment Gateways" };
export const dynamic = "force-dynamic";

export default async function AdminGatewaysPage() {
  await requireAdmin();
  const [rows, depositMethods, withdrawalMethods] = await Promise.all([
    getGatewayRows(),
    getPaymentMethods("deposit", true),
    getPaymentMethods("withdrawal", true),
  ]);
  const rowFor = (provider: string) => rows.find((r) => r.provider === provider);
  // Never send stored secrets to the browser — replace them with a configured marker.
  const safeRows = rows.map((r) => {
    const meta = GATEWAY_BY_ID[r.provider];
    const config = { ...r.config };
    for (const field of meta.fields) {
      if (field.type === "password" && config[field.key]) config[field.key] = "configured";
    }
    return { ...r, config };
  });
  const safeRowFor = (provider: string) => safeRows.find((r) => r.provider === provider);
  const connectedCount = rows.filter((r) => r.enabled && gatewayIsConfigured(r.provider, r.config)).length;
  const autoMethods = [...depositMethods, ...withdrawalMethods].filter((m) => m.gateway);
  const visibleAuto = autoMethods.filter((m) => {
    const row = rowFor(m.gateway);
    return row?.enabled && gatewayIsConfigured(row.provider, row.config);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/admin/deposits" className="btn-ghost px-3.5 py-2 text-xs">
          <CreditCard className="h-3.5 w-3.5" /> Deposit methods
        </Link>
        <Link href="/admin/withdrawals" className="btn-ghost px-3.5 py-2 text-xs">
          Withdrawal methods <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-slate-500">
          <PlugZap className="h-3.5 w-3.5 text-neon-cyan" />
          {connectedCount} of {GATEWAY_PROVIDERS.length} gateways connected
        </span>
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5 text-xs leading-relaxed text-slate-400">
        Connect a provider below to activate its <strong className="text-slate-200">automatic deposit and withdrawal methods</strong>.
        Automatic methods are hidden from the user deposit and withdrawal pages until their gateway is connected — once connected
        they appear instantly with no further setup. Each deposit gets its own payment address or hosted checkout, and the gateway
        confirms payments automatically via webhook (or the user&apos;s &ldquo;Verify payment&rdquo; button).
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {GATEWAY_PROVIDERS.map((meta) => (
          <GatewayCard
            key={meta.id}
            meta={meta}
            row={
              safeRowFor(meta.id) ?? {
                provider: meta.id,
                enabled: false,
                config: {},
                last_check: null,
                last_error: "",
                updated_at: "",
              }
            }
            webhookUrl={gatewayWebhookUrl(meta.id)}
          />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="neon-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Automatic methods configured</p>
          <p className="mt-2 font-mono text-2xl font-bold text-white">{autoMethods.length}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            {depositMethods.filter((m) => m.gateway).length} deposit · {withdrawalMethods.filter((m) => m.gateway).length} withdrawal
          </p>
        </div>
        <div className="neon-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Visible to users right now</p>
          <p className="mt-2 font-mono text-2xl font-bold text-neon-lime">{visibleAuto.length}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Shown on the deposit/withdrawal pages while their gateway is connected and enabled.
          </p>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500">
        Need to customise limits, fees or names? Edit the seeded automatic methods in{" "}
        <Link href="/admin/deposits" className="font-semibold text-brand-bright hover:underline">Deposit methods</Link> or{" "}
        <Link href="/admin/withdrawals" className="font-semibold text-brand-bright hover:underline">Withdrawal methods</Link>.{" "}
        {GATEWAY_PROVIDERS.map((g) => GATEWAY_BY_ID[g.id].name).join(", ")} are supported out of the box.
      </p>
    </div>
  );
}
