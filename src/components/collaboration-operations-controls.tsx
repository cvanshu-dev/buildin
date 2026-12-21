"use client";

import { useEffect, useState } from "react";

type Manager = { id: string; name: string; email: string; role?: string; status?: string };
export function CollaborationOperationsControls({
  collaborationId, canAssign, canSetPricing, canActivate, currentStatus, currentManagerId, currentManagerName, agreedAmount,
}: {
  collaborationId: string; canAssign: boolean; canSetPricing: boolean; canActivate: boolean; currentStatus: string;
  currentManagerId: string | null; currentManagerName: string | null; agreedAmount: number;
}) {
  const [managers,setManagers]=useState<Manager[]>([]);
  const [managerId,setManagerId]=useState(currentManagerId??"");
  const [managementFee,setManagementFee]=useState("0");
  const [managementFeeNote,setManagementFeeNote]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [quote,setQuote]=useState<{brandPlatformFee:number;creatorPlatformFee:number;managementFee:number;brandTotalBeforeTaxes:number;creatorNetBeforeTaxes:number}|null>(null);
  const money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
  useEffect(()=>{if(canAssign)fetch("/api/admin/staff",{cache:"no-store"}).then(r=>r.json()).then(d=>setManagers((d.staff??[]).filter((staff:Manager)=>["CAMPAIGN_MANAGER","ADMIN","SUPER_ADMIN"].includes(staff.role??"")&&staff.status==="ACTIVE"))).catch(()=>setManagers([]));},[canAssign]);
  useEffect(()=>{fetch("/api/admin/collaborations/"+collaborationId+"/pricing",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(d.pricing){setManagementFee(String(d.pricing.managementFee));setManagementFeeNote(d.pricing.managementFeeNote??"");setQuote({brandPlatformFee:d.pricing.brandPlatformFee,creatorPlatformFee:d.pricing.creatorPlatformFee,managementFee:d.pricing.managementFee,brandTotalBeforeTaxes:d.pricing.creatorCompensation+d.pricing.brandPlatformFee+d.pricing.managementFee,creatorNetBeforeTaxes:d.pricing.creatorCompensation-d.pricing.creatorPlatformFee});}}).catch(()=>{});},[collaborationId]);
  async function saveAssignment(){
    if(!managerId){setMessage("Select an operational owner first.");return;}
    setBusy(true);setMessage("");
    try{const r=await fetch("/api/admin/collaborations/"+collaborationId+"/assignment",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({managerId})});const d=await r.json();if(!r.ok)throw new Error(d.error??"Assignment failed");setMessage("Assigned to "+d.assignment.manager.name+".");}
    catch(e){setMessage(e instanceof Error?e.message:"Assignment failed");}finally{setBusy(false);}
  }
  async function savePricing(){
    const fee=Number(managementFee);
    if(!Number.isSafeInteger(fee)||fee<0){setMessage("Enter a valid non-negative management fee.");return;}
    setBusy(true);setMessage("");
    try{const r=await fetch("/api/admin/collaborations/"+collaborationId+"/pricing",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({managementFee:fee,managementFeeNote})});const d=await r.json();if(!r.ok)throw new Error(d.error??"Pricing update failed");setQuote(d.quote);setMessage("Pricing quote saved.");}
    catch(e){setMessage(e instanceof Error?e.message:"Pricing update failed");}finally{setBusy(false);}
  }
  async function activateManagedExecution(){
    if(!window.confirm("Confirm the brand escrow hold is visible, negotiated terms are finalized and the assigned manager is ready to take over?"))return;
    setBusy(true);setMessage("");
    try{const r=await fetch("/api/admin/collaborations/"+collaborationId+"/activate",{method:"POST"});const d=await r.json();if(!r.ok)throw new Error(d.error??"Could not start managed execution");setMessage("Buildin has taken operational control. Refreshing collaboration…");window.location.reload();}
    catch(e){setMessage(e instanceof Error?e.message:"Activation failed");setBusy(false);}
  }
  return <section className="grid gap-4 lg:grid-cols-2">
    {canAssign&&<div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-950">Assign operational owner</h2><p className="mt-1 text-xs text-slate-500">Assign an active campaign manager or administrator responsible for this collaboration.</p><select value={managerId} onChange={e=>setManagerId(e.target.value)} className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900"><option value="">Select operational owner</option>{managers.map(m=><option key={m.id} value={m.id}>{m.name} · {m.role==="SUPER_ADMIN"?"Super Admin":m.role==="ADMIN"?"Admin":"Campaign Manager"} · {m.email}</option>)}</select><button disabled={!managerId||busy||managerId===currentManagerId} onClick={saveAssignment} className="mt-3 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">{busy?"Saving…":"Save assignment"}</button>{currentManagerName&&<p className="mt-2 text-xs text-slate-500">Current owner: {currentManagerName}</p>}</div>}
    {canSetPricing&&<div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-950">Set management fee</h2><p className="mt-1 text-xs text-slate-500">Brand platform fee is 5%. Creator platform fee is 5% and is deducted from creator compensation.</p><label className="mt-4 block text-xs font-semibold text-slate-600">Management fee (INR)</label><input type="number" min="0" step="1" value={managementFee} onChange={e=>setManagementFee(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"/><label className="mt-3 block text-xs font-semibold text-slate-600">Internal fee note (optional)</label><input value={managementFeeNote} onChange={e=>setManagementFeeNote(e.target.value)} maxLength={1000} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"/><button disabled={busy||agreedAmount<=0} onClick={savePricing} className="mt-3 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">{busy?"Saving…":"Calculate and save quote"}</button>{quote&&<div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm"><div className="flex justify-between"><span>Creator compensation</span><b>{money(agreedAmount)}</b></div><div className="flex justify-between"><span>Brand platform fee (5%)</span><b>{money(quote.brandPlatformFee)}</b></div><div className="flex justify-between"><span>Creator platform fee (5%)</span><b>{money(quote.creatorPlatformFee)}</b></div><div className="flex justify-between"><span>Management fee</span><b>{money(quote.managementFee)}</b></div><div className="flex justify-between border-t border-slate-100 pt-2 text-base"><b>Brand total before taxes</b><b>{money(quote.brandTotalBeforeTaxes)}</b></div><p className="text-xs text-slate-500">Creator net before taxes: {money(quote.creatorNetBeforeTaxes)}</p></div>}</div>}
    {currentStatus==="READY_TO_START"&&canActivate&&<div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 lg:col-span-2"><h2 className="font-semibold text-emerald-950">Brand approved and funded</h2><p className="mt-1 text-sm text-emerald-800">The brand escrow must match the agreed amount. Assign an operational owner and finalize pricing before Buildin takes operational control.</p><button disabled={busy||!managerId||!quote} onClick={activateManagedExecution} className="mt-4 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-200 disabled:text-emerald-800">{busy?"Starting…":"Start managed execution"}</button></div>}
    {message&&<p role="status" className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</p>}
  </section>;
}
