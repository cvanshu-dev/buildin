"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { BarChart3, Bell, LayoutDashboard, Mail, UserRound, ArrowUpRight, ChevronDown } from "lucide-react";

const links = [
  { href: "/dashboard/creator", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/creator/analytics", label: "Instagram analytics", icon: BarChart3 },
  { href: "/dashboard/creator/invitations", label: "Invitations", icon: Mail },
  { href: "/dashboard/creator/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/creator/profile", label: "My profile", icon: UserRound },
];

export function CreatorWorkspaceNav({ collapsed = false, userName = "Creator", userImage = null }: { collapsed?: boolean; userName?: string; userImage?: string | null }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const mobilePrimary = links.filter(({ href }) => ["/dashboard/creator", "/dashboard/creator/analytics", "/dashboard/creator/invitations", "/dashboard/creator/notifications"].includes(href));
  const mobileMore = links.filter(({ href }) => href === "/dashboard/creator/profile");

  if (collapsed) {
    return (
      <nav aria-label="Creator workspace" className="flex h-full min-h-[560px] flex-col rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_2px_12px_rgba(15,23,42,.035)]">
        <div className="px-3 pb-4 pt-3">
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Creator</p>
          <p className="mt-1 text-base font-bold tracking-tight text-slate-950">Workspace</p>
        </div>
        <div className="flex flex-col gap-1">
          {links.filter(({ href }) => href !== "/dashboard/creator/profile").map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={"group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium transition " + (active ? "bg-slate-50 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950")}>
                <span className={"grid size-8 shrink-0 place-items-center rounded-lg " + (active ? "bg-slate-900 text-white shadow-sm shadow-slate-900/20" : "bg-slate-100 text-slate-500 group-hover:bg-white")}>
                  <Icon size={16} strokeWidth={1.9}/>
                </span>
                <span className="min-w-0 flex-1">{label}</span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-slate-900"/>}
              </Link>
            );
          })}
        </div>
        <div className="mt-auto space-y-3 px-1 pb-1 pt-6">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-800">Need help?</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">Our team can help with your creator workspace.</p>
            <a href="mailto:support@buildin.in" className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-900 hover:text-slate-950">Contact support <ArrowUpRight size={12}/></a>
          </div>
          <Link href="/dashboard/creator/profile" aria-label="Open creator account profile" className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-[0_2px_10px_rgba(15,23,42,.04)] transition hover:border-slate-300 hover:shadow-sm">
            {userImage ? <img src={userImage} alt="" className="size-10 shrink-0 rounded-full object-cover"/> : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-bold text-slate-700">{userName.trim().slice(0,1).toUpperCase() || "U"}</span>}
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-900">{userName}</span><span className="mt-0.5 block text-xs text-slate-500">Creator Account</span></span>
            <ChevronDown size={17} className="shrink-0 text-slate-500"/>
          </Link>
        </div>
      </nav>
    );
  }

  return <nav aria-label="Creator workspace" className="w-full lg:sticky lg:top-24">
    <div className="creator-mobile-dock fixed inset-x-4 bottom-[max(env(safe-area-inset-bottom),12px)] z-50 rounded-full border border-white/90 bg-white/75 px-2 pb-2 pt-2 shadow-[0_12px_38px_rgba(25,43,83,.16)] backdrop-blur-2xl md:hidden">
      {moreOpen && <div className="mx-2 mb-2 grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
        {mobileMore.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return <Link key={href} href={href} onClick={() => setMoreOpen(false)} className={"flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-2 text-xs font-medium " + (active ? "bg-slate-50 text-slate-900" : "text-slate-600")}>
            <Icon size={19} strokeWidth={1.8}/><span>{label === "Instagram analytics" ? "Analytics" : label}</span>
          </Link>;
        })}
        <div className="flex justify-center border-t border-slate-100 pt-2"><SignOutButton/></div>
      </div>}
      <div className="grid grid-cols-5 gap-1">
        {mobilePrimary.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={"creator-mobile-item flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[9px] leading-[11px] tracking-tight font-medium " + (active ? "is-active text-slate-900" : "text-slate-500")}>
            <span className="creator-mobile-icon"><Icon size={21} strokeWidth={active ? 2.3 : 1.8}/></span><span>{label === "Instagram analytics" ? "Analytics" : label}</span>
          </Link>;
        })}
        <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((value) => !value)} className={"creator-mobile-item flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[9px] leading-[11px] tracking-tight font-medium " + (moreOpen || mobileMore.some(({href}) => pathname === href || pathname.startsWith(href + "/")) ? "is-active text-slate-900" : "text-slate-500")}>
          <span className="text-lg leading-5">•••</span><span>More</span>
        </button>
      </div>
    </div>
    <div className="hidden w-full grid-cols-2 gap-1 md:grid md:grid-cols-3 lg:hidden">
      <p className="hidden px-3 pb-2 pt-3 text-[11px] font-bold uppercase tracking-[.16em] text-slate-400 lg:block">Workspace</p>
      {links.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
        return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={"inline-flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition lg:w-full " + (active ? "bg-slate-900 text-white shadow-sm shadow-slate-900/15" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950")}>
          <Icon size={17} strokeWidth={1.8}/><span>{label}</span>
        </Link>;
      })}
    </div>
  </nav>;
}
