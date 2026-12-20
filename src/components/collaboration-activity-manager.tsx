"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type DeliverableOption = { id: string; title: string; status: string };
type EventRow = {
  id: string;
  action: string;
  message: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor?: { name: string; email: string } | null;
};

const actionOptions = [
  ["CONTACT_LOGGED", "Log contact attempt"],
  ["INTERNAL_REVIEW_COMPLETED", "Record internal review"],
  ["DELIVERABLES_SENT_TO_BRAND", "Record sent to brand"],
  ["BRAND_APPROVAL_RECORDED", "Record brand approval"],
  ["BRAND_CHANGES_REQUESTED", "Record brand changes requested"],
  ["OPERATIONS_NOTE", "Add internal note"],
];

export function CollaborationActivityManager({ collaborationId, deliverables }: { collaborationId: string; deliverables: DeliverableOption[] }) {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [action, setAction] = useState("CONTACT_LOGGED");
  const [message, setMessage] = useState("");
  const [party, setParty] = useState("BOTH");
  const [channel, setChannel] = useState("CALL");
  const [outcome, setOutcome] = useState("REACHED");
  const [followUpAt, setFollowUpAt] = useState("");
  const [deliverableId, setDeliverableId] = useState(deliverables[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/collaborations/${collaborationId}/events`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load activity.");
      setEvents(result.events ?? []);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load activity.");
    }
  }, [collaborationId]);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (message.trim().length < 3) return;
    if (["INTERNAL_REVIEW_COMPLETED", "DELIVERABLES_SENT_TO_BRAND", "BRAND_APPROVAL_RECORDED", "BRAND_CHANGES_REQUESTED"].includes(action) && !deliverableId) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/admin/collaborations/${collaborationId}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          message: message.trim(),
          ...(action === "CONTACT_LOGGED" ? { contactParty: party, channel, outcome, ...(followUpAt ? { followUpAt: new Date(followUpAt).toISOString() } : {}) } : {}),
          ...(["INTERNAL_REVIEW_COMPLETED", "DELIVERABLES_SENT_TO_BRAND", "BRAND_APPROVAL_RECORDED", "BRAND_CHANGES_REQUESTED"].includes(action) ? { deliverableId } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save activity.");
      setMessage("");
      setFollowUpAt("");
      setNotice("Activity recorded.");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save activity.");
    } finally {
      setBusy(false);
    }
  }

  const title = (value: string) => value.toLowerCase().replaceAll("_", " ").split(" ").map(part => part ? part[0].toUpperCase() + part.slice(1) : "").join(" ");

  return <section className="rounded-2xl border border-slate-200 bg-white p-5">
    <div><h2 className="font-semibold text-slate-950">Contact & execution log</h2><p className="mt-1 text-xs text-slate-500">Record real calls, messages, internal checks and the brand&apos;s actual response. These records do not change customer-facing statuses.</p></div>
    {notice && <p role="status" className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{notice}</p>}
    <form onSubmit={submit} className="mt-4 grid gap-3 md:grid-cols-2">
      <label className="text-xs font-semibold text-slate-600 md:col-span-2">Activity type<select value={action} onChange={e => setAction(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">{actionOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      {action === "CONTACT_LOGGED" && <>
        <label className="text-xs font-semibold text-slate-600">Contacted party<select value={party} onChange={e => setParty(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="BOTH">Brand and creator</option><option value="BRAND">Brand</option><option value="CREATOR">Creator</option></select></label>
        <label className="text-xs font-semibold text-slate-600">Channel<select value={channel} onChange={e => setChannel(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="CALL">Phone call</option><option value="WHATSAPP">WhatsApp</option><option value="EMAIL">Email</option><option value="OTHER">Other</option></select></label>
        <label className="text-xs font-semibold text-slate-600">Outcome<select value={outcome} onChange={e => setOutcome(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="REACHED">Reached</option><option value="NO_ANSWER">No answer</option><option value="CONFIRMED">Confirmed</option><option value="FOLLOW_UP_REQUIRED">Follow-up required</option></select></label>
        <label className="text-xs font-semibold text-slate-600">Next follow-up<input type="datetime-local" value={followUpAt} onChange={e => setFollowUpAt(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"/></label>
      </>}
      {["INTERNAL_REVIEW_COMPLETED", "DELIVERABLES_SENT_TO_BRAND", "BRAND_APPROVAL_RECORDED", "BRAND_CHANGES_REQUESTED"].includes(action) && <label className="text-xs font-semibold text-slate-600 md:col-span-2">Deliverable reviewed<select value={deliverableId} onChange={e => setDeliverableId(e.target.value)} required className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="">Select deliverable</option>{deliverables.map(item => <option key={item.id} value={item.id}>{item.title} · {item.status}</option>)}</select></label>}
      <label className="text-xs font-semibold text-slate-600 md:col-span-2">Notes / confirmation details<textarea required minLength={3} maxLength={2000} rows={3} value={message} onChange={e => setMessage(e.target.value)} placeholder="Record what actually happened, who confirmed it and any next steps…" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal"/></label>
      <div className="md:col-span-2"><button disabled={busy || message.trim().length < 3 || (["INTERNAL_REVIEW_COMPLETED", "DELIVERABLES_SENT_TO_BRAND", "BRAND_APPROVAL_RECORDED", "BRAND_CHANGES_REQUESTED"].includes(action) && !deliverableId)} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{busy ? "Saving…" : "Record activity"}</button></div>
    </form>
    <div className="mt-6 border-t border-slate-100 pt-4"><h3 className="text-sm font-semibold text-slate-900">Activity history</h3><div className="mt-3 divide-y divide-slate-100">{events.map(item => <article key={item.id} className="py-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{title(item.action)}</p><time className="text-xs text-slate-500">{new Date(item.createdAt).toLocaleString("en-IN")}</time></div><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{item.message}</p><p className="mt-1 text-xs text-slate-400">Recorded by {item.actor?.name ?? "Former staff account"}{item.metadata?.contactParty ? ` · ${String(item.metadata.contactParty)}` : ""}{item.metadata?.channel ? ` · ${String(item.metadata.channel)}` : ""}{item.metadata?.outcome ? ` · ${String(item.metadata.outcome)}` : ""}</p></article>)}{!events.length && <p className="py-5 text-sm text-slate-500">No execution activity recorded yet.</p>}</div></div>
  </section>;
}
