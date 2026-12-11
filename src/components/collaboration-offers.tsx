"use client";

import { useCallback, useEffect, useState } from "react";

type OfferEvent = {
  id: string;
  action: string;
  actorId: string | null;
  message: string | null;
  createdAt: string;
  metadata: Record<string, unknown> | null;
};

const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50";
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

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/collaborations/${collaborationId}/offers`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load offers.");
    setOffers(data.offers || []);
    setCurrentUserId(data.currentUserId || "");
    setStatus(data.status || "");
  }, [collaborationId]);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try { if (alive) await refresh(); }
      catch (cause) { if (alive) setError(cause instanceof Error ? cause.message : "Unable to load offers."); }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3500);
    return () => { alive = false; window.clearInterval(timer); };
  }, [refresh]);

  const latestProposal = [...offers].reverse().find(event => event.action === "OFFER_PROPOSED");
  const latestAccepted = latestProposal && offers.some(event => event.action === "OFFER_ACCEPTED" && (event.metadata as Record<string, unknown> | null)?.proposalId === latestProposal.id);
  const latestDeclined = latestProposal && offers.some(event => event.action === "OFFER_DECLINED" && (event.metadata as Record<string, unknown> | null)?.proposalId === latestProposal.id);
  const latestSuperseded = latestProposal && offers.some(event => event.action === "OFFER_SUPERSEDED" && (event.metadata as Record<string, unknown> | null)?.proposalId === latestProposal.id);
  const proposal = latestProposal?.metadata || null;
  const canNegotiate = ["PENDING_START", "NEGOTIATING"].includes(status);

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

  const money = (value: unknown) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));

  return (
    <section className="rounded-2xl rounded-bl-md border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-[11px] font-semibold uppercase tracking-wide text-rose-600">Build a deal</p><h3 className="mt-1 text-sm font-semibold text-slate-950">Choose the collaboration terms</h3><p className="mt-1 text-xs text-slate-500">Select each option below. Your choices will be sent as an offer in this chat.</p></div>
        {canNegotiate && <button type="button" onClick={() => setExpanded(value => !value)} className="rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600">{expanded ? "Close" : latestProposal ? "Counteroffer" : "Make an offer"}</button>}
      </div>

      {proposal && !latestSuperseded && (
        <div className="mt-4 rounded-2xl rounded-tl-md border border-slate-200 bg-[#f8f8fb] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-700">Offer from {String(proposal.proposedByName || "the other party")}</span><span className="text-xs text-slate-500">{latestAccepted ? "Accepted by both" : latestDeclined ? "Declined" : "Awaiting response"}</span></div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950">{money(proposal.amount)} <span className="text-xs font-medium text-slate-500">for this collaboration</span></p>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><p className="text-xs text-slate-500">Scope</p><p className="mt-1 text-slate-800">{String(proposal.scope || "")}</p></div>
            <div><p className="text-xs text-slate-500">Deliverables</p><p className="mt-1 text-slate-800">{String(proposal.deliverables || "")}</p></div>
            <div><p className="text-xs text-slate-500">Deadline</p><p className="mt-1 text-slate-800">{proposal.deadline ? new Date(String(proposal.deadline)).toLocaleDateString("en-IN") : "Flexible / to be agreed"}</p></div>
            <div><p className="text-xs text-slate-500">Revisions</p><p className="mt-1 text-slate-800">{String(proposal.revisions ?? 0)}</p></div>
            <div className="sm:col-span-2"><p className="text-xs text-slate-500">Usage rights</p><p className="mt-1 text-slate-800">{String(proposal.usageRights || "")}</p></div>
          </div>
          {!latestAccepted && !latestDeclined && !latestSuperseded && latestProposal && latestProposal.actorId !== currentUserId && canNegotiate && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
              <button type="button" disabled={busy} onClick={() => void act({ action: "ACCEPT", proposalId: latestProposal.id }, "Offer accepted. Buildin will review the agreement next.")} className="rounded-full bg-rose-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Accept offer</button>
              <button type="button" disabled={busy} onClick={() => void act({ action: "DECLINE", proposalId: latestProposal.id }, "Offer declined.")} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Decline</button>
            </div>
          )}
        </div>
      )}

      {status === "AGREEMENT_PENDING" && <div className="mt-4 rounded-xl bg-emerald-50 px-3 py-3 text-center"><p className="text-sm font-semibold text-emerald-800">✓ Deal agreed by both parties</p><p className="mt-1 text-xs text-emerald-700">This negotiation is complete. Buildin will review the terms and prepare the agreement.</p></div>}
      {status === "AWAITING_PAYMENT" && <div className="mt-4 rounded-xl bg-amber-50 px-3 py-3 text-center"><p className="text-sm font-semibold text-amber-900">Agreement accepted</p><p className="mt-1 text-xs text-amber-800">Next message: Buildin will confirm payment and activation.</p></div>}
      {status === "ACTIVE" && <div className="mt-4 rounded-xl bg-emerald-50 px-3 py-3 text-center"><p className="text-sm font-semibold text-emerald-800">✓ Collaboration is now active</p><p className="mt-1 text-xs text-emerald-700">The agreed deal is confirmed. Your campaign execution updates will continue here.</p></div>}

      {expanded && canNegotiate && (
        <form className="mt-4 grid gap-3 rounded-2xl border border-rose-100 bg-rose-50/40 p-4 sm:grid-cols-2" onSubmit={event => {
          event.preventDefault();
          const days = Number(deadlineDays);
          void act({ action: "PROPOSE", amount: Number(amount), scope, deliverables, deadlineDays: days, revisions: Number(revisions), usageRights }, "Offer sent to the other party.");
        }}>
          <label className="text-xs font-semibold text-slate-700">Compensation (INR)<select value={amount} onChange={event => setAmount(event.target.value)} className={field + " mt-1 bg-white"}>{AMOUNTS.map(value => <option key={value} value={value}>{money(value)}</option>)}</select></label>
          <label className="text-sm font-medium text-slate-700">Scope<select value={scope} onChange={event => setScope(event.target.value)} className={field + " mt-1"}>{SCOPES.map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Deliverables<select value={deliverables} onChange={event => setDeliverables(event.target.value)} className={field + " mt-1"}>{DELIVERABLES.map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="text-sm font-medium text-slate-700">Delivery timeline<select value={deadlineDays} onChange={event => setDeadlineDays(event.target.value)} className={field + " mt-1"}>{DEADLINES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label className="text-sm font-medium text-slate-700">Included revisions<select value={revisions} onChange={event => setRevisions(event.target.value)} className={field + " mt-1"}><option value="0">No revisions</option><option value="1">1 revision</option><option value="2">2 revisions</option></select></label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Usage rights<select value={usageRights} onChange={event => setUsageRights(event.target.value)} className={field + " mt-1"}>{RIGHTS.map(value => <option key={value}>{value}</option>)}</select></label>
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setExpanded(false)} className="rounded-full border border-slate-300 px-4 py-2 text-sm">Cancel</button><button disabled={busy} className="rounded-full bg-rose-500 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Sending…" : "Send offer"}</button></div>
        </form>
      )}

      {offers.length > 1 && <details className="mt-4"><summary className="cursor-pointer text-sm font-medium text-slate-600">Negotiation history ({offers.length} events)</summary><div className="mt-3 space-y-2">{offers.map(event => <div key={event.id} className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><span className="font-semibold text-slate-800">{event.action.replaceAll("_", " ")}</span> · {new Date(event.createdAt).toLocaleString("en-IN")}</div>)}</div></details>}
      {(error || notice) && <p role="status" className={`mt-3 text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>{error || notice}</p>}
    </section>
  );
}
