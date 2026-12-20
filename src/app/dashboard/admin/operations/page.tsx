import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { isStaffRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const currency = (amount: number | null | undefined) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount ?? 0);

export default async function OperationsPage() {
  const actor = await getCurrentUser();
  if (!actor || !isStaffRole(actor.role)) redirect("/dashboard");
  const where = actor.role === "CAMPAIGN_MANAGER" ? { assignment: { managerId: actor.id } } : {};
  const [active, awaiting, unassigned, overdue, readyForPayout, readyToStart, collaborations] = await Promise.all([
    prisma.collaboration.count({ where: { ...where, status: { in: ["ACTIVE"] } } }),
    prisma.collaboration.count({ where: { ...where, status: { in: ["AGREEMENT_PENDING", "AWAITING_PAYMENT"] } } }),
    actor.role === "CAMPAIGN_MANAGER" ? Promise.resolve(0) : prisma.collaboration.count({ where: { status: { in: ["READY_TO_START", "AWAITING_PAYMENT", "AGREEMENT_PENDING"] }, assignment: null } }),
    prisma.campaignTask.count({ where: { ...(actor.role === "CAMPAIGN_MANAGER" ? { assigneeId: actor.id } : {}), status: { not: "COMPLETED" }, dueAt: { lt: new Date() } } }),
    prisma.collaboration.count({ where: { ...where, status: "READY_FOR_PAYOUT" } }),
    prisma.collaboration.count({ where: { ...where, status: "READY_TO_START" } }),
    prisma.collaboration.findMany({
      where: { ...where, status: { notIn: ["CANCELLED", "COMPLETED"] } },
      orderBy: { updatedAt: "desc" }, take: 30,
      select: { id: true, status: true, agreedAmount: true, updatedAt: true, campaign: { select: { title: true, brand: { select: { name: true } } } }, creatorProfile: { select: { displayName: true, user: { select: { name: true } } } }, assignment: { select: { manager: { select: { name: true } } } }, pricing: { select: { brandPlatformFee: true, managementFee: true } } },
    }),
  ]);
  const cards = [{ label: "Active managed collaborations", value: active }, { label: "Awaiting agreement / payment", value: awaiting }, { label: "Awaiting manager takeover", value: readyToStart }, { label: "Unassigned collaborations", value: unassigned }, { label: "Ready for payout", value: readyForPayout }, { label: "Overdue tasks", value: overdue }];
  return <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-8">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-600">Buildin operations</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Managed collaborations</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Execution is coordinated by Buildin. Review each collaboration, assign its manager, set the fee quote and track operational work.</p></div>
      <Link href="/dashboard/admin" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Admin dashboard</Link>
    </div>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">{cards.map(card => <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{card.label}</p><p className="mt-3 text-3xl font-bold tabular-nums text-slate-950">{card.value}</p></div>)}</section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-950">Open work queue</h2><p className="mt-1 text-xs text-slate-500">Select a collaboration to inspect its agreement, pricing, manager, tasks, support and logistics.</p></div>
      {collaborations.length ? <div className="divide-y divide-slate-100">{collaborations.map(item => <Link key={item.id} href={`/dashboard/admin/operations/${item.id}`} className="grid gap-3 px-5 py-4 transition hover:bg-slate-50 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
        <div className="min-w-0"><p className="truncate font-semibold text-slate-900">{item.campaign.title}</p><p className="mt-1 text-xs text-slate-500">{item.campaign.brand.name} · {item.creatorProfile.displayName || item.creatorProfile.user.name}</p><p className="mt-1 text-xs text-slate-500">Manager: {item.assignment?.manager.name ?? "Not assigned"}</p></div>
        <div className="text-sm text-slate-600"><p>Creator {currency(item.agreedAmount)}</p><p className="text-xs text-slate-400">Platform {currency(item.pricing?.brandPlatformFee)} · Management {currency(item.pricing?.managementFee)}</p></div>
        <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{item.status.replaceAll("_"," ")}</span>
      </Link>)}</div> : <p className="px-5 py-12 text-center text-sm text-slate-500">No open collaborations in your queue.</p>}
    </section>
  </main>;
}
