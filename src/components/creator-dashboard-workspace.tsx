"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Bell, Check, ChevronRight, Megaphone, Search } from "lucide-react";

type Overview = {
  profile: { id: string; displayName: string | null; bio: string | null; city: string | null; state: string | null; isPublic: boolean; categories: string[]; specialties: string[]; portfolioItems: { id: string }[]; socialAccounts: { id: string }[] };
  applications: { id: string; pitch: string; proposedRate: number | null; status: string; createdAt: string; campaign: { id: string; title: string; status: string; applicationDeadline: string | null; brand: { name: string } } }[];
  collaborations: { id: string; status: string; agreedAmount: number | null; updatedAt: string; campaign: { id: string; title: string; brand: { name: string } }; deliverables: { id: string; status: string; dueAt: string | null }[]; agreement: { id: string; title: string; status: string } | null; _count: { messages: number } }[];
  notifications: { id: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string }[];
  unreadNotifications: number;
  campaignCount: number;
};

export function CreatorDashboardWorkspace() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const response = await fetch("/api/creator/overview", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load your workspace.");
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load your workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const completed = useMemo(() => data ? [
    Boolean(data.profile.displayName?.trim()),
    Boolean(data.profile.bio?.trim()),
    Boolean(data.profile.city?.trim()),
    Boolean(data.profile.state?.trim()),
    data.profile.categories.length > 0,
    data.profile.specialties.length > 0,
    data.profile.portfolioItems.length > 0,
    data.profile.socialAccounts.length > 0,
  ].filter(Boolean).length : 0, [data]);

  const profilePercent = Math.round(completed / 8 * 100);
  const active = data?.collaborations.filter(item => item.status === "ACTIVE") ?? [];

  if (loading) return <div className="space-y-5 animate-pulse"><div className="h-28 rounded-3xl bg-white"/><div className="h-20 rounded-2xl bg-white"/><div className="h-80 rounded-3xl bg-white"/></div>;
  if (error) return <section className="rounded-2xl border border-red-200 bg-white p-6"><p className="text-sm text-red-700">{error}</p><button onClick={() => void load()} className="mt-3 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white">Try again</button></section>;
  if (!data) return null;

  return <div className="creator-home space-y-5 sm:space-y-6">
    <section className="creator-profile-card rounded-[26px] border border-white/80 bg-white/85 p-5 shadow-[0_8px_30px_rgba(29,78,216,.06)] sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
      <div className="flex items-center justify-between gap-3 sm:contents">
        <div>
          <p className="text-sm font-semibold text-slate-900">Profile completion</p>
          <p className="mt-1 text-xs text-slate-500 sm:hidden">{profilePercent}% complete</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700"><Check size={14} strokeWidth={3}/>{profilePercent}%</span>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-blue-50 sm:mt-0 sm:min-w-40 sm:flex-1">
        <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: profilePercent + "%" }} />
      </div>
      <Link href="/dashboard/creator/profile" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:text-blue-800 sm:mt-0">Edit profile <ChevronRight size={17}/></Link>
    </section>

    <section aria-label="Creator dashboard sections" className="creator-tabs flex items-center gap-1 rounded-full border border-white bg-white/90 p-1.5 shadow-[0_5px_20px_rgba(15,23,42,.05)]">
      <Link href="/dashboard/creator/campaigns" className="flex min-h-12 flex-1 items-center justify-center rounded-full bg-blue-600 px-3 text-sm font-semibold text-white shadow-sm sm:min-h-14 sm:text-base">Discover</Link>
      <Link href="/dashboard/creator/collaborations" className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:min-h-14 sm:text-base">My collabs <span className="grid size-6 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">{data.collaborations.length}</span></Link>
      <Link href="/dashboard/creator/wallet" className="flex min-h-12 flex-1 items-center justify-center rounded-full px-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:min-h-14 sm:text-base">Wallet</Link>
    </section>

    <form action="/dashboard/creator/campaigns" method="get" className="relative">
      <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"/>
      <input name="q" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search campaigns, brands, categories..." aria-label="Search campaigns, brands and categories" className="h-14 w-full rounded-full border border-slate-200 bg-white/90 pl-12 pr-5 text-sm text-slate-900 shadow-[0_3px_14px_rgba(15,23,42,.025)] outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-100 sm:h-16 sm:text-base"/>
    </form>

    <section className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white px-5 py-12 text-center shadow-[0_8px_28px_rgba(15,23,42,.035)] sm:px-10 sm:py-16">
      {data.campaignCount === 0 ? <>
        <div className="mx-auto grid size-28 place-items-center rounded-[28px] bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-600 shadow-inner sm:size-32">
          <Megaphone size={58} strokeWidth={1.8}/>
        </div>
        <h2 className="mt-7 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">No open campaigns yet</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500 sm:text-base">New campaigns from brands will appear here. Explore categories to find the work that fits you.</p>
        <Link href="/dashboard/creator/campaigns" className="mt-7 inline-flex min-h-14 w-full max-w-sm items-center justify-center gap-3 rounded-full bg-blue-600 px-6 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(37,99,235,.2)] transition hover:bg-blue-700 sm:text-base">Explore categories <ArrowRight size={19}/></Link>
      </> : <>
        <div className="mx-auto grid size-20 place-items-center rounded-3xl bg-blue-50 text-blue-600"><Megaphone size={38}/></div>
        <h2 className="mt-6 text-xl font-bold tracking-tight text-slate-950">Discover open campaigns</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Browse {data.campaignCount} {data.campaignCount === 1 ? "campaign" : "campaigns"} from brands and find your next collaboration.</p>
        <Link href="/dashboard/creator/campaigns" className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-blue-600 px-7 text-sm font-semibold text-white hover:bg-blue-700">Browse campaigns <ArrowRight size={17}/></Link>
      </>}
    </section>

    {active.length > 0 && <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-blue-700">Your work</p><h2 className="mt-1 text-lg font-semibold text-slate-950">Active collaborations</h2></div><Link href="/dashboard/creator/collaborations" className="text-sm font-semibold text-blue-700">View all <ArrowRight size={14} className="inline"/></Link></div>
      <div className="mt-3 divide-y divide-slate-100">{active.slice(0, 2).map(item => <Link key={item.id} href={"/dashboard/creator/collaborations/" + item.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{item.campaign.title}</p><p className="mt-1 text-xs text-slate-500">{item.campaign.brand.name}</p></div><ArrowRight size={16} className="shrink-0 text-slate-400"/></Link>)}</div>
    </section>}
  </div>;
}