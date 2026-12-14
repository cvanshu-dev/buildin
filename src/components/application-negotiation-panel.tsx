"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, CalendarDays, Check, CheckCircle2, Clock3, ExternalLink, Layers3, MessageSquareText, Send, ShieldCheck, X } from "lucide-react";

type Offer = {
  id: string; version: number; proposedById: string; proposedByRole: string; amount: number;
  deliverables: string[]; deadline: string | null; revisions: number; usageRights: string | null;
  notes: string | null; status: string; respondedAt: string | null; createdAt: string;
};
type Creator = { name: string; image?: string | null; handle?: string | null; categories: string[]; platform?: string | null };
const money = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
const date = (value: string | null) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Flexible";
const dateTime = (value: string) => new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const field = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-600 focus:ring-4 focus:ring-slate-50";

export function ApplicationNegotiationPanel({ campaignId, applicationId, role, proposedRate, campaignDeliverables, creator, onChanged }: {
  campaignId: string; applicationId: string; role: "BRAND" | "CREATOR"; proposedRate: number | null;
  campaignDeliverables: string[]; creator: Creator; onChanged?: () => void;
}) {
  const router = useRouter();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [status, setStatus] = useState("");
  const [amount, setAmount] = useState(String(proposedRate ?? ""));
  const [deliverables, setDeliverables] = useState(campaignDeliverables.join("\n"));
  const [deadline, setDeadline] = useState("");
  const [revisions, setRevisions] = useState("1");
  const [usageRights, setUsageRights] = useState("Organic posting only");
  const [notes, setNotes] = useState("");
  const [composing, setComposing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");
  const refreshInFlight = useRef(false);
  const lastSnapshot = useRef("");
  const endpoint = `/api/campaigns/${campaignId}/applications/${applicationId}/negotiation`;

  const refresh = useCallback(async (silent = false) => {
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    try {
      const response = await fetch(`${endpoint}?_=${Date.now()}`, { cache: "no-store", credentials: "same-origin", headers: { "Cache-Control": "no-cache, no-store", Pragma: "no-cache" } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load negotiation.");
      const snapshot = JSON.stringify([data.offers || [], data.applicationStatus || "", data.currentUserId || ""]);
      if (snapshot !== lastSnapshot.current) {
        lastSnapshot.current = snapshot;
        setOffers(data.offers || []);
        setStatus(data.applicationStatus || "");
        setCurrentUserId(data.currentUserId || "");
      }
      if (!silent) setError("");
    } catch (cause) {
      if (!silent) setError(cause instanceof Error ? cause.message : "Unable to load negotiation.");
    } finally {
      refreshInFlight.current = false;
    }
  }, [endpoint]);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(true);
    }, 5000);
    const onFocus = () => void refresh(true);
    const onVisibility = () => { if (document.visibilityState === "visible") void refresh(true); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  const latest = offers[offers.length - 1] ?? null;
  const pending = latest?.status === "PENDING" ? latest : null;
  const waiting = Boolean(pending && pending.proposedById === currentUserId);
  const canRespond = Boolean(pending && pending.proposedById !== currentUserId);
  const closed = ["ACCEPTED", "REJECTED", "WITHDRAWN"].includes(status);
  const items = useMemo(() => deliverables.split("\n").map(x => x.trim()).filter(Boolean), [deliverables]);
  const currentAmount = latest?.amount ?? proposedRate;
  const currentDeliverables = latest?.deliverables ?? campaignDeliverables;

  async function submit(action: "PROPOSE" | "ACCEPT" | "DECLINE", offerId?: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const body = action === "PROPOSE" ? { action, amount: Number(amount), deliverables: items, deadline: deadline ? new Date(deadline + "T23:59:00").toISOString() : null, revisions: Number(revisions), usageRights, notes } : { action, offerId };
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Negotiation action failed.");
      setComposing(false);
      await refresh(); onChanged?.();
      if (action === "ACCEPT" && data.collaboration?.id) {
        router.push(role === "BRAND" ? `/dashboard/brand/collaborations/${data.collaboration.id}` : `/dashboard/creator/collaborations/${data.collaboration.id}`);
        return;
      }
      setNotice(action === "PROPOSE" ? "Counteroffer sent. The other party has been notified." : "Offer declined.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Negotiation action failed."); }
    finally { setBusy(false); }
  }

  function startCounter(offer?: Offer) {
    setAmount(String(offer?.amount ?? currentAmount ?? ""));
    setDeliverables((offer?.deliverables ?? currentDeliverables).join("\n"));
    setDeadline(offer?.deadline ? new Date(offer.deadline).toISOString().slice(0, 10) : "");
    setRevisions(String(offer?.revisions ?? 1)); setUsageRights(offer?.usageRights || "Organic posting only");
    setNotes(""); setComposing(true);
  }

  return <div className="space-y-6">
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:gap-4 sm:px-7 sm:py-6">
        <div className="grid size-[68px] shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-xl font-bold text-slate-500">
          {creator.image ? <img src={creator.image} alt="" className="h-full w-full object-cover"/> : creator.name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-[150px] flex-1">
          <p className="text-lg font-bold tracking-tight text-slate-950">{creator.name}</p>
          <p className="mt-0.5 text-sm text-slate-500">{creator.handle || "Creator profile"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {creator.categories.slice(0, 4).map(category => <span key={category} className="rounded-full bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700">{category}</span>)}
        </div>
        {creator.handle && <a href={creator.platform === "YOUTUBE" ? `https://www.youtube.com/@${creator.handle.replace(/^@/, "")}` : `https://www.instagram.com/${creator.handle.replace(/^@/, "")}/`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">View profile <ExternalLink size={15}/></a>}
      </div>
    </section>

    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm font-semibold text-slate-500">Current offer</p><p className="mt-1 break-words text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">{currentAmount == null ? "—" : money(currentAmount)}</p><p className="mt-1 text-sm text-slate-500">{latest ? `${latest.proposedByRole === "BRAND" ? "Brand" : "Creator"}'s proposal · v${latest.version}` : proposedRate != null ? "Creator's application proposal" : "No price proposed yet"}</p></div>
        <span className={"rounded-full px-3 py-1.5 text-xs font-bold " + (status === "NEGOTIATING" ? "bg-slate-50 text-slate-900" : status === "ACCEPTED" ? "bg-slate-50 text-slate-900" : "bg-slate-100 text-slate-600")}>{status === "NEGOTIATING" ? "Negotiation in progress" : status === "ACCEPTED" ? "Accepted" : status === "REJECTED" ? "Rejected" : status === "WITHDRAWN" ? "Withdrawn" : "Application review"}</span>
      </div>
      <div className="my-6 h-px bg-slate-100"/>
      <div className="grid gap-5 sm:grid-cols-3">
        <div className="flex gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-700"><Layers3 size={18}/></span><div><p className="text-xs text-slate-500">Deliverables</p><p className="mt-1 text-sm font-bold text-slate-900">{currentDeliverables.length ? currentDeliverables.join(", ") : "Not specified"}</p></div></div>
        <div className="flex gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-700"><CalendarDays size={18}/></span><div><p className="text-xs text-slate-500">Deadline</p><p className="mt-1 text-sm font-bold text-slate-900">{date(latest?.deadline ?? null)}</p></div></div>
        <div className="flex gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-700"><ShieldCheck size={18}/></span><div><p className="text-xs text-slate-500">Usage rights</p><p className="mt-1 text-sm font-bold text-slate-900">{latest?.usageRights || "Organic posting only"}</p></div></div>
      </div>
      {latest && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500"><span>{latest.revisions} revision{latest.revisions === 1 ? "" : "s"} included</span>{latest.notes && <span className="inline-flex items-center gap-1"><MessageSquareText size={13}/> Note included</span>}</div>}
      {!closed && <div className="mt-7 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
        {canRespond && <><button type="button" disabled={busy} onClick={() => void submit("ACCEPT", pending?.id)} className="inline-flex min-w-40 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-900 disabled:opacity-50"><Check size={17}/> Accept</button><button type="button" disabled={busy} onClick={() => startCounter(pending ?? undefined)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"><ArrowRightLeft size={17}/> Counteroffer</button><button type="button" disabled={busy} onClick={() => void submit("DECLINE", pending?.id)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-50"><X size={17}/> {role === "BRAND" ? "Reject" : "Decline"}</button></>}
        {waiting && <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-medium text-slate-950"><Clock3 size={16}/> Waiting for the other party to respond.</p>}
        {!pending && <button type="button" onClick={() => startCounter()} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-900"><Send size={16}/> {offers.length ? "Make a new offer" : "Propose terms"}</button>}
      </div>}
      {closed && status === "ACCEPTED" && <div className="mt-6 flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-950"><CheckCircle2 size={17}/> Terms agreed. Opening the collaboration workspace…</div>}
    </section>

    {composing && !closed && <section className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-bold text-slate-950">Prepare your counteroffer</h3><p className="mt-1 text-sm text-slate-500">Change only the terms you want to renegotiate.</p></div><button type="button" onClick={() => setComposing(false)} aria-label="Close offer form" className="rounded-lg p-2 text-slate-500 hover:bg-white"><X size={18}/></button></div>
      <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); if (!Number.isSafeInteger(Number(amount)) || Number(amount) < 0 || Number(amount) > 100000000 || !items.length) { setError("Enter a valid whole INR amount and at least one deliverable."); return; } void submit("PROPOSE"); }}>
        <label className="text-xs font-bold text-slate-700">Proposed amount (INR)<input type="number" min="0" max="100000000" step="1" required value={amount} onChange={e => setAmount(e.target.value)} className={field}/></label>
        <label className="text-xs font-bold text-slate-700">Delivery deadline<input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} min={new Date().toISOString().slice(0,10)} className={field}/></label>
        <label className="text-xs font-bold text-slate-700 sm:col-span-2">Deliverables <span className="font-normal text-slate-400">· one per line</span><textarea rows={3} required value={deliverables} onChange={e => setDeliverables(e.target.value)} className={field}/></label>
        <label className="text-xs font-bold text-slate-700">Revisions included<select value={revisions} onChange={e => setRevisions(e.target.value)} className={field}>{[0,1,2,3,4,5].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
        <label className="text-xs font-bold text-slate-700">Usage rights<input value={usageRights} onChange={e => setUsageRights(e.target.value)} maxLength={300} className={field}/></label>
        <label className="text-xs font-bold text-slate-700 sm:col-span-2">Note (optional)<textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} maxLength={1000} className={field} placeholder="Clarify expectations or explain your counteroffer."/></label>
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setComposing(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Send size={15}/>{busy ? "Sending…" : "Send counteroffer"}</button></div>
      </form>
    </section>}

    <section className="space-y-3">
      <div className="flex items-center justify-between"><h3 className="text-base font-bold text-slate-950">Offer history</h3><span className="text-xs font-medium text-slate-400">{offers.length} version{offers.length === 1 ? "" : "s"}</span></div>
      {offers.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-7 text-center"><p className="text-sm font-semibold text-slate-700">No offers yet</p><p className="mt-1 text-xs text-slate-500">The first proposal will appear here for both parties.</p></div> : <div className="relative space-y-2 pl-5 before:absolute before:bottom-5 before:left-[7px] before:top-5 before:w-px before:bg-slate-200">
        {offers.map((offer, index) => <article key={offer.id} className="relative rounded-xl border border-slate-200 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.025)]">
          <span className={"absolute -left-[23px] top-6 size-3.5 rounded-full border-[3px] border-white " + (index === offers.length - 1 ? "bg-slate-900 ring-1 ring-slate-200" : "bg-slate-300")}/>
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-medium text-slate-500">{offer.proposedByRole === "BRAND" ? "Brand offer" : "Creator offer"} <span className="text-slate-300">· v{offer.version}</span></p><p className="mt-0.5 text-xl font-bold tracking-tight text-slate-950">{money(offer.amount)}</p></div><div className="text-right"><span className={"rounded-full px-2.5 py-1 text-[10px] font-bold " + (offer.status === "PENDING" ? "bg-slate-50 text-slate-900" : offer.status === "ACCEPTED" ? "bg-slate-50 text-slate-900" : offer.status === "DECLINED" ? "bg-slate-50 text-slate-900" : "bg-slate-100 text-slate-500")}>{offer.status === "COUNTERED" ? "Countered" : offer.status === "DECLINED" ? "Declined" : offer.status === "PENDING" ? "Awaiting response" : "Accepted"}</span><p className="mt-2 text-[11px] text-slate-400">{dateTime(offer.createdAt)}</p></div></div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span>{offer.deliverables.join(", ") || "No deliverables"}</span><span>Due {date(offer.deadline)}</span><span>{offer.revisions} revisions</span></div>
          {offer.notes && <p className="mt-2 text-xs leading-5 text-slate-500">{offer.notes}</p>}
        </article>)}
      </div>}
    </section>
    {(error || notice) && <p role="status" className={"rounded-xl px-4 py-3 text-sm " + (error ? "bg-slate-50 text-slate-900" : "bg-slate-50 text-slate-900")}>{error || notice}</p>}
  </div>;
}
