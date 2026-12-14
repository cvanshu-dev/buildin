"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Handshake, ShieldCheck } from "lucide-react";
import { CollaborationOffers } from "@/components/collaboration-offers";
import { CollaborationLifecycle } from "@/components/collaboration-lifecycle";
type Collaboration = { id:string; status:string; agreedAmount:number|null; campaign:{title:string;brief:string;brand:{name:string}}; creatorProfile:{id:string;displayName:string|null;userId:string} };
export function BrandCollaborationWorkspace({id}:{id:string}){
 const [item,setItem]=useState<Collaboration|null>(null),[error,setError]=useState("");
 const load=useCallback(async()=>{const r=await fetch("/api/collaborations/"+id,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load negotiation.");setItem(d.collaboration);},[id]);
 useEffect(()=>{
  let active=true;
  const sync=async()=>{try{await load();}catch(e){if(active)setError(e instanceof Error?e.message:"Unable to load collaboration.");}};
  void sync();
  const timer=window.setInterval(()=>{if(document.visibilityState==="visible")void sync();},10000);
  const onFocus=()=>void sync();
  window.addEventListener("focus",onFocus);
  return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",onFocus);};
 },[load]);
 if(!item)return <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{error||"Loading negotiation…"}</section>;
 return <div className="mx-auto max-w-5xl space-y-5 text-slate-900"><Link href="/dashboard/brand" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft size={16}/> Back to brand dashboard</Link><section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div className="bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-4 py-5 text-white sm:px-8 sm:py-7"><div className="flex flex-wrap items-center justify-between gap-3"><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-indigo-100"><Handshake size={14}/> Deal room</span><span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold capitalize">{item.status.replaceAll("_"," ")}</span></div><p className="mt-6 text-xs font-semibold uppercase tracking-[.18em] text-indigo-200">{item.creatorProfile.displayName||"Creator"}</p><h1 className="mt-2 max-w-3xl text-2xl font-bold tracking-tight sm:text-3xl">{item.campaign.title}</h1><p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-7 text-slate-300">{item.campaign.brief}</p><div className="mt-6 flex flex-wrap items-center gap-3"><div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3"><p className="text-[10px] font-bold uppercase tracking-wider text-indigo-200">Agreed amount</p><p className="mt-1 text-xl font-bold">{item.agreedAmount==null?"Not agreed":new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(item.agreedAmount)}</p></div><div className="flex items-center gap-2 text-xs text-slate-300"><ShieldCheck size={16} className="text-emerald-300"/> Offers and decisions are recorded here.</div></div></div><div className="border-b border-slate-100 px-4 py-4 sm:px-8"><div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><CheckCircle2 size={17} className="text-blue-600"/> Offer timeline & negotiation</div><p className="mt-1 text-xs text-slate-500">Review terms, accept or decline an offer, or send a counteroffer. No separate chat is used.</p></div><div className="bg-slate-50/70 p-3 sm:p-7"><CollaborationOffers collaborationId={id}/></div></section><CollaborationLifecycle id={id} role="BRAND"/></div>;
}