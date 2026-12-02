"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Instagram, RefreshCw } from "lucide-react";

type Analytics = { connected: boolean; expired?: boolean; handle?: string; followers?: number | null; insights?: { name: string; values?: { value: number; end_time?: string }[] }[]; insightsUnavailable?: boolean; message?: string };
export default function CreatorAnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  async function load() { setLoading(true); try { const response = await fetch("/api/instagram/analytics", { cache: "no-store" }); setData(await response.json()); } finally { setLoading(false); } }
  useEffect(() => { void load(); }, []);
  return <section className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm text-slate-500">Instagram account performance</p><h2 className="mt-1 text-xl font-semibold">Creator analytics</h2></div><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50"><RefreshCw size={15}/> Refresh</button></div>
    {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading Instagram analytics…</div> : !data?.connected ? <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"><div className="mb-4 grid size-12 place-items-center rounded-xl bg-pink-50 text-pink-600"><Instagram/></div><h3 className="text-lg font-semibold">Connect your Instagram professional account</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Authorize Instagram to share account insights. Personal accounts and accounts without eligible Insights access may not return analytics.</p><a href="/api/instagram/connect" className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Connect Instagram</a></div> : <div className="space-y-4"><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Connected account</p><p className="mt-1 font-semibold">@{data.handle}</p>{data.followers != null && <p className="mt-1 text-sm text-slate-600">{data.followers.toLocaleString()} followers</p>}{data.expired && <p className="mt-3 text-sm text-amber-700">The access token has expired. Reconnect Instagram to continue.</p>}{data.expired && <a href="/api/instagram/connect" className="mt-3 inline-flex rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Reconnect</a>}</div>{data.insightsUnavailable ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">{data.message || "Insights are not available."}</div> : <div className="grid gap-4 sm:grid-cols-3">{(data.insights || []).map(item => <div key={item.name} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm capitalize text-slate-500">{item.name.replaceAll("_"," ")}</p><p className="mt-2 text-2xl font-bold">{(item.values?.at(-1)?.value ?? 0).toLocaleString()}</p></div>)}</div>}</div>}
    <div className="flex items-center gap-2 text-xs text-slate-500"><BarChart3 size={14}/> Insights are provided by Meta and depend on account eligibility and granted permissions.</div>
    <Link href="/dashboard/creator" className="text-sm font-medium text-blue-700 hover:underline">Back to creator dashboard</Link>
  </section>;
}
