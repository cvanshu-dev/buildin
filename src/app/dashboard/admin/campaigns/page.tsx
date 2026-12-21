import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const statuses = ["ALL", "PENDING_REVIEW", "DRAFT", "PUBLISHED", "PAUSED", "REJECTED", "CLOSED"];
const pretty = (s: string) => s.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());
const money = (n: number | null | undefined) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n ?? 0);

export default async function CampaignManagementPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const actor = await getCurrentUser();
  if (!actor || !["ADMIN", "SUPER_ADMIN", "CAMPAIGN_MANAGER"].includes(actor.role)) redirect("/dashboard");
  const params = await searchParams;
  const status = statuses.includes(params.status ?? "ALL") ? params.status ?? "ALL" : "ALL";
  const where = { ...(status !== "ALL" ? { status } : {}), ...(actor.role === "CAMPAIGN_MANAGER" ? { assignedManagerId: actor.id } : {}) };
  const [campaigns, pending, published, all] = await Promise.all([
    prisma.campaign.findMany({ where, orderBy: [{ status: "asc" }, { updatedAt: "desc" }], take: 100, include: { brand: { select: { name: true, phone: true, contactName: true, contactEmail: true } }, assignedManager: { select: { name: true } }, _count: { select: { applications: true, collaborations: true } } } }),
    prisma.campaign.count({ where: { ...(actor.role === "CAMPAIGN_MANAGER" ? { assignedManagerId: actor.id } : {}), status: "PENDING_REVIEW" } }),
    prisma.campaign.count({ where: { ...(actor.role === "CAMPAIGN_MANAGER" ? { assignedManagerId: actor.id } : {}), status: "PUBLISHED" } }),
    prisma.campaign.count({ where: actor.role === "CAMPAIGN_MANAGER" ? { assignedManagerId: actor.id } : {} }),
  ]);
  return <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-8">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-slate-500">Marketplace control</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Campaign management</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Review complete campaign and brand details, make corrections directly, and publish only after admin approval.</p></div><Link href="/dashboard/admin" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Admin dashboard</Link></div>
    <section className="grid gap-3 sm:grid-cols-3"><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Total campaigns</p><p className="mt-2 text-3xl font-bold">{all}</p></div><div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><p className="text-xs text-amber-800">Pending review</p><p className="mt-2 text-3xl font-bold text-amber-950">{pending}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Published</p><p className="mt-2 text-3xl font-bold">{published}</p></div></section>
    <nav className="flex flex-wrap gap-2">{statuses.map(s => <Link key={s} href={s === "ALL" ? "/dashboard/admin/campaigns" : "/dashboard/admin/campaigns?status=" + s} className={"rounded-full px-4 py-2 text-sm font-semibold transition " + (status === s ? "bg-blue-700 text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50")}>{s === "ALL" ? "All campaigns" : pretty(s)}</Link>)}</nav>
    <section className="space-y-3">{campaigns.map(c => <article key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300">
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-slate-400">{c.id}</p><h2 className="mt-1 text-lg font-bold text-slate-950">{c.title}</h2><p className="mt-1 text-sm text-slate-600">{c.brand.name} · {pretty(c.managementMode)}</p><p className="mt-1 text-xs text-slate-500">{(c.platforms ?? []).map(pretty).join(", ") || "Platforms not set"} · {(c.categories ?? []).join(", ") || "Categories not set"} · {c.slots} creator slot(s)</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{pretty(c.status)}</span></div>
      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4"><div><p className="text-xs text-slate-400">Brand contact</p><p>{c.brand.contactName || "Not provided"}</p><p className="text-xs text-slate-600">{c.brand.phone || "No phone number"}</p></div><div><p className="text-xs text-slate-400">Applications</p><p className="font-semibold">{c._count.applications}</p></div><div><p className="text-xs text-slate-400">Creator collaborations</p><p className="font-semibold">{c._count.collaborations}</p></div><div><p className="text-xs text-slate-400">Budget / manager</p><p>{money(c.budgetMin)} – {money(c.budgetMax)}</p><p className="text-xs text-slate-500">{c.assignedManager?.name ?? "No campaign manager assigned"}</p></div></div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><p className="text-xs text-slate-400">Last updated {c.updatedAt.toLocaleString("en-IN")}</p><Link href={"/dashboard/admin/campaigns/" + c.id} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800">Open campaign workspace <span aria-hidden="true">→</span></Link></div>
    </article>)}{!campaigns.length && <p className="rounded-2xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500">No campaigns in this view.</p>}</section>
  </main>;
}
