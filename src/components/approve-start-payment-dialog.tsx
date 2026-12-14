"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ShieldCheck, Wallet, X } from "lucide-react";

const money = (value:number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(value);

export function ApproveStartPaymentDialog({ amount, onConfirm, onClose, onAddFunds, busy=false }:{
  amount:number;
  onConfirm:()=>void;
  onClose:()=>void;
  onAddFunds:()=>void;
  busy?:boolean;
}) {
  const [balance,setBalance]=useState<number|null>(null);
  const [heldBalance,setHeldBalance]=useState(0);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState("");

  useEffect(()=>{
    let active=true;
    fetch("/api/wallet",{cache:"no-store"})
      .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to check your wallet.");return data;})
      .then(data=>{if(active){setBalance(Number(data.wallet?.balance??0));setHeldBalance(Number(data.wallet?.heldBalance??0));}})
      .catch(error=>{if(active)setLoadError(error instanceof Error?error.message:"Unable to check your wallet.");})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[]);

  const shortfall=balance===null?0:Math.max(0,amount-balance);
  const sufficient=balance!==null&&balance>=amount&&amount>0;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[3px]" role="dialog" aria-modal="true" aria-labelledby="approve-payment-title">
    <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
      <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
        <div><div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-slate-50 text-slate-900"><ShieldCheck size={20}/></div><h2 id="approve-payment-title" className="text-lg font-bold text-slate-950">Review campaign payment</h2><p className="mt-1 text-sm text-slate-500">Funds are secured before the creator can start.</p></div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18}/></button>
      </div>
      <div className="space-y-4 px-6 py-5">
        <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-medium text-slate-500">Amount to reserve</p><p className="mt-1 text-3xl font-bold tracking-tight text-slate-950">{money(amount)}</p><p className="mt-1 text-xs text-slate-500">One-time hold · released only after all deliverables are approved.</p></div>
        <div className="rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Available wallet balance</span><strong className="tabular-nums text-slate-950">{loading?"Checking…":balance===null?"Unavailable":money(balance)}</strong></div>
          <div className="mt-2 flex items-center justify-between text-sm"><span className="text-slate-500">Already held for campaigns</span><strong className="tabular-nums text-slate-700">{loading?"—":money(heldBalance)}</strong></div>
          {!loading&&balance!==null&&<div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm"><span className="font-medium text-slate-700">{sufficient?"Balance after approval":"Additional funds required"}</span><strong className={sufficient?"text-slate-900":"text-slate-900"}>{sufficient?money(balance-amount):money(shortfall)}</strong></div>}
        </div>
        {loadError&&<p role="alert" className="rounded-xl bg-slate-50 p-3 text-sm text-slate-900">{loadError}</p>}
        {!loading&&balance!==null&&!sufficient&&<div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-sm font-semibold text-slate-950">Not enough available balance</p><p className="mt-1 text-sm leading-5 text-slate-950">Add {money(shortfall)} to your Buildin wallet. This approval will not go through until the funds are verified and available.</p><button type="button" onClick={onAddFunds} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-950">Go to wallet <ArrowRight size={15}/></button></div>}
        {loading&&<p className="text-xs text-slate-500">Checking your available balance before approval…</p>}
        {balance===null&&!loading&&!loadError&&<p className="text-sm text-slate-600">Wallet balance could not be verified. Refresh and try again.</p>}
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="button" disabled={loading||!sufficient||busy} onClick={onConfirm} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111827] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#000000] disabled:cursor-not-allowed disabled:opacity-45">{busy?"Processing…": "Confirm & hold funds"}</button>
      </div>
    </div>
  </div>;
}
