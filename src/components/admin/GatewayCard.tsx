"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Copy, Loader2, PlugZap, Save, ShieldCheck } from "lucide-react";
import { saveGatewayAction, testGatewayAction, type IntegrationState } from "@/app/actions/integrations";
import type { GatewayProviderMeta } from "@/lib/gateway-providers";
import type { GatewayRow } from "@/lib/payment-gateways";

export function GatewayCard({
  meta,
  row,
  webhookUrl,
}: {
  meta: GatewayProviderMeta;
  row: GatewayRow;
  webhookUrl: string;
}) {
  const [saveState, saveAction, savePending] = useActionState<IntegrationState, FormData>(saveGatewayAction, {});
  const [testState, testAction, testPending] = useActionState<IntegrationState, FormData>(testGatewayAction, {});
  const pending = savePending || testPending;
  const connected = row.enabled && meta.fields.filter((f) => f.required).every((f) => (row.config[f.key] || "").trim());
  const message = saveState.error || testState.error || saveState.success || testState.success;
  const isError = Boolean(saveState.error || testState.error);

  return (
    <section className="neon-card overflow-hidden p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
        <div className="flex items-start gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border text-sm font-bold"
            style={{ borderColor: `${meta.accent}40`, background: `${meta.accent}14`, color: meta.accent }}
          >
            {meta.name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
              {meta.name}
              <span className="badge border-white/10 bg-white/[0.03] text-[9px] text-slate-400">{meta.badge}</span>
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">{meta.tagline}</p>
          </div>
        </div>
        <span
          className={`badge ${
            connected
              ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
              : row.enabled
                ? "border-neon-amber/30 bg-neon-amber/10 text-neon-amber"
                : "border-white/10 bg-white/5 text-slate-400"
          }`}
        >
          {connected ? "Connected" : row.enabled ? "Incomplete" : "Not connected"}
        </span>
      </div>

      <form action={saveAction} className="space-y-4 p-5">
        <input type="hidden" name="provider" value={meta.id} />
        <p className="text-xs leading-relaxed text-slate-400">{meta.description}</p>

        <div className="grid gap-4 sm:grid-cols-2">
          {meta.fields.map((field) => (
            <label key={field.key} className={`block ${field.key === "api_host" || field.key === "payout_wallet" ? "sm:col-span-2" : ""}`}>
              <span className="label">
                {field.label}
                {field.required && <span className="ml-1 text-neon-red">*</span>}
              </span>
              {field.type === "select" ? (
                <select name={field.key} defaultValue={row.config[field.key] || field.options?.[0]?.value || ""} className="input">
                  {field.options?.map((o) => (
                    <option key={o.value} value={o.value} className="bg-ink-900">{o.label}</option>
                  ))}
                </select>
              ) : (
                <input
                  name={field.key}
                  type={field.type === "password" ? "password" : field.type === "url" ? "url" : "text"}
                  defaultValue={field.type === "password" ? "" : row.config[field.key] || ""}
                  placeholder={
                    field.type === "password" && row.config[field.key]
                      ? "•••••••• (configured)"
                      : field.placeholder
                  }
                  autoComplete="off"
                  className="input font-mono text-xs"
                />
              )}
              {field.hint && <span className="mt-1.5 block text-[10px] leading-relaxed text-slate-500">{field.hint}</span>}
            </label>
          ))}
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-black/25 px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Webhook / callback URL</p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all font-mono text-[11px] text-slate-300">{webhookUrl}</code>
            <CopyButton value={webhookUrl} />
          </div>
          <p className="mt-1.5 text-[10px] text-slate-500">
            {meta.id === "paygate"
              ? "Added automatically to each deposit — no need to paste it in a dashboard."
              : meta.id === "bcon"
                ? "Configure this as the store callback URL in Bcon."
                : meta.id === "paymento"
                  ? "Set this as the IPN URL in Paymento payment settings (method POST or PUT)."
                  : "Paste this as the IPN callback URL in your NowPayments store settings."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-4 py-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" name="enabled" defaultChecked={row.enabled} className="h-4 w-4 accent-[#10d98c]" />
            Enable {meta.name} and show its automatic methods to users
          </label>
          {row.last_check && (
            <span className="ml-auto font-mono text-[10px] text-slate-500">
              Last checked {new Date(row.last_check).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>

        {row.last_error && !message && (
          <p className="flex items-start gap-2 rounded-lg border border-neon-amber/25 bg-neon-amber/[0.06] px-3 py-2 text-[11px] leading-relaxed text-neon-amber">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Last gateway error: {row.last_error}
          </p>
        )}
        {message && (
          <p
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              isError
                ? "border-neon-red/30 bg-neon-red/10 text-neon-red"
                : "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
            }`}
          >
            {isError ? <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
            {message}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={pending} className="btn-primary px-4 py-2 text-xs">
            {savePending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {savePending ? "Saving…" : "Save & connect"}
          </button>
          <button type="submit" formAction={testAction} disabled={pending} className="btn-ghost px-4 py-2 text-xs">
            {testPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlugZap className="h-3.5 w-3.5" />}
            {testPending ? "Testing…" : "Test connection"}
          </button>
          <Link href={meta.docsUrl} target="_blank" rel="noopener noreferrer" className="ml-auto text-[11px] font-semibold text-brand-bright hover:underline">
            Provider docs →
          </Link>
        </div>

        <ul className="space-y-1.5 border-t border-white/[0.06] pt-3 text-[11px] leading-relaxed text-slate-500">
          {meta.notes.map((note) => (
            <li key={note} className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-slate-600" /> {note}
            </li>
          ))}
        </ul>
      </form>
    </section>
  );
}

function CopyButton({ value }: { value: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value).catch(() => {});
      }}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-brand/40 hover:text-white"
    >
      <Copy className="h-3 w-3" /> Copy
    </button>
  );
}
