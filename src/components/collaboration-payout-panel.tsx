"use client";

import { useState } from "react";

type DeliverableRow = { id?: string; title: string; url: string };
const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function CollaborationPayoutPanel({ collaborationId, initialStatus, creatorName, creatorPayable, deliverables, canPay, hasAssignedManager, brandName }: {
  collaborationId: string; initialStatus: string; creatorName: string; creatorPayable: number;
  deliverables: { id: string; title: string; assetUrl: string | null; latestSubmissionUrl?: string | null }[];
  canPay: boolean; hasAssignedManager: boolean; brandName: string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [rows, setRows] = useState<DeliverableRow[]>(() => deliverables.length
    ? deliverables.map(d => ({ id: d.id, title: d.title, url: d.latestSubmissionUrl || d.assetUrl || "" }))
    : [{ title: "Published content", url: "" }]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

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
    if (!window.confirm("Pay " + creatorName + " " + money(creatorPayable) + " to their Buildin wallet? This action cannot be reversed from this screen.")) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/admin/collaborations/" + collaborationId + "/payout", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Creator payout failed.");
      setStatus("COMPLETED");
      setNotice("Creator wallet credited successfully. Payout has been recorded as paid.");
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
    
    <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_auto] sm:items-end"><div className="space-y-3"><div className="grid gap-2 sm:grid-cols-2"><div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">From · Brand wallet</p><p className="mt-1 text-sm font-semibold text-slate-900">{brandName}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">To · Creator wallet</p><p className="mt-1 text-sm font-semibold text-slate-900">{creatorName}</p></div></div><div><p className="text-xs text-slate-500">Creator wallet payout</p><p className="text-xl font-bold text-slate-950">{money(creatorPayable)}</p><p className="text-xs text-slate-500">After creator-side platform fee.</p></div></div>{status === "READY_FOR_PAYOUT" && canPay && <button type="button" disabled={busy} onClick={() => void payCreator()} className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Processing…" : "Pay Creator"}</button>}{status === "READY_FOR_PAYOUT" && !canPay && <span className="text-xs text-slate-500">Finance/admin permission required to pay.</span>}</div>
    {notice && <p role="status" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{notice}</p>}
  </section>;
}
