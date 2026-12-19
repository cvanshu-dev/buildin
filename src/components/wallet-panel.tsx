"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Wallet as WalletIcon, RefreshCw } from "lucide-react";

type Transaction = { id:string; amount:number; direction:string; type:string; status:string; note:string|null; reference:string|null; createdAt:string };

const money=(value:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(value);
const label=(value:string)=>value.toLowerCase().replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export function WalletPanel({ role }:{ role:"BRAND"|"CREATOR" }) {
 const [balance,setBalance]=useState(0),[transactions,setTransactions]=useState<Transaction[]>([]);
 const [lifetimeEarned,setLifetimeEarned]=useState(0),[lifetimePaidOut,setLifetimePaidOut]=useState(0),[loading,setLoading]=useState(true),[message,setMessage]=useState("");
 const load=useCallback(async()=>{
  try{const response=await fetch("/api/wallet",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to load wallet.");
   setBalance(data.wallet?.balance||0);setTransactions(data.transactions||[]);setLifetimeEarned(data.wallet?.lifetimeEarned||0);setLifetimePaidOut(data.wallet?.lifetimePaidOut||0);
  }catch(error){setMessage(error instanceof Error?error.message:"Unable to load wallet.");}finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 return <section className="space-y-5">
  {message&&<p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">{message}</p>}
  <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
   <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#111827] to-[#334155] p-5 text-white shadow-lg shadow-slate-950/10 sm:p-6"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-sm font-semibold text-slate-100"><WalletIcon size={18}/> {role==="BRAND"?"Brand wallet":"Creator wallet"}</div><button type="button" onClick={()=>void load()} aria-label="Refresh wallet" className="rounded-xl bg-white/15 p-2 hover:bg-white/20"><RefreshCw size={16}/></button></div><p className="mt-7 text-xs font-medium text-slate-100">{role==="BRAND"?"Available balance":"Available to be transferred"}</p><p className="mt-1 break-words text-3xl font-bold tracking-tight sm:text-4xl">{loading?"—":money(balance)}</p><p className="mt-3 text-xs text-slate-100">{role==="BRAND"?"Funds added by Buildin after your direct payment is verified. Campaign approvals reserve funds until deliverables are approved.":"Funds released after brand completion approval. Buildin transfers these manually to your bank account."}</p></div>
   {role==="CREATOR"?<div className="grid grid-cols-2 gap-3"><div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><p className="text-xs text-slate-500">Lifetime earned</p><p className="mt-2 text-xl font-bold text-slate-950">{money(lifetimeEarned)}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><p className="text-xs text-slate-500">Transferred to bank</p><p className="mt-2 text-xl font-bold text-slate-950">{money(lifetimePaidOut)}</p></div></div>:<div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-900">Add funds to your wallet</p><p className="mt-2 text-sm leading-6 text-slate-600">Contact Buildin using the official contact details shared with your brand account. Once your payment is verified, our team will add the amount to this wallet.</p><p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-950">Do not send money to an unverified personal number or account. Wallet balance is updated only after Buildin confirms receipt.</p></div>}
  </div>
  {role==="BRAND"&&<div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-900">How creator payments work</p><p className="mt-2 text-sm leading-6 text-slate-600">Campaign funds are secured when you approve a creator and released to their wallet after all deliverables are approved.</p></div>}
  <section className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between gap-3"><div><h3 className="font-semibold text-slate-950">Wallet activity</h3><p className="mt-1 text-xs text-slate-500">Your latest wallet credits, reserved campaign funds and transfers.</p></div><span className="text-xs text-slate-400">{transactions.length} records</span></div><div className="mt-4 divide-y divide-slate-100">{transactions.map(t=><div key={t.id} className="flex items-center justify-between gap-3 py-3"><div className="flex min-w-0 items-center gap-3"><span className={"grid size-9 shrink-0 place-items-center rounded-full "+(t.direction==="CREDIT"?"bg-slate-50 text-slate-900":"bg-slate-100 text-slate-600")}>{t.direction==="CREDIT"?<ArrowDownLeft size={17}/>:<ArrowUpRight size={17}/>}</span><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{label(t.type)}</p><p className="truncate text-xs text-slate-500">{t.note||t.reference||"Wallet transaction"} · {new Date(t.createdAt).toLocaleDateString("en-IN")}</p></div></div><p className={"shrink-0 text-sm font-bold tabular-nums "+(t.direction==="CREDIT"?"text-slate-900":"text-slate-900")}>{t.direction==="CREDIT"?"+":"−"}{money(t.amount)}</p></div>)}{!loading&&transactions.length===0&&<p className="py-8 text-center text-sm text-slate-500">No wallet activity yet.</p>}</div></section>
 </section>;
}
