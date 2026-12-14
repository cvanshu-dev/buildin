"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CollaborationOffers } from "@/components/collaboration-offers";

type Message = {
  id: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  senderId: string;
  sender: { id: string; name: string };
  attachments?: { id: string; fileName: string; url: string; resourceType: string; bytes: number }[];
};

const QUICK_REPLIES = [
  { group: "General", label: "I'm interested", body: "I'm interested in this collaboration. Let's discuss the available terms." },
  { group: "General", label: "Please clarify", body: "Could you clarify the campaign expectations before we finalise the terms?" },
  { group: "Pricing", label: "Discuss compensation", body: "I'd like to discuss the compensation for this collaboration." },
  { group: "Deliverables", label: "Adjust deliverables", body: "I'd like to discuss the deliverables included in this collaboration." },
  { group: "Timeline", label: "Change timeline", body: "Can we discuss a different delivery timeline?" },
  { group: "Revisions", label: "Discuss revisions", body: "Can we clarify the number of revisions included?" },
  { group: "Usage rights", label: "Clarify usage rights", body: "I'd like to clarify the content usage rights for this collaboration." },
  { group: "General", label: "Need Buildin help", body: "I'd like a Buildin campaign manager to help us clarify this point." },
] as const;

export function CollaborationMessages({ collaborationId, disabled = false }: { collaborationId: string; disabled?: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [negotiationClosed, setNegotiationClosed] = useState(disabled);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeGroup, setActiveGroup] = useState("General");
  const bottomRef = useRef<HTMLDivElement>(null);
  const firstLoad = useRef(true);
  const refreshInFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    try {
      const response = await fetch(`/api/collaborations/${collaborationId}/messages?limit=60`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load messages.");
      setCurrentUserId(data.currentUserId);
      setNegotiationClosed(!["PENDING_START", "NEGOTIATING"].includes(data.status));
      setMessages((current: Message[]) => {
        const incoming = data.messages as Message[];
        return current.length === incoming.length && current.every((item, index) => item.id === incoming[index]?.id && item.readAt === incoming[index]?.readAt) ? current : incoming;
      });
      setUnreadCount(data.unreadCount);
      setLoading(false);
      if (firstLoad.current) {
        firstLoad.current = false;
        requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "auto" }));
      }
      setError("");
    } finally {
      refreshInFlight.current = false;
    }
  }, [collaborationId]);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try { if (alive) await refresh(); }
      catch (cause) { if (alive) setError(cause instanceof Error ? cause.message : "Unable to load messages."); }
    };
    void poll();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, 4000);
    const onFocus = () => void poll();
    const onVisibility = () => { if (document.visibilityState === "visible") void poll(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function sendQuickReply(body: string) {
    if (sending || disabled || negotiationClosed) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`/api/collaborations/${collaborationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Message could not be sent.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Message could not be sent.");
    } finally {
      setSending(false);
    }
  }

  const groups = [...new Set(QUICK_REPLIES.map(reply => reply.group))];
  const visibleReplies = QUICK_REPLIES.filter(reply => reply.group === activeGroup);
  const otherParticipantName = messages.find(message => message.senderId !== currentUserId)?.sender.name || "Brand / Creator";
  const participantInitial = otherParticipantName.trim().charAt(0).toUpperCase() || "B";

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-rose-500 text-sm font-bold text-white">{participantInitial}</div>
        <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold text-slate-950">{otherParticipantName}</h2><p className="mt-0.5 text-xs text-slate-500">Collaboration negotiation</p></div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">{unreadCount ? `${unreadCount} unread` : "Live chat"}</span>
      </div>

      <div className="max-h-[min(58vh,620px)] min-h-[300px] space-y-4 overflow-y-auto bg-[#f7f7fa] px-3 py-5 sm:px-5" aria-live="polite" aria-relevant="additions text">
        {loading && <p className="py-8 text-center text-sm text-slate-500">Loading conversation…</p>}
        {!loading && messages.length === 0 && <div className="flex justify-start"><div className="max-w-[90%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 shadow-sm"><p className="text-sm font-medium text-slate-800">Hi! What would you like to discuss about this collaboration?</p><p className="mt-1 text-[11px] text-slate-400">Choose one of the options below.</p></div></div>}
        {messages.map(message => {
          const own = message.senderId === currentUserId;
          return (
            <article key={message.id} className={`flex ${own ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[90%] rounded-[22px] px-4 py-3 sm:max-w-[75%] ${own ? "rounded-br-md bg-gradient-to-br from-blue-600 to-indigo-600 text-white" : "rounded-bl-md border border-slate-200/80 bg-white text-slate-900 shadow-sm"}`}>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <strong className={`text-xs ${own ? "text-blue-100" : "text-slate-700"}`}>{own ? "You" : message.sender.name}</strong>
                  <time className={`text-[10px] ${own ? "text-blue-100" : "text-slate-400"}`}>{new Date(message.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
                </div>
                <p className={`mt-2 whitespace-pre-wrap break-words text-sm leading-6 ${own ? "text-white" : "text-slate-700"}`}>{message.body}</p>
                {!!message.attachments?.length && <p className="mt-2 text-xs opacity-70">An attachment was shared in an earlier message.</p>}
                {own && <p className="mt-1 text-right text-[10px] text-blue-100">{message.readAt ? "Read" : "Sent"}</p>}
              </div>
            </article>
          );
        })}
        <div className="flex justify-start"><div className="w-full max-w-[95%] sm:max-w-[88%]">
          <div className="mb-3 max-w-[95%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <p className="text-sm font-medium text-slate-800">Would you like to make or respond to an offer?</p>
            <p className="mt-1 text-[11px] text-slate-400">Choose a structured offer. No long forms or free-text negotiation.</p>
          </div>
          <CollaborationOffers collaborationId={collaborationId} />
        </div></div>
        <div className="flex justify-start"><div className="w-full max-w-[95%] rounded-2xl rounded-bl-md border border-slate-200 bg-white p-3 shadow-sm sm:max-w-[88%]">
          <p className="mb-2 text-sm font-medium text-slate-800">What would you like to discuss?</p>
          <div className="mb-2 flex gap-2 overflow-x-auto pb-1">{groups.map(group => <button key={group} type="button" onClick={() => setActiveGroup(group)} className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${activeGroup === group ? "bg-rose-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{group}</button>)}</div>
          <div className="flex flex-wrap gap-2">{visibleReplies.map(reply => <button key={reply.label} type="button" disabled={disabled || negotiationClosed || sending} onClick={() => void sendQuickReply(reply.body)} className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50">{reply.label}</button>)}</div>
          {(disabled || negotiationClosed) && <p className="mt-3 text-xs text-slate-500">Negotiation has ended. Your agreement and next steps will appear in this conversation.</p>}
        </div></div>
        <div ref={bottomRef} />
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <p className="border-t border-slate-100 px-4 py-2.5 text-center text-[10px] text-slate-400">For everyone’s protection, negotiation uses approved replies and structured deal terms.</p>
    </section>
  );
}
