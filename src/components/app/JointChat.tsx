"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, Send, ShieldAlert } from "lucide-react";
import type { JointMessage } from "@/lib/joint";

function timeLabel(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

export function JointChat({
  jointId,
  meId,
  initialMessages,
}: {
  jointId: number;
  meId: number;
  initialMessages: JointMessage[];
}) {
  const [messages, setMessages] = useState<JointMessage[]>(initialMessages);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [closed, setClosed] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef<number>(initialMessages.length ? initialMessages[initialMessages.length - 1].id : 0);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, []);

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/joint/${jointId}/messages?after=${lastIdRef.current}`, { cache: "no-store" });
      if (res.status === 403) {
        setClosed(true);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { messages?: JointMessage[] };
      if (Array.isArray(data.messages) && data.messages.length > 0) {
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          const fresh = data.messages!.filter((m) => !seen.has(m.id));
          if (fresh.length === 0) return prev;
          lastIdRef.current = Math.max(lastIdRef.current, ...fresh.map((m) => m.id));
          return [...prev, ...fresh];
        });
      }
    } catch {
      /* keep last snapshot */
    }
  }, [jointId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, scrollToBottom]);

  useEffect(() => {
    const id = setInterval(poll, 3000);
    return () => clearInterval(id);
  }, [poll]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending || closed) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch(`/api/joint/${jointId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = (await res.json()) as { message?: JointMessage; error?: string };
      if (res.status === 403) {
        setClosed(true);
        return;
      }
      if (!res.ok || !data.message) {
        setError(data.error || "Could not send your message.");
        return;
      }
      const msg = data.message;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      lastIdRef.current = Math.max(lastIdRef.current, msg.id);
      setText("");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="neon-card flex h-[min(70vh,640px)] flex-col p-0">
      {closed && (
        <div className="flex items-start gap-2 border-b border-neon-red/25 bg-neon-red/[0.08] px-4 py-3 text-xs text-neon-red">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          This joint account has been disconnected. The member chat is no longer available.
        </div>
      )}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-slate-300">No messages yet</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              Say hello to your joint account members. Messages are visible only to active members of this joint account.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.user_id === meId;
            return (
              <div key={m.id} className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                {!mine && (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/25 text-[10px] font-bold text-white">
                    {m.avatar ? <img src={m.avatar} alt="" className="h-full w-full object-cover" /> : m.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className={`max-w-[78%] ${mine ? "items-end" : "items-start"}`}>
                  {!mine && <p className="mb-1 px-1 text-[10px] text-slate-500">{m.name} · @{m.username}</p>}
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      mine
                        ? "rounded-br-md bg-gradient-to-br from-brand to-brand-cyan text-white"
                        : "rounded-bl-md border border-white/[0.07] bg-white/[0.04] text-slate-200"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  </div>
                  <p className={`mt-1 px-1 text-[10px] text-slate-600 ${mine ? "text-right" : ""}`}>{timeLabel(m.created_at)}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={send} className="border-t border-white/[0.07] p-3">
        {error && (
          <p className="mb-2 flex items-center gap-2 text-[11px] text-neon-red">
            <AlertCircle className="h-3.5 w-3.5" /> {error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(e);
              }
            }}
            rows={1}
            maxLength={1000}
            disabled={closed}
            placeholder={closed ? "Chat unavailable" : "Write a message…"}
            className="input max-h-32 min-h-[42px] flex-1 resize-y py-2.5 text-sm disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={sending || closed || !text.trim()}
            className="btn-primary h-[42px] shrink-0 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-40"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
