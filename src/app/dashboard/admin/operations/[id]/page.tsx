import Link from "next/link";
import { CollaborationOperationsControls } from "@/components/collaboration-operations-controls";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { isStaffRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const money=(n:number|null|undefined)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n??0);

export default async function CollaborationOperationsDetail({params}:{params:Promise<{id:string}>}) {
  const actor=await getCurrentUser();
  if(!actor||!isStaffRole(actor.role)) redirect("/dashboard");
  const {id}=await params;
  const item=await prisma.collaboration.findFirst({
    where:{id,...(actor.role==="CAMPAIGN_MANAGER"?{assignment:{managerId:actor.id}}:{})},
    include:{
      campaign:{select:{title:true,brand:{select:{name:true}}}},
      creatorProfile:{select:{displayName:true,user:{select:{name:true,email:true}}}},
      assignment:{include:{manager:{select:{id:true,name:true,email:true}}}},
      pricing:true,
      tasks:{orderBy:[{dueAt:"asc"},{createdAt:"asc"}],include:{assignee:{select:{name:true}}}},
      logistics:true,
      deliverables:{orderBy:{createdAt:"asc"},include:{submissions:{orderBy:{version:"desc"},take:3}}},
      agreement:{include:{versions:{orderBy:{version:"desc"},take:5}}},
    }
  });
  if(!item) notFound();
  const managers=actor.role==="CAMPAIGN_MANAGER"?[]:await prisma.user.findMany({where:{role:"CAMPAIGN_MANAGER",status:"ACTIVE"},select:{id:true,name:true,email:true},orderBy:{name:"asc"}});
  const isFinance=["ADMIN","SUPER_ADMIN","FINANCE_MANAGER"].includes(actor.role);
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
    <Link href="/dashboard/admin/operations" className="text-sm font-semibold text-blue-700">← Operations queue</Link>
    <header className="rounded-2xl border border-slate-200 bg-white p-6">
      <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Managed collaboration</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-950">{item.campaign.title}</h1>
      <p className="mt-2 text-sm text-slate-500">{item.campaign.brand.name} · {item.creatorProfile.displayName||item.creatorProfile.user.name} · {item.status.replaceAll("_"," ")}</p>
    </header>
    <CollaborationOperationsControls collaborationId={id} canAssign={["ADMIN","SUPER_ADMIN"].includes(actor.role)} canSetPricing={isFinance} currentManagerId={item.assignment?.managerId??null} currentManagerName={item.assignment?.manager.name??null} agreedAmount={item.agreedAmount??0} />
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Assignment</h2>
        <p className="mt-2 text-sm text-slate-600">{item.assignment?.manager.name??"No campaign manager assigned"}</p>
        {managers.length>0&&<form action="/api/admin/collaborations/assignment" method="post" className="mt-4 flex flex-wrap gap-2">
          <select name="managerId" defaultValue={item.assignment?.managerId??""} className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="" disabled>Select manager</option>{managers.map(m=><option key={m.id} value={m.id}>{m.name} · {m.email}</option>)}</select>
          <span className="text-xs text-slate-400 self-center">Use the assignment API: PUT /api/admin/collaborations/{id}/assignment</span>
        </form>}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Pricing breakdown</h2>
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Creator compensation</span><b>{money(item.pricing?.creatorCompensation??item.agreedAmount)}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Brand platform fee (5%)</span><b>{money(item.pricing?.brandPlatformFee)}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Creator platform fee (0%)</span><b>{money(item.pricing?.creatorPlatformFee)}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Management fee</span><b>{money(item.pricing?.managementFee)}</b></div>
          <div className="mt-3 border-t border-slate-100 pt-3 flex justify-between text-base"><b>Brand total before taxes</b><b>{money((item.pricing?.creatorCompensation??item.agreedAmount??0)+(item.pricing?.brandPlatformFee??0)+(item.pricing?.managementFee??0))}</b></div>
        </div>
        {!isFinance&&<p className="mt-3 text-xs text-slate-400">Pricing changes are restricted to finance staff and administrators.</p>}
      </div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Operational tasks</h2>
      {item.tasks.length?<div className="mt-4 divide-y divide-slate-100">{item.tasks.map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div><p className="font-medium">{t.title}</p><p className="text-xs text-slate-500">{t.assignee?.name??"Unassigned"} · {t.priority} · {t.dueAt?.toLocaleDateString("en-IN")??"No due date"}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{t.status.replaceAll("_"," ")}</span></div>)}</div>:<p className="mt-3 text-sm text-slate-500">No tasks created yet. Use POST /api/admin/collaborations/{id}/tasks.</p>}
    </section>
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Logistics</h2><p className="mt-3 text-sm text-slate-600">Location: {item.logistics?.shootLocation??"Not set"}</p><p className="mt-1 text-sm text-slate-600">Shoot: {item.logistics?.shootAt?.toLocaleString("en-IN")??"Not scheduled"}</p><p className="mt-1 text-sm text-slate-600">Product: {item.logistics?.shipmentStatus??"Not configured"}</p><p className="mt-3 text-xs text-slate-400">Manage through PUT /api/admin/collaborations/{id}/logistics.</p></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Agreement</h2><p className="mt-3 text-sm text-slate-600">{item.agreement?.title??"Agreement not prepared"}</p><p className="mt-1 text-xs text-slate-500">Status: {item.agreement?.status??"Not started"}</p><p className="mt-1 text-xs text-slate-500">Version: {item.agreement?.currentVersion??"—"}</p><p className="mt-3 text-xs text-slate-400">Final agreement acceptance is required before payment activation.</p></div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Deliverables and submissions</h2>
      {item.deliverables.length?<div className="mt-3 space-y-3">{item.deliverables.map(d=><div key={d.id} className="rounded-xl bg-slate-50 p-3"><div className="flex justify-between gap-3"><b className="text-sm">{d.title}</b><span className="text-xs">{d.status}</span></div><p className="mt-1 text-xs text-slate-500">{d.submissions.length} recent submission version(s)</p></div>)}</div>:<p className="mt-3 text-sm text-slate-500">No deliverables recorded.</p>}
    </section>
  </main>;
}
