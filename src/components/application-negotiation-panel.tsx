"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, Check, Clock3, FileClock, Send, X } from "lucide-react";

type Offer = {
  id: string; version: number; proposedById: string; proposedByRole: string; amount: number;
  deliverables: string[]; deadline: string | null; revisions: number; usageRights: string | null;
  notes: string | null; status: string; respondedAt: string | null; createdAt: string;
};
const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50";
const money = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

export function ApplicationNegotiationPanel({ campaignId, applicationId, role, proposedRate, campaignDeliverables, onChanged }: {
  campaignId: string; applicationId: string; role: "BRAND" | "CREATOR"; proposedRate: number | null;
  campaignDeliverables: string[]; onChanged?: () => void;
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

  const endpoint = `/api/campaigns/${campaignId}/applications/${applicationId}/negotiation`;
  const refresh = useCallback(async () => {
    const response = await fetch(endpoint, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load negotiation history.");
    setOffers(data.offers || []);
    setStatus(data.applicationStatus || "");
    setCurrentUserId(data.currentUserId || "");
  }, [endpoint]);
  useEffect(() => { void refresh().catch(e => setError(e instanceof Error ? e.message : "Unable to load negotiation.")); }, [refresh]);

  const latest = offers[offers.length - 1];
  const pending = latest?.status === "PENDING" ? latest : null;
  const waitingOnOtherParty = pending && pending.proposedById === currentUserId;
  const canRespond = pending && pending.proposedById !== currentUserId;
  const isClosed = ["ACCEPTED", "REJECTED", "WITHDRAWN"].includes(status);
  const parsedDeliverables = useMemo(() => deliverables.split("\n").map(x => x.trim()).filter(Boolean), [deliverables]);

  async function submit(action: "PROPOSE" | "ACCEPT" | "DECLINE", offerId?: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const body = action === "PROPOSE" ? {
        action, amount: Number(amount), deliverables: parsedDeliverables,
        deadline: deadline ? new Date(deadline + "T23:59:00").toISOString() : null,
        revisions: Number(revisions), usageRights, notes,
      } : { action, offerId };
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Negotiation action failed.");
      setComposing(false);
      setNotice(action === "PROPOSE" ? "Counteroffer sent." : action === "ACCEPT" ? "Terms accepted. The collaboration is now confirmed." : "Offer declined.");
      await refresh();
      onChanged?.();
      if (action === "ACCEPT" && data.collaboration?.id) {
        router.push(role === "BRAND" ? `/dashboard/brand/collaborations/${data.collaboration.id}` : `/dashboard/creator/collaborations/${data.collaboration.id}`);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Negotiation action failed."); }
    finally { setBusy(false); }
  }

  return <section className="rounded-2xl border border-blue-100 bg-[#f8faff] p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2 text-sm font-bold text-slate-950"><FileClock size={17} className="text-blue-700"/> Offer & negotiation history</div><p className="mt-1 text-xs text-slate-500">Every proposal is versioned and recorded for both parties.</p></div>
      <span className={"rounded-full px-3 py-1 text-[11px] font-bold "+(status==="NEGOTIATING"?"bg-amber-100 text-amber-800":status==="ACCEPTED"?"bg-emerald-100 text-emerald-800":"bg-slate-100 text-slate-600")}>{status==="NEGOTIATING"?"Negotiating":status==="ACCEPTED"?"Accepted":status==="WITHDRAWN"?"Withdrawn":status==="REJECTED"?"Rejected":"Application"}</span>
    </div>
    <div className="mt-4 space-y-3">
      {offers.length===0?<div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">No offers yet. Send the first proposal to start negotiating price and deliverables.</div>:offers.map(offer=><article key={offer.id} className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-lg bg-blue-50 text-blue-700"><ArrowDownLeft size={15}/></span><p className="text-sm font-bold text-slate-900">Offer v{offer.version} <span className="ml-1 text-xs font-medium text-slate-500">· {offer.proposedByRole==="BRAND"?"Brand":"Creator"} proposal</span></p></div><span className={"rounded-full px-2.5 py-1 text-[10px] font-bold "+(offer.status==="PENDING"?"bg-amber-50 text-amber-700":offer.status==="ACCEPTED"?"bg-emerald-50 text-emerald-700":offer.status==="DECLINED"?"bg-rose-50 text-rose-700":"bg-slate-100 text-slate-600")}>{offer.status}</span></div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{money(offer.amount)}</p>
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2"><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Deliverables</p><ul className="mt-1 list-inside list-disc text-slate-700">{offer.deliverables.map((item,i)=><li key={i}>{item}</li>)}</ul></div><div className="space-y-2"><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Deadline</p><p className="mt-0.5 text-slate-700">{offer.deadline?new Date(offer.deadline).toLocaleDateString("en-IN"):"Flexible"}</p></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Revisions / usage rights</p><p className="mt-0.5 text-slate-700">{offer.revisions} revisions · {offer.usageRights||"Not specified"}</p></div></div></div>
        {offer.notes&&<p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">{offer.notes}</p>}
        <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-400"><Clock3 size={12}/>{new Date(offer.createdAt).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}</p>
        {offer===pending&&canRespond&&!isClosed&&<div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3"><button type="button" disabled={busy} onClick={()=>void submit("ACCEPT",offer.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#123fbd] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"><Check size={14}/>Accept terms</button><button type="button" disabled={busy} onClick={()=>{setAmount(String(offer.amount));setDeliverables(offer.deliverables.join("\n"));setDeadline(offer.deadline?new Date(offer.deadline).toISOString().slice(0,10):"");setRevisions(String(offer.revisions));setUsageRights(offer.usageRights||"Organic posting only");setNotes("");setComposing(true);}} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700">Counter-offer</button><button type="button" disabled={busy} onClick={()=>void submit("DECLINE",offer.id)} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-bold text-rose-700"><X size={14}/>{role==="BRAND"?"Reject application":"Decline offer"}</button></div>}
        {offer===pending&&waitingOnOtherParty&&!isClosed&&<p className="mt-3 text-xs font-medium text-amber-700">Waiting for the other party to respond to this offer.</p>}
      </article>)}
    </div>
    {!isClosed&&(!pending||canRespond)&&<div className="pt-1"><button type="button" onClick={()=>setComposing(value=>!value)} className="rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-50">{composing?"Close offer form":offers.length?"Prepare counteroffer":"Propose terms"}</button></div>}
    {composing&&!isClosed&&<form className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();if(!Number.isSafeInteger(Number(amount))||Number(amount)<0||!parsedDeliverables.length){setError("Enter a valid amount and at least one deliverable.");return;}void submit("PROPOSE");}}>
      <label className="text-xs font-semibold text-slate-700">Proposed price (INR)<input type="number" min="0" step="1" required value={amount} onChange={e=>setAmount(e.target.value)} className={field+" mt-1"}/></label>
      <label className="text-xs font-semibold text-slate-700">Delivery deadline<input type="date" value={deadline} onChange={e=>setDeadline(e.target.value)} min={new Date().toISOString().slice(0,10)} className={field+" mt-1"}/></label>
      <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Deliverables (one per line)<textarea rows={3} required value={deliverables} onChange={e=>setDeliverables(e.target.value)} className={field+" mt-1"}/></label>
      <label className="text-xs font-semibold text-slate-700">Included revisions<select value={revisions} onChange={e=>setRevisions(e.target.value)} className={field+" mt-1"}>{[0,1,2,3,4,5].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-700">Usage rights<input value={usageRights} onChange={e=>setUsageRights(e.target.value)} maxLength={300} className={field+" mt-1"}/></label>
      <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Note (optional)<textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)} maxLength={1000} className={field+" mt-1"} placeholder="Clarify any expectations or changes."/></label>
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={()=>setComposing(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">Cancel</button><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-[#123fbd] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"><Send size={14}/>{busy?"Sending…":"Send offer"}</button></div>
    </form>}
    {(error||notice)&&<p role="status" className={"mt-3 rounded-xl px-3 py-2 text-xs "+(error?"bg-rose-50 text-rose-700":"bg-emerald-50 text-emerald-700")}>{error||notice}</p>}
  </section>;
}
