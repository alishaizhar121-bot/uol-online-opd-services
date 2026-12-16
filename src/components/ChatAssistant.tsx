"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  MessageSquare,
  PhoneCall,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function ChatAssistant() {
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const nextMessages: Message[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              data.error ||
              (lang === "ur"
                ? "معذرت، اس وقت اسسٹنٹ دستیاب نہیں ہے۔"
                : "Sorry, the assistant is currently unavailable."),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.reply },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            lang === "ur"
              ? "نیٹ ورک خرابی کی وجہ سے جواب موصول نہیں ہو سکا۔"
              : "Network error while contacting the OPD assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 end-5 z-50 print:hidden">
      {open && (
        <div className="mb-3 flex h-[480px] w-[calc(100vw-2.5rem)] sm:w-96 flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-emerald-800 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-emerald-800">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">
                  {t.chatTitle}
                </div>
                <div className="text-[11px] text-emerald-100">
                  {t.chatSubtitle}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-emerald-100 hover:bg-emerald-700 hover:text-white cursor-pointer"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Emergency & No-Diagnosis Notice */}
          <div className="flex items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-50 px-3.5 py-2 text-[11px] text-emerald-900">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>{t.chatDisclaimer}</span>
            </span>
            <a
              href="tel:1122"
              className="inline-flex shrink-0 items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-red-700"
              dir="ltr"
            >
              <PhoneCall className="h-3 w-3" />
              1122
            </a>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/50 p-3.5 text-sm">
            {messages.length === 0 && (
              <div className="rounded-xl border border-emerald-100 bg-white p-3.5 text-xs text-slate-700 leading-relaxed">
                {t.chatWelcome}
              </div>
            )}

            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-emerald-700 text-white"
                      : "border border-emerald-100 bg-white text-slate-800"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-emerald-100 bg-white px-3.5 py-2 text-xs text-slate-500">
                  {t.chatThinking}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={sendMessage}
            className="flex items-center gap-2 border-t border-emerald-100 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.chatPlaceholder}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white transition hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-full border border-emerald-600 bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-800 cursor-pointer"
        aria-label={t.chatLauncher}
      >
        {open ? (
          <X className="h-5 w-5" />
        ) : (
          <MessageSquare className="h-5 w-5" />
        )}
        <span>{t.chatLauncher}</span>
      </button>
    </div>
  );
}
