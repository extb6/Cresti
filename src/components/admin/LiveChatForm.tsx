"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import { saveLiveChatAction, type IntegrationState } from "@/app/actions/integrations";

type ProviderOption = {
  id: string;
  name: string;
  hint: string;
  fields: { key: string; label: string; placeholder: string; hint?: string }[];
};

const PROVIDERS: ProviderOption[] = [
  { id: "none", name: "None", hint: "No chat widget is loaded.", fields: [] },
  {
    id: "tawkto",
    name: "Tawk.to",
    hint: "Free live chat. Find the property and widget IDs in your Tawk.to dashboard URL.",
    fields: [
      { key: "live_chat_tawk_property", label: "Property ID", placeholder: "5f1a2b3c4d5e6f7a8b9c0d1e" },
      { key: "live_chat_tawk_widget", label: "Widget ID", placeholder: "default" },
    ],
  },
  {
    id: "crisp",
    name: "Crisp",
    hint: "Website ID from Crisp → Settings → Website Settings → General.",
    fields: [{ key: "live_chat_crisp_id", label: "Website ID", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" }],
  },
  {
    id: "intercom",
    name: "Intercom",
    hint: "App ID from Intercom → Settings → General → App ID.",
    fields: [{ key: "live_chat_intercom_id", label: "App ID", placeholder: "abc123xy" }],
  },
  {
    id: "tidio",
    name: "Tidio",
    hint: "Public key from Tidio → Settings → Channels → Live Chat → Installation.",
    fields: [{ key: "live_chat_tidio_id", label: "Public key", placeholder: "abc123xyz..." }],
  },
  {
    id: "livechat",
    name: "LiveChat",
    hint: "License number from LiveChat → Settings → Installation.",
    fields: [{ key: "live_chat_livechat_license", label: "License number", placeholder: "12345678" }],
  },
  {
    id: "smartsupp",
    name: "Smartsupp",
    hint: "Key from Smartsupp → Settings → Chat box → Installation.",
    fields: [{ key: "live_chat_smartsupp_key", label: "Smartsupp key", placeholder: "abc123def456" }],
  },
  {
    id: "custom",
    name: "Custom embed code",
    hint: "Paste any third-party chat widget embed code (script/iframe).",
    fields: [],
  },
];

export function LiveChatForm({ settings }: { settings: Record<string, string> }) {
  const [state, action, pending] = useActionState<IntegrationState, FormData>(saveLiveChatAction, {});
  const [enabled, setEnabled] = useState(settings.live_chat_enabled === "true");
  const [provider, setProvider] = useState(settings.live_chat_provider || "none");
  const active = PROVIDERS.find((p) => p.id === provider) ?? PROVIDERS[0];

  return (
    <form action={action} className="space-y-5">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-black/25 px-4 py-3.5">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
          <input
            type="checkbox"
            name="live_chat_enabled"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 accent-[#10d98c]"
          />
          <span className="font-semibold">Enable live chat widget</span>
        </label>
        <span className={`badge ml-auto ${enabled ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime" : "border-white/10 bg-white/5 text-slate-400"}`}>
          {enabled ? "Active" : "Hidden"}
        </span>
      </div>

      <label className="block sm:max-w-sm">
        <span className="label">Chat provider</span>
        <select
          name="live_chat_provider"
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="input"
        >
          {PROVIDERS.map((p) => (
            <option key={p.id} value={p.id} className="bg-ink-900">{p.name}</option>
          ))}
        </select>
        <span className="mt-1.5 block text-[11px] leading-relaxed text-slate-500">{active.hint}</span>
      </label>

      {active.fields.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {active.fields.map((f) => (
            <label key={f.key} className="block">
              <span className="label">{f.label}</span>
              <input
                name={f.key}
                defaultValue={settings[f.key] || ""}
                placeholder={f.placeholder}
                className="input font-mono text-xs"
                autoComplete="off"
              />
              {f.hint && <span className="mt-1 block text-[10px] text-slate-500">{f.hint}</span>}
            </label>
          ))}
        </div>
      )}

      {provider === "custom" && (
        <label className="block">
          <span className="label">Embed code / script</span>
          <textarea
            name="live_chat_widget_code"
            rows={6}
            defaultValue={settings.live_chat_widget_code || ""}
            placeholder={'<script src="https://..."></script>'}
            className="input min-h-[130px] font-mono text-xs leading-relaxed"
          />
          <span className="mt-1.5 block text-[11px] text-slate-500">
            Injected on every page where the widget is enabled. Only paste code from a provider you trust.
          </span>
        </label>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-xs text-slate-300">
          <input
            type="checkbox"
            name="live_chat_show_public"
            defaultChecked={settings.live_chat_show_public !== "false"}
            className="h-4 w-4 accent-[#10d98c]"
          />
          Show on the public website
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-xs text-slate-300">
          <input
            type="checkbox"
            name="live_chat_show_app"
            defaultChecked={settings.live_chat_show_app !== "false"}
            className="h-4 w-4 accent-[#10d98c]"
          />
          Show on the user dashboard
        </label>
      </div>

      {state.error && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
        </p>
      )}
      {state.success && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-lime/30 bg-neon-lime/10 px-3 py-2 text-xs text-neon-lime">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.success}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn-primary px-5 py-2.5 text-sm">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {pending ? "Saving…" : "Save live chat settings"}
      </button>
    </form>
  );
}
