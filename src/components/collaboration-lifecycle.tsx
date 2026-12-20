"use client";

import { useCallback, useEffect, useState } from "react";
import { ApproveStartPaymentDialog } from "@/components/approve-start-payment-dialog";

type Event = { id: string; action: string; message: string | null; createdAt: string };
type Data = { status: string; agreedAmount: number | null; amountToReserve: number | null; events: Event[]; deliverableCount: number; approvedDeliverables: number; allDeliverablesApproved: boolean };

export function CollaborationLifecycle({ id, role }: { id: string; role: "BRAND" | "CREATOR" }) {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [paymentReviewOpen, setPaymentReviewOpen] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(`/api/collaborations/${id}/lifecycle`, { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Unable to load collaboration activity.");
    setData(body);
  }, [id]);

  useEffect(() => {
    let active = true;
    const sync = () => { void load().catch(e => { if (active) setError(e instanceof Error ? e.message : "Unable to load collaboration activity."); }); };
    sync();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") sync(); }, 5000);
    const onFocus = () => sync();
    window.addEventListener("focus", onFocus);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [load]);

  async function send(payload: Record<string, unknown>, success: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/collaborations/${id}/lifecycle`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Action failed.");
      setNotice(success); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Action failed."); }
    finally { setBusy(false); }
  }

  if (!data) return <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">{error || "Loading collaboration activity…"}</section>;
  const active = data.status === "ACTIVE";
  const brand = role === "BRAND";
  const awaitingBrandApproval = ["PENDING_START", "AGREEMENT_PENDING"].includes(data.status);
  const readyForCreator = data.status === "READY_TO_START";

  return <section className="rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-900">Collaboration</p><h2 className="mt-1 text-lg font-semibold">Status & activity</h2></div>
      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{data.status.replaceAll("_", " ")}</span>
    </div>
    {awaitingBrandApproval && <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-semibold text-slate-900">{brand ? "Price agreed — campaign not started" : "Waiting for brand approval"}</p>
      <p className="mt-1 text-xs leading-5 text-slate-600">{brand ? "Confirm that the agreed terms are approved. The creator will be able to start work after your approval." : "The agreed price is recorded. The creator can begin only after the brand approves the campaign."}</p>
      {brand && (data.agreedAmount!=null&&data.agreedAmount>0?<button disabled={busy} onClick={() => setPaymentReviewOpen(true)} className="mt-3 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Review payment & approve start</button>:<p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-800">The final campaign amount is missing. Return to the application negotiation and agree on a price before approving the start.</p>)}
    </div>}
    {readyForCreator && <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-semibold text-slate-900">{brand ? "Approved and funded — Buildin is taking over" : "The brand approved and funded this collaboration"}</p>
      <p className="mt-1 text-xs leading-5 text-slate-600">{brand ? "Your funds are secured. The assigned Buildin manager will contact you and the creator to coordinate execution." : "Your agreed amount is secured. A Buildin manager will contact you with the next steps. Do not start work until Buildin confirms the start."}</p>
    </div>}
    {brand && active && <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-sm font-semibold text-slate-900">Buildin-managed execution</p><p className="mt-1 text-xs leading-5 text-slate-600">Buildin coordinates the creator, tracks deliverables and handles completion and creator payout. Contact your assigned Buildin manager for progress updates.</p></div>}
    <div className="mt-5 flex flex-wrap gap-2">
      
      
      {!brand && active && <button disabled={busy} onClick={() => void send({ action: "REQUEST_COMPLETION" }, "Completion request sent to Buildin operations.")} className="rounded-full border px-4 py-2 text-sm">Request completion</button>}
      {awaitingBrandApproval && !["COMPLETED", "CANCELLED"].includes(data.status) && <button disabled={busy} onClick={() => { if (window.confirm("Cancel this collaboration before funds are secured?")) void send({ action: "CANCEL", message: "Cancelled from collaboration workspace." }, "Collaboration cancelled before funding."); }} className="rounded-full border border-slate-300 px-4 py-2 text-sm text-slate-800">Cancel</button>}
    </div>
    <div className="mt-5 border-t border-slate-200 pt-4">
      <h3 className="font-medium">Activity history</h3>
      <div className="mt-3 space-y-2">{data.events.map(event => <div key={event.id} className="flex flex-wrap justify-between gap-2 text-xs text-slate-600"><span>{event.action.replaceAll("_", " ")}{event.message ? ` · ${event.message}` : ""}</span><time>{new Date(event.createdAt).toLocaleString("en-IN")}</time></div>)}</div>
      {data.events.length === 0 && <p className="mt-2 text-sm text-slate-500">No collaboration activity yet.</p>}
    </div>
    {paymentReviewOpen&&data.agreedAmount!=null&&<ApproveStartPaymentDialog amount={data.amountToReserve ?? data.agreedAmount} busy={busy} onClose={()=>setPaymentReviewOpen(false)} onAddFunds={()=>{setPaymentReviewOpen(false);window.location.href="/dashboard/brand?tab=wallet";}} onConfirm={()=>{setPaymentReviewOpen(false);void send({action:"APPROVE_START"},"Campaign approved. Funds are held securely and the creator can now start work.");}}/>}
    {(error || notice) && <p role="status" className={`mt-4 text-sm ${error ? "text-slate-800" : "text-slate-800"}`}>{error || notice}</p>}
  </section>;
}
