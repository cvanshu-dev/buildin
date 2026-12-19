"use client";

import { useCallback, useEffect, useState } from "react";

type Evidence = { id: string; kind: string; label: string; content: string | null; url: string | null; submittedBy: { name: string } };
type Dispute = { id: string; category: string; title: string; description: string; status: string; resolutionNote: string | null; createdAt: string; openedBy: { name: string; role: string }; evidence: Evidence[] };
type EvidenceSources = { messages: {id:string;body:string}[]; deliverables: {id:string;title:string;submissions:{attachments:{id:string;fileName:string}[]}[]}[] };

const pretty = (value: string) => value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, x => x.toUpperCase());
const field = "w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-cyan-300/60";
const button = "rounded-xl bg-cyan-300 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-50";

export function CollaborationTrustPanel({ collaborationId, collaborationStatus, role }: { collaborationId: string; collaborationStatus: string; role: "BRAND" | "CREATOR" }) {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [evidenceSources, setEvidenceSources] = useState<EvidenceSources>({messages:[],deliverables:[]});
  const [sourceDrafts, setSourceDrafts] = useState<Record<string, string>>({});
  const [category, setCategory] = useState("DELIVERABLE_QUALITY");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [evidenceLabel, setEvidenceLabel] = useState("");
  const [evidenceContent, setEvidenceContent] = useState("");
  const [evidenceDrafts, setEvidenceDrafts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const disputeRes = await fetch(`/api/collaborations/${collaborationId}/disputes`, { cache: "no-store" });
      const disputeData = await disputeRes.json();
      if (!disputeRes.ok) throw new Error(disputeData.error || "Could not load disputes.");
      setDisputes(disputeData.disputes || []);
      setEvidenceSources(disputeData.evidenceSources || {messages:[],deliverables:[]});
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load collaboration trust details.");
    }
  }, [collaborationId]);

  useEffect(() => { void load(); }, [load]);

  async function send(url: string, body: unknown, success: string) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed.");
      setMessage(success);
      await load();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request failed.");
      return false;
    } finally { setBusy(false); }
  }

  async function submitDispute(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const evidence = evidenceLabel.trim() && evidenceContent.trim()
      ? [{ kind: "NOTE", label: evidenceLabel.trim(), content: evidenceContent.trim() }]
      : [];
    const ok = await send(`/api/collaborations/${collaborationId}/disputes`, { category, title, description, evidence }, "Your dispute has been submitted.");
    if (ok) { setTitle(""); setDescription(""); setEvidenceLabel(""); setEvidenceContent(""); }
  }

  return <section className="mt-8 space-y-5 rounded-2xl border border-white/10 bg-[#111719] p-5 text-white sm:p-6">
    <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">Trust & accountability</p><h2 className="mt-1 text-xl font-semibold">Collaboration disputes</h2><p className="mt-1 text-sm text-white/55">{role === "BRAND" ? "Brand workspace" : "Creator workspace"} · Disputes remain visible to both collaboration participants.</p></div>
    {message && <p role="status" className="rounded-xl border border-cyan-300/20 bg-cyan-300/5 px-3 py-2 text-sm text-cyan-100">{message}</p>}

    <div className="border-t border-white/10 pt-5">
      <div className="flex items-center justify-between"><h3 className="font-semibold">Disputes</h3><span className="text-xs text-white/45">{disputes.length} total</span></div>
      <div className="mt-3 space-y-3">{disputes.map(dispute => <article key={dispute.id} className="rounded-xl border border-white/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{dispute.title}</span><span className="rounded-full bg-white/10 px-2.5 py-1 text-xs">{pretty(dispute.status)}</span></div>
        <p className="mt-1 text-xs text-cyan-200/70">{pretty(dispute.category)} · opened by {dispute.openedBy.name}</p><p className="mt-3 whitespace-pre-wrap text-sm text-white/65">{dispute.description}</p>
        {dispute.evidence.length > 0 && <div className="mt-3 space-y-2 border-t border-white/10 pt-3"><p className="text-xs font-semibold text-white/50">Evidence</p>{dispute.evidence.map(item => <div key={item.id} className="rounded-lg bg-white/[0.04] p-3 text-sm"><p className="font-medium">{item.label}</p>{item.content && <p className="mt-1 whitespace-pre-wrap text-white/60">{item.content}</p>}{item.url && <a href={item.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-cyan-200 underline">Open evidence link</a>}<p className="mt-1 text-xs text-white/35">Added by {item.submittedBy.name}</p></div>)}</div>}
        {["OPEN", "UNDER_REVIEW"].includes(dispute.status) && <div className="mt-3 space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row"><input className={field} value={evidenceDrafts[dispute.id] || ""} onChange={e => setEvidenceDrafts(old => ({...old, [dispute.id]: e.target.value}))} placeholder="Add a supporting note"/><button type="button" disabled={busy || !(evidenceDrafts[dispute.id] || "").trim()} className={button} onClick={() => void send(`/api/collaborations/${collaborationId}/disputes/${dispute.id}/evidence`, {kind:"NOTE", label:"Additional evidence", content:evidenceDrafts[dispute.id]}, "Evidence added to dispute.")}>Add note</button></div>
          <div className="flex flex-col gap-2 sm:flex-row"><select className={field} value={sourceDrafts[dispute.id] || ""} onChange={e=>setSourceDrafts(old=>({...old,[dispute.id]:e.target.value}))}><option value="">Attach existing collaboration record…</option>{evidenceSources.messages.map(x=><option key={x.id} value={`MESSAGE:${x.id}`}>Message: {x.body.slice(0,70)}</option>)}{evidenceSources.deliverables.map(x=><option key={x.id} value={`DELIVERABLE:${x.id}`}>Deliverable: {x.title}</option>)}{evidenceSources.deliverables.flatMap(x=>x.submissions.flatMap(s=>s.attachments.map(a=><option key={a.id} value={`FILE:${a.id}`}>File: {a.fileName}</option>)))}</select><button type="button" disabled={busy || !sourceDrafts[dispute.id]} className={button} onClick={() => {const [kind,referenceId]=(sourceDrafts[dispute.id]||"").split(":");void send(`/api/collaborations/${collaborationId}/disputes/${dispute.id}/evidence`,{kind,label:`Attached ${pretty(kind||"evidence")}`,referenceId},"Collaboration record attached as evidence.");}}>Attach record</button></div>
        </div>}
        {dispute.resolutionNote && <p className="mt-3 rounded-lg bg-emerald-300/5 p-3 text-sm text-emerald-100">Admin decision: {dispute.resolutionNote}</p>}
      </article>)}</div>
      {["ACTIVE", "COMPLETED"].includes(collaborationStatus) && <form onSubmit={submitDispute} className="mt-4 space-y-3 rounded-xl border border-white/10 p-4">
        <h4 className="font-semibold">Open a dispute</h4>
        <select className={field} value={category} onChange={e => setCategory(e.target.value)}>{["PAYMENT","DELIVERABLE_QUALITY","MISSED_DEADLINE","SCOPE_CHANGE","COMMUNICATION","CONDUCT","OTHER"].map(x => <option key={x} value={x}>{pretty(x)}</option>)}</select>
        <input className={field} required minLength={5} maxLength={140} value={title} onChange={e => setTitle(e.target.value)} placeholder="Dispute title"/>
        <textarea className={field} required minLength={20} maxLength={4000} rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Explain the issue and what outcome you are seeking (minimum 20 characters)"/>
        <div className="grid gap-2 sm:grid-cols-2"><input className={field} maxLength={140} value={evidenceLabel} onChange={e => setEvidenceLabel(e.target.value)} placeholder="Evidence label (optional)"/><input className={field} maxLength={2000} value={evidenceContent} onChange={e => setEvidenceContent(e.target.value)} placeholder="Evidence note (optional)"/></div>
        <button className={button} disabled={busy || title.trim().length < 5 || description.trim().length < 20}>Submit dispute</button>
      </form>}
    </div>
  </section>;
}
