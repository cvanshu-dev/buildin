"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type OfferEvent = {
  id: string;
  action: string;
  actorId: string | null;
  message: string | null;
  createdAt: string;
  metadata: Record<string, unknown> | null;
};

const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-500 focus:ring-4 focus:ring-slate-50";
const AMOUNTS = [1000, 2500, 5000, 10000, 15000, 25000, 50000, 100000];
const SCOPES = ["Instagram Reel", "Instagram Reel + 3 Stories", "YouTube integration", "Dedicated YouTube video", "Instagram + YouTube package"];
const DELIVERABLES = ["1 short-form video", "1 Reel + 3 Stories", "2 Reels", "1 YouTube integration", "1 dedicated YouTube video", "1 Reel + 1 YouTube integration"];
const RIGHTS = ["Organic posting only", "Organic + paid ads for 30 days", "Organic + paid ads for 90 days", "Organic + paid ads for 6 months"];
const DEADLINES = [{ value: "0", label: "Flexible / to be agreed" }, { value: "7", label: "Within 7 days" }, { value: "14", label: "Within 14 days" }, { value: "21", label: "Within 21 days" }, { value: "30", label: "Within 30 days" }];

export function CollaborationOffers({ collaborationId }: { collaborationId: string }) {
  const [offers, setOffers] = useState<OfferEvent[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [status, setStatus] = useState("");
  const [amount, setAmount] = useState("10000");
  const [scope, setScope] = useState(SCOPES[0]);
  const [deliverables, setDeliverables] = useState(DELIVERABLES[0]);
  const [deadlineDays, setDeadlineDays] = useState("14");
  const [revisions, setRevisions] = useState("1");
  const [usageRights, setUsageRights] = useState(RIGHTS[0]);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const refreshInFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    try {
      const response = await fetch(`/api/collaborations/${collaborationId}/offers`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load offers.");
      setOffers((current: OfferEvent[]) => {
        const incoming = data.offers || [];
        return current.length === incoming.length && current.every((item, index) => item.id === incoming[index]?.id) ? current : incoming;
      });
      setCurrentUserId(data.currentUserId || "");
      setStatus(data.status || "");
    } finally {
      refreshInFlight.current = false;
    }
  }, [collaborationId]);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try { if (alive) await refresh(); }
      catch (cause) { if (alive) setError(cause instanceof Error ? cause.message : "Unable to load offers."); }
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

  const latestProposal = [...offers].reverse().find(event => event.action === "OFFER_PROPOSED");
  const latestProposalAccepted = latestProposal && offers.some(event => event.action === "OFFER_ACCEPTED" && (event.metadata as Record<string, unknown> | null)?.proposalId === latestProposal.id);
  const latestProposalDeclined = latestProposal && offers.some(event => event.action === "OFFER_DECLINED" && (event.metadata as Record<string, unknown> | null)?.proposalId === latestProposal.id);
  const latestProposalSuperseded = latestProposal && offers.some(event => event.action === "OFFER_SUPERSEDED" && (event.metadata as Record<string, unknown> | null)?.proposalId === latestProposal.id);
  const canNegotiate = ["PENDING_START", "NEGOTIATING"].includes(status);
  const money = (value: unknown) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));

  async function act(payload: Record<string, unknown>, success: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/collaborations/${collaborationId}/offers`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Offer action failed.");
      setNotice(success);
      setExpanded(false);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Offer action failed.");
    } finally { setBusy(false); }
  }



  return (
    <div className="space-y-3">
      {offers.map(event => {
        const metadata = (event.metadata || {}) as Record<string, unknown>;
        const proposalEvent = event.action === "OFFER_PROPOSED";
        const responseEvent = ["OFFER_ACCEPTED", "OFFER_DECLINED", "OFFER_SUPERSEDED"].includes(event.action);
        const isLatest = latestProposal?.id === event.id;
        const isPending = isLatest && !latestProposalAccepted && !latestProposalDeclined && !latestProposalSuperseded;
        const offer = (proposalEvent ? metadata : metadata.offer || {}) as Record<string, unknown>;
        const mine = proposalEvent && metadata.proposedById === currentUserId;
        return (
          <div key={event.id} className={`flex ${proposalEvent && mine ? "justify-end" : "justify-start"}`}>
            {proposalEvent ? (
              <article className={`w-full max-w-[95%] rounded-2xl border p-4 shadow-sm sm:max-w-[88%] ${mine ? "rounded-br-md border-slate-200 bg-slate-50/70" : "rounded-bl-md border-slate-200 bg-white"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-700">{mine ? "You sent an offer" : `${String(metadata.proposedByName || "The other party")} sent an offer`}</p>
                  <time className="text-[10px] text-slate-400">{new Date(event.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950">{money(offer.amount)}</p>
                <div className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                  <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Scope</p><p className="mt-0.5 text-slate-800">{String(offer.scope || "Not specified")}</p></div>
                  <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Deliverables</p><p className="mt-0.5 text-slate-800">{String(offer.deliverables || "Not specified")}</p></div>
                  <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Delivery</p><p className="mt-0.5 text-slate-800">{offer.deadline ? new Date(String(offer.deadline)).toLocaleDateString("en-IN") : "Flexible"}</p></div>
                  <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Revisions</p><p className="mt-0.5 text-slate-800">{String(offer.revisions ?? 0)}</p></div>
                  <div className="sm:col-span-2"><p className="text-[10px] uppercase tracking-wide text-slate-400">Usage rights</p><p className="mt-0.5 text-slate-800">{String(offer.usageRights || "Not specified")}</p></div>
                </div>
                <p className="mt-3 text-[11px] font-medium text-slate-500">{isPending ? "Waiting for a response" : latestProposalAccepted && isLatest ? "Accepted" : latestProposalDeclined && isLatest ? "Declined" : latestProposalSuperseded && isLatest ? "Replaced by a newer offer" : "Previous offer"}</p>
                {isPending && !mine && canNegotiate && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                    <button type="button" disabled={busy} onClick={() => void act({ action: "ACCEPT", proposalId: event.id }, "Offer accepted by both parties.")} className="rounded-full bg-slate-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Accept offer</button>
                    <button type="button" disabled={busy} onClick={() => void act({ action: "DECLINE", proposalId: event.id }, "Offer declined.")} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Decline</button>
                  </div>
                )}
              </article>
            ) : responseEvent ? (
              <div className="max-w-[90%] rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <p className="text-sm font-semibold text-slate-800">{event.action === "OFFER_ACCEPTED" ? "✓ Deal accepted by both parties" : event.action === "OFFER_DECLINED" ? "Offer declined" : "A newer counteroffer replaced the previous offer"}</p>
                <p className="mt-1 text-xs text-slate-500">{event.action === "OFFER_ACCEPTED" ? "The negotiated terms are agreed. Buildin will review and prepare the agreement." : event.action === "OFFER_DECLINED" ? "The discussion can continue with a counteroffer." : "The previous proposal is no longer awaiting a response."}</p>
                <time className="mt-2 block text-[10px] text-slate-400">{new Date(event.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
              </div>
            ) : null}
          </div>
        );
      })}

      {status === "AWAITING_PAYMENT" && <div className="flex justify-center"><div className="max-w-[95%] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center"><p className="text-sm font-semibold text-slate-900">Agreement signed by both parties</p><p className="mt-1 text-xs text-slate-800">Buildin is verifying payment before campaign activation.</p></div></div>}
      {status === "ACTIVE" && <div className="flex justify-center"><div className="max-w-[95%] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center"><p className="text-sm font-semibold text-slate-900">✓ Campaign is now active</p><p className="mt-1 text-xs text-slate-800">Payment has been verified by Buildin. The collaboration is ready for execution.</p></div></div>}

      {canNegotiate && (
        <div className="flex justify-start">
          <div className="w-full max-w-[95%] rounded-2xl rounded-bl-md border border-slate-200 bg-white p-4 shadow-sm sm:max-w-[88%]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-sm font-semibold text-slate-900">Let’s put an offer together</p><p className="mt-1 text-xs text-slate-500">Choose the terms and send them as your next chat message.</p></div>
              <button type="button" onClick={() => setExpanded(value => !value)} className="rounded-full bg-slate-500 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700">{expanded ? "Close offer" : latestProposal ? "Make a counteroffer" : "Create offer"}</button>
            </div>
            {expanded && (
              <form className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2" onSubmit={event => {
                event.preventDefault();
                void act({ action: "PROPOSE", amount: Number(amount), scope, deliverables, deadlineDays: Number(deadlineDays), revisions: Number(revisions), usageRights }, "Offer sent to the other party.");
              }}>
                <label className="text-xs font-semibold text-slate-700">Compensation<select value={amount} onChange={event => setAmount(event.target.value)} className={field + " mt-1"}>{AMOUNTS.map(value => <option key={value} value={value}>{money(value)}</option>)}</select></label>
                <label className="text-xs font-semibold text-slate-700">Scope<select value={scope} onChange={event => setScope(event.target.value)} className={field + " mt-1"}>{SCOPES.map(value => <option key={value}>{value}</option>)}</select></label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Deliverables<select value={deliverables} onChange={event => setDeliverables(event.target.value)} className={field + " mt-1"}>{DELIVERABLES.map(value => <option key={value}>{value}</option>)}</select></label>
                <label className="text-xs font-semibold text-slate-700">Delivery timeline<select value={deadlineDays} onChange={event => setDeadlineDays(event.target.value)} className={field + " mt-1"}>{DEADLINES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                <label className="text-xs font-semibold text-slate-700">Included revisions<select value={revisions} onChange={event => setRevisions(event.target.value)} className={field + " mt-1"}><option value="0">No revisions</option><option value="1">1 revision</option><option value="2">2 revisions</option></select></label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Usage rights<select value={usageRights} onChange={event => setUsageRights(event.target.value)} className={field + " mt-1"}>{RIGHTS.map(value => <option key={value}>{value}</option>)}</select></label>
                <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setExpanded(false)} className="rounded-full border border-slate-300 px-4 py-2 text-xs">Cancel</button><button disabled={busy} className="rounded-full bg-slate-500 px-5 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Sending…" : "Send offer"}</button></div>
              </form>
            )}
          </div>
        </div>
      )}
      {(error || notice) && <div className="flex justify-center"><p role="status" className={`rounded-full px-3 py-2 text-xs ${error ? "bg-slate-50 text-slate-800" : "bg-slate-50 text-slate-800"}`}>{error || notice}</p></div>}
    </div>
  );

}