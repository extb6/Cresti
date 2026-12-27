import { LiveChatLoader } from "./LiveChatLoader";

export function LiveChatWidget({ settings }: { settings: Record<string, string> }) {
  if (settings.live_chat_enabled !== "true") return null;
  const provider = settings.live_chat_provider || "none";
  if (provider === "none") return null;
  if (provider === "custom" && !(settings.live_chat_widget_code || "").trim()) return null;

  return (
    <LiveChatLoader
      config={{
        provider,
        showPublic: settings.live_chat_show_public !== "false",
        showApp: settings.live_chat_show_app !== "false",
        ids: {
          live_chat_tawk_property: settings.live_chat_tawk_property || "",
          live_chat_tawk_widget: settings.live_chat_tawk_widget || "",
          live_chat_crisp_id: settings.live_chat_crisp_id || "",
          live_chat_intercom_id: settings.live_chat_intercom_id || "",
          live_chat_tidio_id: settings.live_chat_tidio_id || "",
          live_chat_livechat_license: settings.live_chat_livechat_license || "",
          live_chat_smartsupp_key: settings.live_chat_smartsupp_key || "",
        },
        customCode: settings.live_chat_widget_code || "",
      }}
    />
  );
}
