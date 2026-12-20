import { CollaborationActivityManager } from "@/components/collaboration-activity-manager";
import { CollaborationTaskManager } from "@/components/collaboration-task-manager";
import { CollaborationPayoutPanel } from "@/components/collaboration-payout-panel";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { isStaffRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { CollaborationOperationsControls } from "@/components/collaboration-operations-controls";

export const dynamic = "force-dynamic";
const money=(n:number|null|undefined)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n??0);

export default async function CollaborationOperationsDetail({params}:{params:Promise<{id:string}>}) {
  const actor=await getCurrentUser();
  if(!actor||!isStaffRole(actor.role)) redirect("/dashboard");
  const {id}=await params;
  const item=await prisma.collaboration.findFirst({
    where:{id,...(actor.role==="CAMPAIGN_MANAGER"?{assignment:{managerId:actor.id}}:{})},
    include:{
      campaign:{select:{title:true,brand:{select:{name:true,phone:true,contactName:true,contactEmail:true,website:true,address:true,city:true,state:true,members:{take:1,orderBy:{createdAt:"asc"},select:{user:{select:{name:true,email:true,contactPhone:true}}}}}}}},
      creatorProfile:{select:{id:true,displayName:true,user:{select:{name:true,email:true,contactPhone:true}}}},
      assignment:{include:{manager:{select:{id:true,name:true,email:true}}}},
      pricing:true,
      logistics:true,
      deliverables:{orderBy:{createdAt:"asc"},include:{submissions:{orderBy:{version:"desc"},take:3,include:{attachments:true}}}},
      agreement:{include:{versions:{orderBy:{version:"desc"},take:5}}},
    }
  });
  if(!item) notFound();
  const isFinance=["ADMIN","SUPER_ADMIN","FINANCE_MANAGER"].includes(actor.role);
  const creatorName=item.creatorProfile.displayName||item.creatorProfile.user.name;
  const creatorPayable=(item.pricing?.creatorCompensation??item.agreedAmount??0)-(item.pricing?.creatorPlatformFee??0);
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
    <Link href="/dashboard/admin/operations" className="text-sm font-semibold text-blue-700">← Operations queue</Link>
    <header className="rounded-2xl border border-slate-200 bg-white p-6">
      <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Managed collaboration</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-950">{item.campaign.title}</h1>
      <p className="mt-2 text-sm text-slate-500">{item.campaign.brand.name} · {creatorName} · {item.status.replaceAll("_"," ")}</p>
    </header>
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Brand contact</h2><p className="mt-3 text-sm font-semibold">{item.campaign.brand.contactName||item.campaign.brand.members[0]?.user.name||item.campaign.brand.name}</p><p className="mt-1 text-sm text-slate-600">{item.campaign.brand.contactEmail||item.campaign.brand.members[0]?.user.email||"No email"}</p><p className="mt-1 text-sm">{item.campaign.brand.phone||item.campaign.brand.members[0]?.user.contactPhone?<a className="font-semibold text-blue-700 underline" href={"tel:"+(item.campaign.brand.phone||item.campaign.brand.members[0]?.user.contactPhone)}>{item.campaign.brand.phone||item.campaign.brand.members[0]?.user.contactPhone}</a>:"No phone number"}</p><p className="mt-1 text-xs text-slate-500">{[item.campaign.brand.address,item.campaign.brand.city,item.campaign.brand.state].filter(Boolean).join(", ")}</p></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Creator contact</h2><p className="mt-3 text-sm font-semibold">{creatorName}</p><p className="mt-1 text-sm text-slate-600">{item.creatorProfile.user.email}</p><p className="mt-1 text-sm">{item.creatorProfile.user.contactPhone?<a className="font-semibold text-blue-700 underline" href={"tel:"+item.creatorProfile.user.contactPhone}>{item.creatorProfile.user.contactPhone}</a>:"No phone number"}</p></div>
    </section>
    <CollaborationOperationsControls collaborationId={id} canAssign={["ADMIN","SUPER_ADMIN"].includes(actor.role)} canSetPricing={isFinance} currentManagerId={item.assignment?.managerId??null} currentManagerName={item.assignment?.manager.name??null} agreedAmount={item.agreedAmount??0} />
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Assignment</h2>
        <p className="mt-2 text-sm text-slate-600">{item.assignment?.manager.name??"No campaign manager assigned"}</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Pricing breakdown</h2>
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Creator compensation</span><b>{money(item.pricing?.creatorCompensation??item.agreedAmount)}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Brand platform fee</span><b>{money(item.pricing?.brandPlatformFee)}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Creator platform fee</span><b>{money(item.pricing?.creatorPlatformFee)}</b></div>
          <div className="flex justify-between"><span className="text-slate-500">Management fee</span><b>{money(item.pricing?.managementFee)}</b></div>
          <div className="mt-3 border-t border-slate-100 pt-3 flex justify-between text-base"><b>Brand total before taxes</b><b>{money((item.pricing?.creatorCompensation??item.agreedAmount??0)+(item.pricing?.brandPlatformFee??0)+(item.pricing?.managementFee??0))}</b></div>
          <div className="flex justify-between text-sm"><span className="text-slate-500">Creator wallet payout</span><b>{money(creatorPayable)}</b></div>
        </div>
      </div>
    </section>
    <CollaborationTaskManager collaborationId={id} />
    <CollaborationActivityManager collaborationId={id} deliverables={item.deliverables.map(d => ({ id: d.id, title: d.title, status: d.status }))} />
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Logistics</h2><p className="mt-3 text-sm text-slate-600">Location: {item.logistics?.shootLocation??"Not set"}</p><p className="mt-1 text-sm text-slate-600">Shoot: {item.logistics?.shootAt?.toLocaleString("en-IN")??"Not scheduled"}</p><p className="mt-1 text-sm text-slate-600">Product: {item.logistics?.shipmentStatus??"Not configured"}</p></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Agreement</h2><p className="mt-3 text-sm text-slate-600">{item.agreement?.title??"Agreement not prepared"}</p><p className="mt-1 text-xs text-slate-500">Status: {item.agreement?.status??"Not started"}</p><p className="mt-1 text-xs text-slate-500">Version: {item.agreement?.currentVersion??"—"}</p><p className="mt-3 text-xs text-slate-400">Final agreement acceptance is required before payment activation.</p></div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Deliverable history</h2>
      {item.deliverables.length?<div className="mt-3 space-y-3">{item.deliverables.map(d=><div key={d.id} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-3"><b className="text-sm">{d.title}</b><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{d.status.replaceAll("_"," ")}</span></div><p className="mt-1 text-xs text-slate-500">{d.submissions.length} submission version(s)</p>{d.submissions.map(sub=><div key={sub.id} className="mt-3 rounded-lg bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500"><span>Version {sub.version}</span><span>{sub.createdAt.toLocaleString("en-IN")}</span></div>{sub.note&&<p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{sub.note}</p>}<a href={sub.assetUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block break-all text-sm font-semibold text-blue-700 underline">Open published deliverable</a>{sub.attachments.length>0&&<div className="mt-2 flex flex-wrap gap-2">{sub.attachments.map(file=><a key={file.id} href={file.url} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">{file.fileName} · Open</a>)}</div>}</div>)}</div>)}</div>:<p className="mt-3 text-sm text-slate-500">No deliverables recorded yet.</p>}
    </section>
    <CollaborationPayoutPanel collaborationId={id} initialStatus={item.status} creatorName={creatorName} creatorPayable={creatorPayable} canPay={isFinance} deliverables={item.deliverables.map(d=>({id:d.id,title:d.title,assetUrl:d.assetUrl,latestSubmissionUrl:d.submissions[0]?.assetUrl??null}))}/>
  </main>;
}
