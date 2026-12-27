import { MessageCircle, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { LiveChatForm } from "@/components/admin/LiveChatForm";

export const metadata = { title: "Admin · Live Chat" };
export const dynamic = "force-dynamic";

const PROVIDER_NAMES: Record<string, string> = {
  none: "None",
  tawkto: "Tawk.to",
  crisp: "Crisp",
  intercom: "Intercom",
  tidio: "Tidio",
  livechat: "LiveChat",
  smartsupp: "Smartsupp",
  custom: "Custom embed code",
};

export default async function AdminLiveChatPage() {
  await requireAdmin();
  const settings = await getSettings();
  const enabled = settings.live_chat_enabled === "true";
  const provider = settings.live_chat_provider || "none";
  const configured = enabled && provider !== "none";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="neon-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Widget status</p>
          <p className={`mt-2 flex items-center gap-2 text-lg font-bold ${configured ? "text-neon-lime" : "text-slate-300"}`}>
            <MessageCircle className="h-5 w-5" /> {configured ? "Live" : enabled ? "Needs setup" : "Off"}
          </p>
        </div>
        <div className="neon-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Provider</p>
          <p className="mt-2 text-lg font-bold text-white">{PROVIDER_NAMES[provider] || provider}</p>
        </div>
        <div className="neon-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Visible on</p>
          <p className="mt-2 text-xs font-semibold text-slate-200">
            {settings.live_chat_show_public !== "false" ? "Public site" : ""}
            {settings.live_chat_show_public !== "false" && settings.live_chat_show_app !== "false" ? " · " : ""}
            {settings.live_chat_show_app !== "false" ? "User dashboard" : ""}
            {settings.live_chat_show_public === "false" && settings.live_chat_show_app === "false" ? "Nowhere" : ""}
          </p>
        </div>
      </div>

      <section className="neon-card max-w-4xl">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <MessageCircle className="h-4 w-4 text-brand-bright" /> Connect a live chat widget
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Pick a provider, paste its ID or embed code, and switch the widget on. The chat bubble appears on the public website
          and/or the user dashboard depending on the visibility toggles below. No code changes or redeploys are needed.
        </p>
        <div className="mt-5">
          <LiveChatForm settings={settings} />
        </div>
      </section>

      <section className="neon-card max-w-4xl">
        <h2 className="text-sm font-semibold text-white">Where to find your IDs</h2>
        <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-400">
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-lime" /> <span><strong className="text-slate-200">Tawk.to:</strong> Dashboard → Administration → Chat Widget; the Property ID and Widget ID are in the widget URL.</span></li>
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-lime" /> <span><strong className="text-slate-200">Crisp:</strong> Settings → Website Settings → General → Website ID.</span></li>
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-lime" /> <span><strong className="text-slate-200">Intercom:</strong> Settings → General → App ID.</span></li>
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-lime" /> <span><strong className="text-slate-200">Tidio:</strong> Settings → Channels → Live Chat → Installation → Public key.</span></li>
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-lime" /> <span><strong className="text-slate-200">LiveChat:</strong> Settings → Installation → License number.</span></li>
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-lime" /> <span><strong className="text-slate-200">Smartsupp:</strong> Settings → Chat box → Installation → Key.</span></li>
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-lime" /> <span><strong className="text-slate-200">Custom:</strong> paste the full embed snippet from any other chat provider.</span></li>
        </ul>
      </section>
    </div>
  );
}
