"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Activity, Eye, Heart, MessageCircle, Bookmark, Share2, Users, Instagram, BarChart3 } from "lucide-react";

type Point={date:string;value:number};
type Media={id:string;caption:string|null;mediaType:string;mediaUrl:string|null;permalink:string|null;timestamp:string|null;thumbnailUrl:string|null;likes:number|null;comments:number|null;reach:number|null;saves:number|null;shares:number|null;totalInteractions:number|null;insightsAvailable:boolean};
type Data={connected:boolean;profile?:{username:string;profileUrl:string;followers:number|null;follows:number|null;mediaCount:number|null;accountType:string|null};insights?:Record<string,Point[]>;unavailableMetrics?:string[];media?:Media[];fetchedAt?:string;error?:string};
const fmt=(n:number|null|undefined)=>n==null?"—":new Intl.NumberFormat("en-IN",{notation:n>=100000?"compact":"standard",maximumFractionDigits:1}).format(n);
const total=(p:Point[]|undefined)=>(p||[]).reduce((s,x)=>s+x.value,0);
export function BrandInstagramInsights({creatorId}:{creatorId:string}) {
 const [data,setData]=useState<Data|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let active=true;fetch("/api/brands/creators/"+creatorId+"/instagram-analytics",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load Instagram insights.");return d as Data;}).then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load Instagram insights.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[creatorId]);
 if(loading)return <section className="animate-pulse rounded-[24px] border border-slate-200 bg-white p-5"><div className="h-5 w-48 rounded bg-slate-200"/><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[1,2,3,4].map(x=><div key={x} className="h-20 rounded-xl bg-slate-100"/>)}</div></section>;
 if(error)return <section className="rounded-[24px] border border-slate-200 bg-white p-5"><h2 className="font-bold">Instagram performance</h2><p className="mt-2 text-sm text-slate-500">{error}</p></section>;
 if(!data?.connected)return <section className="rounded-[24px] border border-slate-200 bg-white p-5"><div className="flex items-center gap-2"><Instagram size={18} className="text-pink-600"/><h2 className="font-bold">Instagram performance</h2></div><p className="mt-2 text-sm text-slate-500">The creator has not shared connected Instagram insights with brands.</p></section>;
 const reach=total(data.insights?.reach), interactions=total(data.insights?.total_interactions), profileViews=total(data.insights?.profile_views), engaged=total(data.insights?.accounts_engaged);
 const posts=data.media||[], withReach=posts.filter(p=>p.reach!=null), avg=(values:(number|null)[])=>{const v=values.filter((x):x is number=>x!==null);return v.length?fmt(Math.round(v.reduce((a,b)=>a+b,0)/v.length)):"—";};
 const avgLikes=avg(posts.map(p=>p.likes)),avgComments=avg(posts.map(p=>p.comments)),avgReach=avg(posts.map(p=>p.reach));
 const engagement=withReach.length?((withReach.reduce((s,p)=>s+(p.totalInteractions??0),0)/withReach.reduce((s,p)=>s+(p.reach??0),0))*100):null;
 return <section className="space-y-4">
  <div className="rounded-[24px] border border-slate-200/80 bg-white p-5 sm:p-6">
   <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-pink-600">Meta · creator-authorized data</p><h2 className="mt-1 text-xl font-bold tracking-tight">Instagram performance</h2><a href={data.profile?.profileUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex text-xs font-semibold text-slate-500 hover:text-blue-700">@{data.profile?.username} ↗</a></div><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-semibold text-emerald-700">Shared by creator</span></div>
   <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
    <Metric icon={<Users size={15}/>} label="Followers" value={fmt(data.profile?.followers)}/>
    <Metric icon={<Eye size={15}/>} label="Reach · 30 days" value={fmt(reach)}/>
    <Metric icon={<Activity size={15}/>} label="Interactions · 30 days" value={fmt(interactions)}/>
    <Metric icon={<Eye size={15}/>} label="Profile views · 30 days" value={fmt(profileViews)}/>
    <Metric icon={<Users size={15}/>} label="Following" value={fmt(data.profile?.follows)}/>
    <Metric icon={<Users size={15}/>} label="Accounts engaged · 30 days" value={fmt(engaged)}/>
    <Metric icon={<Heart size={15}/>} label="Avg. likes · recent posts" value={avgLikes}/>
    <Metric icon={<MessageCircle size={15}/>} label="Avg. comments · recent posts" value={avgComments}/>
    <Metric icon={<BarChart3 size={15}/>} label="Posts published" value={fmt(data.profile?.mediaCount)}/>
    <Metric icon={<Activity size={15}/>} label="Account type" value={data.profile?.accountType?.replaceAll("_"," ")??"—"}/>
   </div>
   <div className="mt-4 rounded-xl border border-slate-100 p-3"><div className="flex items-center justify-between gap-2"><p className="text-xs font-bold text-slate-700">Daily reach · last 30 days</p><span className="text-[10px] text-slate-400">{(data.insights?.reach??[]).length} data points</span></div>{(data.insights?.reach??[]).length>1?<ReachLine points={data.insights?.reach??[]}/>:<p className="py-6 text-center text-xs text-slate-400">Daily reach history unavailable.</p>}</div>
   <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl bg-[#f5f7fc] p-3"><p className="text-[10px] font-semibold text-slate-500">Avg. post reach</p><p className="mt-1 text-xl font-bold">{avgReach}</p></div><div className="rounded-xl bg-[#f5f7fc] p-3"><p className="text-[10px] font-semibold text-slate-500">Engagement by reach</p><p className="mt-1 text-xl font-bold">{engagement==null?"—":engagement.toFixed(2)+"%"}</p><p className="text-[9px] text-slate-400">Recent posts with reach data</p></div></div>
   <p className="mt-3 text-[10px] text-slate-400">Updated {data.fetchedAt?new Date(data.fetchedAt).toLocaleString("en-IN"):"—"} · Averages use up to {posts.length} recent posts. Daily reach totals may include repeat viewers across days.</p>
  </div>
  <div className="rounded-[24px] border border-slate-200/80 bg-white p-5 sm:p-6"><div className="flex items-center justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-blue-700">Content analysis</p><h3 className="mt-1 text-lg font-bold">Recent posts & reels</h3></div><span className="text-xs text-slate-400">{posts.length} posts</span></div>
   {posts.length?<div className="mt-4 grid gap-3 sm:grid-cols-2">{posts.map(post=><article key={post.id} className="flex min-w-0 gap-3 rounded-2xl border border-slate-100 p-3">{post.thumbnailUrl||post.mediaUrl?<img src={post.thumbnailUrl||post.mediaUrl||""} alt="" className="size-24 shrink-0 rounded-xl bg-slate-100 object-cover"/>:<div className="grid size-24 shrink-0 place-items-center rounded-xl bg-slate-100 text-xs text-slate-400">{post.mediaType}</div>}<div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase text-slate-500">{post.mediaType.replaceAll("_"," ")}</span>{post.timestamp&&<time className="text-[9px] text-slate-400">{new Date(post.timestamp).toLocaleDateString("en-IN")}</time>}</div><p className="mt-1 line-clamp-2 text-xs text-slate-600">{post.caption||"No caption"}</p><div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]"><span className="flex items-center gap-1 text-slate-500"><Heart size={10}/>{fmt(post.likes)}</span><span className="flex items-center gap-1 text-slate-500"><MessageCircle size={10}/>{fmt(post.comments)}</span><span className="flex items-center gap-1 text-slate-500"><Eye size={10}/>{fmt(post.reach)} reach</span><span className="flex items-center gap-1 text-slate-500"><Bookmark size={10}/>{fmt(post.saves)} saves</span><span className="flex items-center gap-1 text-slate-500"><Activity size={10}/>{fmt(post.totalInteractions)} interactions</span><span className="flex items-center gap-1 text-slate-500"><Share2 size={10}/>{fmt(post.shares)} shares</span></div>{post.permalink&&<a href={post.permalink} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[10px] font-semibold text-blue-700">Open on Instagram ↗</a>}</div></article>)}</div>:<p className="mt-4 text-sm text-slate-500">No recent posts were returned by Instagram.</p>}
  </div>
  <p className="px-1 text-[10px] leading-5 text-slate-400">Data is provided through the creator&apos;s connected professional Instagram account. Views, demographics, audience age/gender and audience location are not available in this current API response, so they are not estimated or shown. Meta may omit individual post insights based on media type or permissions.</p>
 </section>;
}
function Metric({icon,label,value}:{icon:ReactNode;label:string;value:string}){return <div className="rounded-xl bg-[#f5f7fc] p-3"><div className="flex items-center gap-1.5 text-slate-500">{icon}<span className="text-[10px] font-semibold">{label}</span></div><p className="mt-1.5 text-xl font-bold tracking-tight">{value}</p></div>}

function ReachLine({points}:{points:Point[]}) {
 const width=640,height=112,pad=8,max=Math.max(1,...points.map(p=>p.value));
 const d=points.map((p,i)=>{const x=pad+i/(Math.max(points.length-1,1))*(width-pad*2);const y=height-pad-(p.value/max)*(height-pad*2);return (i?"L":"M")+x+","+y;}).join(" ");
 return <div className="mt-2"><svg viewBox={"0 0 "+width+" "+height} className="h-24 w-full" role="img" aria-label="Instagram daily reach for the last 30 days"><path d={d} fill="none" stroke="#315be8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{points.map((p,i)=>{const x=pad+i/(Math.max(points.length-1,1))*(width-pad*2);const y=height-pad-(p.value/max)*(height-pad*2);return <circle key={p.date+"-"+i} cx={x} cy={y} r="2.5" fill="#315be8"><title>{p.date}: {fmt(p.value)}</title></circle>;})}</svg><div className="flex justify-between text-[9px] text-slate-400"><span>{points[0]?.date}</span><span>{points.at(-1)?.date}</span></div></div>;
}
