"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
type Campaign = Row;

const money = (n: number | null | undefined) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n ?? 0);
const pretty = (s: string | null | undefined) => (s ?? "—").toLowerCase().replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());
const lines = (s: string) => s.split("\n").map(x => x.trim()).filter(Boolean);
const dateInput = (value: string | Date | null | undefined) => {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const jsonText = (value: unknown) => JSON.stringify(value ?? {}, null, 2);

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={wide ? "block md:col-span-2" : "block"}><span className="mb-1.5 block text-xs font-semibold text-slate-600">{label}</span>{children}</label>;
}
const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-100";
const areaClass = inputClass + " min-h-24 resize-y";

function makeForm(c: Campaign) {
  return {
    title: c.title ?? "", brief: c.brief ?? "", coverImageUrl: c.coverImageUrl ?? "",
    objectives: (c.objectives ?? []).join("\n"), categories: (c.categories ?? []).join("\n"),
    platforms: (c.platforms ?? []).join("\n"), deliverables: (Array.isArray(c.deliverables) ? c.deliverables : []).join("\n"),
    contentFormats: (Array.isArray(c.contentFormats) ? c.contentFormats : []).join("\n"),
    creatorCategories: (c.creatorCategories ?? []).join("\n"),
    minimumFollowers: jsonText(c.minimumFollowers), deliverableQuantities: jsonText(c.deliverableQuantities),
    promotionType: c.promotionType ?? "", promotionTarget: c.promotionTarget ?? "", promotionName: c.promotionName ?? "",
    campaignLocationType: c.campaignLocationType ?? "", creatorType: c.creatorType ?? "", audienceLocation: c.audienceLocation ?? "",
    compensationType: c.compensationType ?? "", productValue: c.productValue == null ? "" : String(c.productValue),
    productDeliveryRequired: c.productDeliveryRequired == null ? "" : String(c.productDeliveryRequired),
    totalBudget: c.totalBudget == null ? "" : String(c.totalBudget), location: c.location ?? "",
    budgetMin: c.budgetMin == null ? "" : String(c.budgetMin), budgetMax: c.budgetMax == null ? "" : String(c.budgetMax),
    slots: String(c.slots ?? 1), applicationDeadline: dateInput(c.applicationDeadline),
    startDate: dateInput(c.startDate), endDate: dateInput(c.endDate),
  };
}

function Status({ value }: { value: string }) {
  const tone = ["PUBLISHED", "APPROVED", "ACCEPTED", "ACTIVE", "COMPLETED"].includes(value) ? "bg-emerald-50 text-emerald-700" : ["REJECTED", "CANCELLED", "CLOSED"].includes(value) ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800";
  return <span className={"rounded-full px-3 py-1 text-xs font-semibold " + tone}>{pretty(value)}</span>;
}

export function CampaignReviewWorkspace({ campaign: initial, canAssignManager }: { campaign: Campaign; canAssignManager: boolean }) {
  const [campaign, setCampaign] = useState(initial);
  const [form, setForm] = useState(() => makeForm(initial));
  const [tab, setTab] = useState<"overview" | "applicants" | "selected" | "activity" | "notes">("overview");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [note, setNote] = useState("");
  const [noteCategory, setNoteCategory] = useState("BRAND_CALL");
  const [savingNote, setSavingNote] = useState(false);
  const [managers, setManagers] = useState<Row[]>([]);
  const [managerId, setManagerId] = useState(initial.assignedManagerId ?? "");
  const [savingManager, setSavingManager] = useState(false);
  const selected = useMemo(() => (campaign.applications ?? []).filter((a: Row) => a.collaboration && ["READY_TO_START", "ACTIVE", "ON_HOLD", "READY_FOR_PAYOUT", "COMPLETED"].includes(a.collaboration.status)), [campaign.applications]);
  const update = (key: string, value: string) => setForm(old => ({ ...old, [key]: value }));
  useEffect(() => { if (canAssignManager) fetch("/api/admin/staff", { cache: "no-store" }).then(r => r.json()).then(d => setManagers((d.staff ?? []).filter((manager: Row) => manager.role === "CAMPAIGN_MANAGER" && manager.status === "ACTIVE"))).catch(() => setManagers([])); }, [canAssignManager]);

  async function save(event?: FormEvent) {
    event?.preventDefault();
    setBusy(true); setNotice("");
    try {
      let minimumFollowers: Row, deliverableQuantities: Row;
      try { minimumFollowers = JSON.parse(form.minimumFollowers); deliverableQuantities = JSON.parse(form.deliverableQuantities); }
      catch { throw new Error("Minimum followers and deliverable quantities must be valid JSON objects."); }
      if (!minimumFollowers || Array.isArray(minimumFollowers) || typeof minimumFollowers !== "object" || !deliverableQuantities || Array.isArray(deliverableQuantities) || typeof deliverableQuantities !== "object") throw new Error("Minimum followers and deliverable quantities must be JSON objects.");
      const numberOrNull = (v: string) => v.trim() === "" ? null : Number(v);
      const dateOrNull = (v: string) => v ? new Date(v).toISOString() : null;
      const payload = {
        title: form.title.trim(), brief: form.brief.trim(), coverImageUrl: form.coverImageUrl.trim() || null,
        objectives: lines(form.objectives), categories: lines(form.categories), platforms: lines(form.platforms).map(x => x.toUpperCase()),
        deliverables: lines(form.deliverables), contentFormats: lines(form.contentFormats), creatorCategories: lines(form.creatorCategories),
        minimumFollowers, deliverableQuantities,
        ...(form.promotionType ? { promotionType: form.promotionType } : {}),
        ...(form.promotionTarget ? { promotionTarget: form.promotionTarget } : {}),
        ...(form.promotionName ? { promotionName: form.promotionName.trim() } : {}),
        ...(form.campaignLocationType ? { campaignLocationType: form.campaignLocationType } : {}),
        ...(form.creatorType ? { creatorType: form.creatorType } : {}),
        audienceLocation: form.audienceLocation.trim(),
        ...(form.compensationType ? { compensationType: form.compensationType } : {}),
        productValue: numberOrNull(form.productValue),
        productDeliveryRequired: form.productDeliveryRequired === "" ? null : form.productDeliveryRequired === "true",
        totalBudget: numberOrNull(form.totalBudget), location: form.location.trim() || null,
        budgetMin: numberOrNull(form.budgetMin), budgetMax: numberOrNull(form.budgetMax),
        slots: Number(form.slots), applicationDeadline: dateOrNull(form.applicationDeadline),
        startDate: dateOrNull(form.startDate), endDate: dateOrNull(form.endDate),
      };
      const response = await fetch("/api/admin/campaigns/" + campaign.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save campaign.");
      setCampaign((old: Campaign) => ({ ...old, ...data.campaign }));
      setEditing(false); setNotice("Campaign changes saved and audit history recorded.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save campaign."); }
    finally { setBusy(false); }
  }

  async function saveManager() {
    setSavingManager(true); setNotice("");
    try {
      const response = await fetch("/api/admin/campaigns/" + campaign.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assignedManagerId: managerId || null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not assign campaign manager.");
      const assigned = managers.find((manager: Row) => manager.id === managerId) ?? null;
      setCampaign((old: Campaign) => ({ ...old, ...data.campaign, assignedManager: assigned }));
      setNotice(managerId ? "Campaign manager assigned." : "Campaign manager assignment cleared.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not assign campaign manager."); }
    finally { setSavingManager(false); }
  }

  async function saveNote(event: FormEvent) {
    event.preventDefault();
    if (note.trim().length < 2) return;
    setSavingNote(true); setNotice("");
    try {
      const response = await fetch("/api/admin/campaigns/" + campaign.id + "/notes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: noteCategory, note: note.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save internal note.");
      setCampaign((old: Campaign) => ({ ...old, auditEvents: [data.event, ...(old.auditEvents ?? [])] }));
      setNote("");
      setNotice("Internal note saved to campaign history.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save note."); }
    finally { setSavingNote(false); }
  }

  async function changeStatus(status: string) {
    const action = status === "PUBLISHED" ? "approve and publish" : status.toLowerCase();
    if (!window.confirm("Are you sure you want to " + action + " this campaign?")) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/admin/campaigns/" + campaign.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Campaign status could not be changed.");
      setCampaign((old: Campaign) => ({ ...old, ...data.campaign }));
      setNotice(status === "PUBLISHED" ? "Campaign approved and published. It is now eligible to appear in creator discovery." : "Campaign status updated.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Campaign status update failed."); }
    finally { setBusy(false); }
  }

  const brand = campaign.brand ?? {};
  const nav = [["overview", "Overview"], ["applicants", "All applicants (" + (campaign.applications?.length ?? 0) + ")"], ["selected", "Brand-approved (" + selected.length + ")"], ["activity", "Activity history"], ["notes", "Internal notes & calls"]] as const;

  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-8">
    <Link href="/dashboard/admin/campaigns" className="text-sm font-semibold text-slate-600 hover:text-slate-950">← Campaign management</Link>
    <header className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.16em] text-slate-500">Campaign review · {campaign.id}</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{campaign.title}</h1><p className="mt-2 text-sm text-slate-500">{brand.name ?? "Unknown brand"} · Updated {new Date(campaign.updatedAt).toLocaleString("en-IN")}</p></div>
        <Status value={campaign.status}/>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={() => setEditing(v => !v)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800">{editing ? "Close editor" : "Edit campaign"}</button>
        {campaign.status !== "PUBLISHED" && !["REJECTED", "CLOSED"].includes(campaign.status) && <button disabled={busy} onClick={() => void changeStatus("PUBLISHED")} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50">Approve & publish</button>}
        {campaign.status === "PUBLISHED" && <button disabled={busy} onClick={() => void changeStatus("PAUSED")} className="rounded-xl border border-amber-300 px-4 py-2.5 text-sm font-semibold text-amber-800 disabled:opacity-50">Pause campaign</button>}
        {!["REJECTED", "CLOSED", "PUBLISHED"].includes(campaign.status) && <button disabled={busy} onClick={() => void changeStatus("REJECTED")} className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 disabled:opacity-50">Reject</button>}
      </div>
      {notice && <p role="status" className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{notice}</p>}
    </header>

    {editing && <form onSubmit={save} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
      <div><h2 className="text-lg font-bold text-slate-950">Edit campaign</h2><p className="mt-1 text-sm text-slate-500">Admin can correct any campaign field directly. Every saved change is recorded in the audit log.</p></div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Campaign title"><input className={inputClass} value={form.title} onChange={e => update("title", e.target.value)} required maxLength={120}/></Field>
        <Field label="Promotion name"><input className={inputClass} value={form.promotionName} onChange={e => update("promotionName", e.target.value)}/></Field>
        <Field label="Campaign brief" wide><textarea className={areaClass} value={form.brief} onChange={e => update("brief", e.target.value)} required minLength={30} maxLength={5000}/></Field>
        <Field label="Promotion type"><select className={inputClass} value={form.promotionType} onChange={e => update("promotionType", e.target.value)}><option value="">Select type</option>{["PRODUCT_PROMOTION","SERVICE_PROMOTION","BUSINESS_PROMOTION","EVENT_PROMOTION","BRAND_AWARENESS"].map(v => <option key={v} value={v}>{pretty(v)}</option>)}</select></Field>
        <Field label="Promotion target"><select className={inputClass} value={form.promotionTarget} onChange={e => update("promotionTarget", e.target.value)}><option value="">Select target</option>{["PRODUCT","SERVICE","BUSINESS_STORE","EVENT","APP_WEBSITE"].map(v => <option key={v} value={v}>{pretty(v)}</option>)}</select></Field>
        <Field label="Objectives (one per line)"><textarea className={areaClass} value={form.objectives} onChange={e => update("objectives", e.target.value)}/></Field>
        <Field label="Campaign categories (one per line)"><textarea className={areaClass} value={form.categories} onChange={e => update("categories", e.target.value)} required/></Field>
        <Field label="Platforms (INSTAGRAM / YOUTUBE, one per line)"><textarea className={areaClass} value={form.platforms} onChange={e => update("platforms", e.target.value)} required/></Field>
        <Field label="Creator categories (one per line)"><textarea className={areaClass} value={form.creatorCategories} onChange={e => update("creatorCategories", e.target.value)} required/></Field>
        <Field label="Creator type"><select className={inputClass} value={form.creatorType} onChange={e => update("creatorType", e.target.value)}><option value="">Select</option>{["UGC","INFLUENCER","BOTH"].map(v => <option key={v} value={v}>{v}</option>)}</select></Field>
        <Field label="Compensation type"><select className={inputClass} value={form.compensationType} onChange={e => update("compensationType", e.target.value)}><option value="">Select</option>{["PAID","EXCHANGE","PAID_AND_EXCHANGE"].map(v => <option key={v} value={v}>{pretty(v)}</option>)}</select></Field>
        <Field label="Deliverables (one per line)"><textarea className={areaClass} value={form.deliverables} onChange={e => update("deliverables", e.target.value)} required/></Field>
        <Field label="Content formats (one per line)"><textarea className={areaClass} value={form.contentFormats} onChange={e => update("contentFormats", e.target.value)} required/></Field>
        <Field label="Minimum followers JSON" wide><textarea className={areaClass + " font-mono text-xs"} value={form.minimumFollowers} onChange={e => update("minimumFollowers", e.target.value)}/></Field>
        <Field label="Deliverable quantities JSON" wide><textarea className={areaClass + " font-mono text-xs"} value={form.deliverableQuantities} onChange={e => update("deliverableQuantities", e.target.value)}/></Field>
        <Field label="Location"><input className={inputClass} value={form.location} onChange={e => update("location", e.target.value)}/></Field>
        <Field label="Audience location"><input className={inputClass} value={form.audienceLocation} onChange={e => update("audienceLocation", e.target.value)}/></Field>
        <Field label="Campaign location type"><select className={inputClass} value={form.campaignLocationType} onChange={e => update("campaignLocationType", e.target.value)}><option value="">Select</option>{["ONLINE","SPECIFIC_CITY","MULTIPLE_CITIES","PAN_INDIA"].map(v => <option key={v} value={v}>{pretty(v)}</option>)}</select></Field>
        <Field label="Creator slots"><input className={inputClass} type="number" min="1" max="100" value={form.slots} onChange={e => update("slots", e.target.value)} required/></Field>
        <Field label="Minimum creator compensation (INR)"><input className={inputClass} type="number" min="0" value={form.budgetMin} onChange={e => update("budgetMin", e.target.value)}/></Field>
        <Field label="Maximum creator compensation (INR)"><input className={inputClass} type="number" min="0" value={form.budgetMax} onChange={e => update("budgetMax", e.target.value)}/></Field>
        <Field label="Total campaign budget (INR)"><input className={inputClass} type="number" min="1" value={form.totalBudget} onChange={e => update("totalBudget", e.target.value)}/></Field>
        <Field label="Product / service value (INR)"><input className={inputClass} type="number" min="0" value={form.productValue} onChange={e => update("productValue", e.target.value)}/></Field>
        <Field label="Product delivery required"><select className={inputClass} value={form.productDeliveryRequired} onChange={e => update("productDeliveryRequired", e.target.value)}><option value="">Not specified</option><option value="true">Yes</option><option value="false">No</option></select></Field>
        <Field label="Campaign cover image URL" wide><input className={inputClass} type="url" value={form.coverImageUrl} onChange={e => update("coverImageUrl", e.target.value)}/></Field>
        <Field label="Application deadline"><input className={inputClass} type="datetime-local" value={form.applicationDeadline} onChange={e => update("applicationDeadline", e.target.value)}/></Field>
        <Field label="Campaign start"><input className={inputClass} type="datetime-local" value={form.startDate} onChange={e => update("startDate", e.target.value)}/></Field>
        <Field label="Campaign end"><input className={inputClass} type="datetime-local" value={form.endDate} onChange={e => update("endDate", e.target.value)}/></Field>
      </div>
      <div className="flex flex-wrap gap-2"><button disabled={busy} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50">{busy ? "Saving…" : "Save campaign changes"}</button><button type="button" onClick={() => { setForm(makeForm(campaign)); setEditing(false); }} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700">Cancel</button></div>
    </form>}

    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,.8fr)]">
      <div className="rounded-3xl border border-slate-200 bg-white p-5">
        <h2 className="font-bold text-slate-950">Campaign workspace</h2>
        <nav className="mt-4 flex flex-wrap gap-2">{nav.map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={"rounded-full px-4 py-2 text-sm font-semibold " + (tab === key ? "bg-blue-700 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50")}>{label}</button>)}</nav>
        {tab === "overview" && <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {[["Objective", campaign.objectives?.join(", ") || "Not specified"],["Categories", campaign.categories?.join(", ") || "Not specified"],["Platforms", campaign.platforms?.map(pretty).join(", ") || "Not specified"],["Creator categories", campaign.creatorCategories?.join(", ") || "Not specified"],["Creator requirement", String(campaign.slots ?? 1) + " creator slot(s)"],["Compensation", pretty(campaign.compensationType)],["Creator budget", money(campaign.budgetMin) + " – " + money(campaign.budgetMax)],["Total budget", money(campaign.totalBudget)],["Location", campaign.location || campaign.audienceLocation || "Not specified"],["Timeline", [campaign.startDate && new Date(campaign.startDate).toLocaleDateString("en-IN"), campaign.endDate && new Date(campaign.endDate).toLocaleDateString("en-IN")].filter(Boolean).join(" – ") || "Not specified"],["Application deadline", campaign.applicationDeadline ? new Date(campaign.applicationDeadline).toLocaleString("en-IN") : "Not specified"],["Deliverables", (Array.isArray(campaign.deliverables) ? campaign.deliverables : []).join(", ") || "Not specified"]].map(([label,value]) => <div key={label} className="border-b border-slate-100 pb-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{value}</p></div>)}
          <div className="sm:col-span-2"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Full brief</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{campaign.brief}</p></div><div className="sm:col-span-2"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Campaign reference attachments</p><div className="mt-2 flex flex-wrap gap-2">{(campaign.briefAttachments ?? []).map((file: Row) => <a key={file.id} href={file.url} target="_blank" rel="noreferrer" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-blue-700 underline">{file.fileName} · {(file.bytes / 1024 / 1024).toFixed(1)} MB</a>)}{!(campaign.briefAttachments ?? []).length && <span className="text-sm text-slate-500">No campaign attachments.</span>}</div></div>
        </div>}
        {tab === "applicants" && <div className="mt-5 space-y-3">{(campaign.applications ?? []).map((app: Row) => <article key={app.id} className="rounded-2xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-950">{app.creatorProfile?.displayName || app.creatorProfile?.user?.name || "Creator"}</h3><p className="mt-1 text-xs text-slate-500">{app.creatorProfile?.user?.email ?? "No email"} · {app.creatorProfile?.city ?? "Location not set"}{app.creatorProfile?.state ? ", " + app.creatorProfile.state : ""} · Categories: {(app.creatorProfile?.categories ?? []).join(", ") || "Not set"}</p><p className="mt-1 text-xs text-slate-700">Phone: {app.creatorProfile?.user?.contactPhone || "Not provided"}</p></div><Status value={app.status}/></div>
          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{app.pitch || "No application pitch."}</p>
          <div className="mt-3 flex flex-wrap gap-2">{(app.creatorProfile?.socialAccounts ?? []).map((social: Row) => <a key={social.id} href={social.profileUrl} target="_blank" rel="noreferrer" className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-700">{pretty(social.platform)} · @{social.handle} · {(social.followers ?? 0).toLocaleString("en-IN")} followers</a>)}</div>
          <p className="mt-3 text-sm font-semibold text-slate-800">Creator initial offer: {money(app.proposedRate)}</p>
          <details className="mt-3 rounded-xl bg-slate-50 p-3"><summary className="cursor-pointer text-sm font-semibold text-slate-700">Negotiation history ({app.negotiationOffers?.length ?? 0} offers)</summary><div className="mt-3 space-y-2">{(app.negotiationOffers ?? []).map((offer: Row) => <div key={offer.id} className="rounded-lg border border-slate-200 bg-white p-3"><div className="flex flex-wrap justify-between gap-2"><b className="text-sm">{money(offer.amount)}</b><span className="text-xs text-slate-500">{pretty(offer.proposedByRole)} · {pretty(offer.status)} · {new Date(offer.createdAt).toLocaleString("en-IN")}</span></div>{offer.notes && <p className="mt-1 text-sm text-slate-600">{offer.notes}</p>}<p className="mt-1 text-xs text-slate-500">Deliverables: {typeof offer.deliverables === "string" ? offer.deliverables : JSON.stringify(offer.deliverables)}</p></div>)}{!app.negotiationOffers?.length && <p className="text-sm text-slate-500">No negotiation offers recorded.</p>}</div></details>
        </article>)}{!campaign.applications?.length && <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No creators have applied yet.</p>}</div>}
        {tab === "selected" && <div className="mt-5 space-y-3">{selected.map((app: Row) => <article key={app.id} className="rounded-2xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-semibold text-slate-950">{app.creatorProfile?.displayName || app.creatorProfile?.user?.name || "Creator"}</h3><p className="mt-1 text-xs text-slate-500">{app.creatorProfile?.user?.email} · {app.creatorProfile?.user?.contactPhone || "No phone"}</p><p className="mt-1 text-xs text-slate-500">{[app.creatorProfile?.city, app.creatorProfile?.state].filter(Boolean).join(", ") || "Location not set"} · Categories: {(app.creatorProfile?.categories ?? []).join(", ") || "Not set"}</p><div className="mt-2 flex flex-wrap gap-2">{(app.creatorProfile?.socialAccounts ?? []).map((social: Row) => <a key={social.id} href={social.profileUrl} target="_blank" rel="noreferrer" className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-700">{pretty(social.platform)} · @{social.handle} · {(social.followers ?? 0).toLocaleString("en-IN")}</a>)}</div></div><Status value={app.collaboration?.status ?? app.status}/></div><div className="mt-3 grid gap-2 sm:grid-cols-3"><div><p className="text-xs text-slate-400">Final agreed amount</p><p className="font-semibold">{money(app.collaboration?.agreedAmount ?? app.negotiationOffers?.find((o: Row) => o.status === "ACCEPTED")?.amount)}</p></div><div><p className="text-xs text-slate-400">Collaboration ID</p><p className="break-all text-xs font-medium">{app.collaboration?.id ?? "Not created"}</p></div><div><p className="text-xs text-slate-400">Operational owner</p><p className="text-sm">{app.collaboration?.assignment?.manager?.name ?? "Awaiting assignment"}</p></div></div><details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-slate-600">Negotiation history</summary><div className="mt-2 space-y-1">{(app.negotiationOffers ?? []).map((o: Row) => <p key={o.id} className="text-xs text-slate-500">{pretty(o.proposedByRole)} · {money(o.amount)} · {pretty(o.status)}</p>)}</div></details></article>)}{!selected.length && <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">No brand-approved creators yet.</p>}</div>}
        {tab === "activity" && <div className="mt-5 space-y-3">{(campaign.auditEvents ?? []).map((event: Row) => <div key={event.id} className="border-b border-slate-100 pb-3"><div className="flex flex-wrap justify-between gap-2"><b className="text-sm">{pretty(event.action)}</b><time className="text-xs text-slate-500">{new Date(event.createdAt).toLocaleString("en-IN")}</time></div><p className="mt-1 text-xs text-slate-500">{event.actor?.name ?? "System"} · {event.entityType}</p>{event.metadata && <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">{JSON.stringify(event.metadata, null, 2)}</pre>}</div>)}{!campaign.auditEvents?.length && <p className="text-sm text-slate-500">No campaign activity recorded.</p>}</div>}
        {tab === "notes" && <div className="mt-5 space-y-5">
          <form onSubmit={saveNote} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="font-semibold text-slate-950">Record a brand call or internal note</h3>
            <p className="mt-1 text-xs text-slate-500">Record what was confirmed, what Buildin changed, and any follow-up needed. These notes are visible only to authorized Buildin staff.</p>
            <select value={noteCategory} onChange={e => setNoteCategory(e.target.value)} className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm sm:max-w-xs">
              <option value="BRAND_CALL">Brand call</option><option value="CAMPAIGN_REVIEW">Campaign review</option><option value="FOLLOW_UP">Follow-up</option><option value="OTHER">Other internal note</option>
            </select>
            <textarea value={note} onChange={e => setNote(e.target.value)} minLength={2} maxLength={2000} required placeholder="Call summary, confirmed campaign changes, next action…" className="mt-3 min-h-28 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-slate-500"/>
            <button disabled={savingNote || note.trim().length < 2} className="mt-3 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50">{savingNote ? "Saving…" : "Save internal note"}</button>
          </form>
          <div className="space-y-3">{(campaign.auditEvents ?? []).filter((event: Row) => event.action === "CAMPAIGN_INTERNAL_NOTE_ADDED").map((event: Row) => <article key={event.id} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-2"><b className="text-sm">{pretty(event.metadata?.category ?? "OTHER")}</b><time className="text-xs text-slate-500">{new Date(event.createdAt).toLocaleString("en-IN")}</time></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{event.metadata?.note}</p><p className="mt-2 text-xs text-slate-400">Added by {event.actor?.name ?? "Buildin staff"}</p></article>)}{!(campaign.auditEvents ?? []).some((event: Row) => event.action === "CAMPAIGN_INTERNAL_NOTE_ADDED") && <p className="text-sm text-slate-500">No internal notes or call records yet.</p>}</div>
        </div>}
      </div>
      <aside className="space-y-4">
        <section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-bold text-slate-950">Brand details</h2><p className="mt-3 text-lg font-semibold">{brand.name ?? "Unknown brand"}</p><p className="text-xs text-slate-500">{brand.industry ?? "Industry not specified"}</p>
          <div className="mt-4 space-y-3 text-sm"><div><p className="text-xs text-slate-400">Contact person</p><p>{brand.contactName || brand.members?.[0]?.user?.name || "Not provided"}</p></div><div><p className="text-xs text-slate-400">Phone number</p>{brand.phone || brand.members?.[0]?.user?.contactPhone ? <a className="font-semibold text-blue-700 underline" href={"tel:" + (brand.phone || brand.members?.[0]?.user?.contactPhone)}>{brand.phone || brand.members?.[0]?.user?.contactPhone}</a> : <p>Not provided</p>}</div><div><p className="text-xs text-slate-400">Email</p><p>{brand.contactEmail || brand.members?.[0]?.user?.email || "Not provided"}</p></div><div><p className="text-xs text-slate-400">Website</p>{brand.website ? <a className="break-all text-blue-700 underline" href={brand.website} target="_blank" rel="noreferrer">{brand.website}</a> : <p>Not provided</p>}</div><div><p className="text-xs text-slate-400">Address</p><p>{[brand.address,brand.city,brand.state].filter(Boolean).join(", ") || "Not provided"}</p></div><div><p className="text-xs text-slate-400">GSTIN</p><p>{brand.gstin || "Not provided"}</p></div><div><p className="text-xs text-slate-400">Brand account owner</p><p>{brand.members?.[0]?.user?.name ?? "Not available"} · {brand.members?.[0]?.user?.email ?? "—"}</p></div></div>
        </section>
        <section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-bold text-slate-950">Campaign manager</h2><p className="mt-2 text-xs text-slate-500">Assign a Buildin team member to handle brand clarification and campaign follow-up.</p>{canAssignManager ? <><select value={managerId} onChange={e => setManagerId(e.target.value)} className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">Unassigned</option>{managers.map((manager: Row) => <option key={manager.id} value={manager.id}>{manager.name} · {manager.email}</option>)}</select><button disabled={savingManager || managerId === (campaign.assignedManagerId ?? "")} onClick={() => void saveManager()} className="mt-3 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50">{savingManager ? "Saving…" : "Save manager assignment"}</button></> : <p className="mt-3 text-sm font-semibold text-slate-800">{campaign.assignedManager?.name ?? "Not assigned"}</p>}</section>
        <section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-bold text-slate-950">Review summary</h2><div className="mt-4 space-y-3 text-sm"><div className="flex justify-between"><span className="text-slate-500">Applications</span><b>{campaign.applications?.length ?? 0}</b></div><div className="flex justify-between"><span className="text-slate-500">Brand-approved</span><b>{selected.length}</b></div><div className="flex justify-between"><span className="text-slate-500">Funded collaborations</span><b>{selected.length}</b></div><div className="flex justify-between"><span className="text-slate-500">Creator slots</span><b>{campaign.slots}</b></div><div className="flex justify-between"><span className="text-slate-500">Budget</span><b>{money(campaign.totalBudget)}</b></div></div><p className="mt-4 text-xs leading-5 text-slate-500">Only campaigns with status Published are returned by creator discovery. Approval is recorded against this campaign version.</p></section>
      </aside>
    </section>
  </main>;
}