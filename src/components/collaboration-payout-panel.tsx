"use client";

import { useState } from "react";

type DeliverableRow = { id?: string; title: string; url: string };
const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function CollaborationPayoutPanel({ collaborationId, initialStatus, creatorName, creatorPayable, creatorCompensation, creatorPlatformFee, brandPlatformFee, managementFee, deliverables, canPay, hasAssignedManager, brandName }: {
  collaborationId: string; initialStatus: string; creatorName: string; creatorPayable: number;
  creatorCompensation: number; creatorPlatformFee: number; brandPlatformFee: number; managementFee: number;
  deliverables: { id: string; title: string; assetUrl: string | null; latestSubmissionUrl?: string | null }[];
  canPay: boolean; hasAssignedManager: boolean; brandName: string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [rows, setRows] = useState<DeliverableRow[]>(() => deliverables.length
    ? deliverables.map(d => ({ id: d.id, title: d.title, url: d.latestSubmissionUrl || d.assetUrl || "" }))
    : [{ title: "Published content", url: "" }]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [showPaymentReview, setShowPaymentReview] = useState(false);
  const brandHeldAmount = creatorCompensation + brandPlatformFee + managementFee;

  async function saveUrls() {
    if (rows.some(row => !row.title.trim() || !row.url.trim())) {
      setNotice("Enter a title and published URL for every deliverable.");
      return;
    }
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/admin/collaborations/" + collaborationId + "/deliverables", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissions: rows.map(row => ({ ...(row.id ? { deliverableId: row.id } : {}), title: row.title.trim(), url: row.url.trim() })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save deliverable URLs.");
      setStatus("READY_FOR_PAYOUT");
      setNotice("Deliverable URLs saved. Payment is now available.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save deliverable URLs."); }
    finally { setBusy(false); }
  }

  async function payCreator() {
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/admin/collaborations/" + collaborationId + "/payout", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Creator payout failed.");
      setStatus("COMPLETED");
      setShowPaymentReview(false);
      setNotice("Creator wallet credited successfully. The brand's held funds have been settled.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Creator payout failed."); }
    finally { setBusy(false); }
  }

  return <section className="rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-950">Deliverables & creator payout</h2><p className="mt-1 text-xs text-slate-500">Published deliverable URLs are mandatory before the creator can be paid.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{status.replaceAll("_", " ")}</span></div>
    {["READY_TO_START", "ACTIVE"].includes(status) && hasAssignedManager && <div className="mt-4 space-y-3">
      {rows.map((row, index) => <div key={row.id ?? "new-" + index} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(180px,.7fr)_minmax(0,1.3fr)]">
        <label className="text-xs font-semibold text-slate-600">Deliverable title<input value={row.title} onChange={e => setRows(old => old.map((r, i) => i === index ? { ...r, title: e.target.value } : r))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal"/></label>
        <label className="text-xs font-semibold text-slate-600">Published content URL<input type="url" required value={row.url} onChange={e => setRows(old => old.map((r, i) => i === index ? { ...r, url: e.target.value } : r))} placeholder="https://www.instagram.com/reel/..." className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal"/></label>
      </div>)}
      <button type="button" onClick={() => setRows(old => [...old, { title: "Additional deliverable", url: "" }])} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">+ Add another URL</button>
      <div><button type="button" disabled={busy} onClick={() => void saveUrls()} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">{busy ? "Saving…" : "Save deliverable URLs & mark ready for payout"}</button></div>
    </div>}
    {["READY_TO_START", "ACTIVE"].includes(status) && !hasAssignedManager && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Assign an operational manager to unlock deliverable URL entry.</p>}
    {status === "READY_FOR_PAYOUT" && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-sm font-semibold text-emerald-900">Deliverables recorded. Ready for payment.</p><p className="mt-1 text-xs text-emerald-800">Review the URLs in the deliverables history above before confirming the wallet credit.</p></div>}
    {status === "COMPLETED" && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-sm font-semibold text-emerald-900">Creator payout completed</p><p className="mt-1 text-xs text-emerald-800">The creator wallet has been credited and the collaboration is closed.</p></div>}
    {!["READY_TO_START", "ACTIVE", "READY_FOR_PAYOUT", "COMPLETED"].includes(status) && <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Deliverable entry becomes available once the collaboration is approved and a manager is assigned.</p>}
    <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">From · Brand held funds</p><p className="mt-1 text-sm font-semibold text-slate-900">{brandName}</p></div>
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">To · Creator wallet</p><p className="mt-1 text-sm font-semibold text-slate-900">{creatorName}</p></div>
        </div>
        <div><p className="text-xs text-slate-500">Creator wallet payout</p><p className="text-xl font-bold text-slate-950">{money(creatorPayable)}</p><p className="text-xs text-slate-500">After creator-side platform fee.</p></div>
      </div>
      {status === "READY_FOR_PAYOUT" && canPay && <button type="button" disabled={busy} onClick={() => setShowPaymentReview(true)} className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">Review & Pay Creator</button>}
      {status === "READY_FOR_PAYOUT" && !canPay && <span className="text-xs text-slate-500">Finance/admin permission required to pay.</span>}
    </div>
    {notice && <p role="status" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{notice}</p>}

    {showPaymentReview && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="payout-review-title">
      <div className="my-auto w-full max-w-xl rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Final settlement review</p><h3 id="payout-review-title" className="mt-1 text-xl font-bold text-slate-950">Confirm creator payout</h3><p className="mt-1 text-sm text-slate-500">Review the exact wallet movements before confirming.</p></div><button type="button" disabled={busy} onClick={() => setShowPaymentReview(false)} className="rounded-lg px-2 py-1 text-xl text-slate-500 hover:bg-slate-100" aria-label="Close">×</button></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Funds released from</p><p className="mt-1 font-semibold text-slate-950">{brandName}</p><p className="text-xs text-slate-500">Brand wallet · held balance</p></div>
          <div className="rounded-xl border border-slate-200 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Funds credited to</p><p className="mt-1 font-semibold text-slate-950">{creatorName}</p><p className="text-xs text-slate-500">Creator Buildin wallet</p></div>
        </div>
        <div className="mt-4 rounded-xl bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Brand-funded amount already held</p>
          <p className="mt-1 text-2xl font-bold text-slate-950">{money(brandHeldAmount)}</p>
          <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-sm">
            <div className="flex justify-between gap-3"><span className="text-slate-600">Creator compensation</span><b>{money(creatorCompensation)}</b></div>
            <div className="flex justify-between gap-3"><span className="text-slate-600">Brand platform fee</span><b>{money(brandPlatformFee)}</b></div>
            <div className="flex justify-between gap-3"><span className="text-slate-600">Management fee</span><b>{money(managementFee)}</b></div>
            <div className="flex justify-between gap-3 border-t border-slate-200 pt-2"><span className="font-semibold text-slate-800">Total released from held balance</span><b>{money(brandHeldAmount)}</b></div>
          </div>
        </div>
        <div className="mt-3 rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Creator wallet credit calculation</p>
          <div className="mt-2 flex justify-between text-sm"><span className="text-slate-600">Creator compensation</span><b>{money(creatorCompensation)}</b></div>
          <div className="mt-1 flex justify-between text-sm"><span className="text-slate-600">Creator platform fee</span><b>− {money(creatorPlatformFee)}</b></div>
          <div className="mt-3 flex justify-between border-t border-slate-200 pt-3"><span className="font-semibold text-slate-900">Net amount credited to creator</span><b className="text-lg text-emerald-700">{money(creatorPayable)}</b></div>
        </div>
        <p className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-900">No second charge will be made to the brand's available balance. This settlement consumes the existing held funds for this collaboration and credits the creator's wallet with the net payable amount.</p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" disabled={busy} onClick={() => setShowPaymentReview(false)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Cancel</button><button type="button" disabled={busy} onClick={() => void payCreator()} className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Settling held funds…" : "Confirm & Pay Creator"}</button></div>
      </div>
    </div>}
  </section>;
}
