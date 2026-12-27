"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export type LiveChatConfig = {
  provider: string;
  showPublic: boolean;
  showApp: boolean;
  ids: Record<string, string>;
  customCode: string;
};

declare global {
  interface Window {
    Tawk_API?: Record<string, unknown>;
    $crisp?: unknown[];
    CRISP_WEBSITE_ID?: string;
    intercomSettings?: Record<string, unknown>;
    __lc?: Record<string, unknown>;
    _smartsupp?: Record<string, unknown>;
    __liveChatLoaded?: boolean;
  }
}

function loadScript(src: string, id: string, async = true): void {
  if (document.getElementById(id)) return;
  const el = document.createElement("script");
  el.id = id;
  el.async = async;
  el.src = src;
  document.head.appendChild(el);
}

function runCustomCode(code: string): void {
  if (document.getElementById("rc-live-chat-custom")) return;
  const container = document.createElement("div");
  container.id = "rc-live-chat-custom";
  container.style.display = "none";
  const template = document.createElement("template");
  template.innerHTML = code;
  // Re-create scripts so the browser executes them when appended.
  template.content.querySelectorAll("script").forEach((old) => {
    const script = document.createElement("script");
    for (const attr of Array.from(old.attributes)) script.setAttribute(attr.name, attr.value);
    script.text = old.textContent || "";
    old.replaceWith(script);
  });
  container.appendChild(template.content);
  document.body.appendChild(container);
}

export function LiveChatLoader({ config }: { config: LiveChatConfig }) {
  const pathname = usePathname() || "/";
  const isApp = pathname.startsWith("/app");
  const isAdmin = pathname.startsWith("/admin");
  const shouldShow = !isAdmin && (isApp ? config.showApp : config.showPublic);

  useEffect(() => {
    if (!shouldShow) return;
    if (window.__liveChatLoaded) return;
    window.__liveChatLoaded = true;

    const { provider, ids } = config;

    if (provider === "tawkto") {
      const property = ids.live_chat_tawk_property;
      const widget = ids.live_chat_tawk_widget || "default";
      if (!property) return;
      window.Tawk_API = window.Tawk_API || {};
      window.Tawk_API.Tawk_LoadStart = new Date();
      loadScript(`https://embed.tawk.to/${encodeURIComponent(property)}/${encodeURIComponent(widget)}`, "rc-live-chat-tawk");
      return;
    }

    if (provider === "crisp") {
      const id = ids.live_chat_crisp_id;
      if (!id) return;
      window.$crisp = [];
      window.CRISP_WEBSITE_ID = id;
      loadScript("https://client.crisp.chat/l.js", "rc-live-chat-crisp");
      return;
    }

    if (provider === "intercom") {
      const id = ids.live_chat_intercom_id;
      if (!id) return;
      window.intercomSettings = { api_base: "https://api-iam.intercom.io", app_id: id };
      loadScript(`https://widget.intercom.io/widget/${encodeURIComponent(id)}`, "rc-live-chat-intercom");
      return;
    }

    if (provider === "tidio") {
      const key = ids.live_chat_tidio_id;
      if (!key) return;
      loadScript(`https://code.tidio.co/${encodeURIComponent(key)}.js`, "rc-live-chat-tidio");
      return;
    }

    if (provider === "livechat") {
      const license = ids.live_chat_livechat_license;
      if (!license) return;
      window.__lc = window.__lc || {};
      window.__lc.license = Number(license) || license;
      loadScript("https://cdn.livechatinc.com/tracking.js", "rc-live-chat-livechat");
      return;
    }

    if (provider === "smartsupp") {
      const key = ids.live_chat_smartsupp_key;
      if (!key) return;
      window._smartsupp = window._smartsupp || {};
      window._smartsupp.key = key;
      loadScript("https://www.smartsuppchat.com/loader.js", "rc-live-chat-smartsupp");
      return;
    }

    if (provider === "custom") {
      runCustomCode(config.customCode || "");
    }
  }, [shouldShow, config]);

  return null;
}
