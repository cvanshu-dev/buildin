import Link from "next/link";
import { ArrowLeft, Bell, Wallet } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { CreatorWorkspaceNav } from "@/components/creator-workspace-nav";
export function DashboardShell({ title, role, userName, userImage, children }: { title: string; role: string; userName?: string; userImage?: string | null; children: React.ReactNode }) {
  const isCreator = role.toUpperCase() === "CREATOR";
  return <div className={`min-h-screen text-slate-900 ${isCreator ? "creator-dashboard-shell" : "bg-[#f7f8fa]"}`}>
    <header className="dashboard-topbar sticky top-0 z-40 border-b border-slate-200/60 bg-white/85 backdrop-blur-xl">
      <div className="relative mx-auto flex h-[68px] max-w-[1600px] items-center justify-between px-4 sm:h-20 sm:px-6 lg:px-8">
        {isCreator && <Link href="/dashboard/creator#wallet" aria-label="Open creator wallet" className="grid size-10 shrink-0 place-items-center rounded-full text-slate-900 transition hover:bg-slate-100 md:hidden"><Wallet size={21} strokeWidth={1.9}/></Link>}
        <Link href="/" className={"flex items-center gap-2.5 " + (isCreator ? "absolute left-1/2 -translate-x-1/2 md:static md:translate-x-0" : "")} aria-label="Buildin home"><span className="grid size-9 place-items-center rounded-xl bg-[#111827] text-base font-black text-white shadow-sm sm:size-12 sm:rounded-2xl sm:text-lg">b.</span><span className="text-[21px] font-extrabold tracking-[-.06em] text-slate-950 sm:text-[26px]">buildin<span className="text-slate-900">.</span></span></Link>
        <div className="flex items-center gap-2 sm:gap-3">
          {isCreator ? <><Link href="/dashboard/creator/notifications" aria-label="Notifications" className="relative grid size-10 place-items-center rounded-full text-slate-900 transition hover:bg-slate-50"><Bell size={24} strokeWidth={1.9}/><span className="absolute right-2 top-1.5 size-2.5 rounded-full bg-slate-600 ring-2 ring-white"/></Link><Link href="/dashboard/creator/profile" aria-label="Open creator profile" className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-200 text-sm font-bold text-slate-700 ring-1 ring-white sm:size-12">{userImage ? <img src={userImage} alt="" className="size-full object-cover"/> : (userName?.trim().slice(0,1).toUpperCase() || "C")}</Link><span className="creator-signout hidden sm:inline-flex"><SignOutButton/></span></> : <><span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 sm:inline-flex">{role.replaceAll("_"," ")}</span><SignOutButton/></>}
        </div>
      </div>
    </header>
    <div className={`mx-auto grid max-w-[1600px] gap-6 px-4 py-5 sm:px-6 ${isCreator ? "lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-8" : "lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-10"} lg:px-8 lg:py-8`}>
      <aside className={isCreator ? "relative z-30 hidden h-[calc(100vh-140px)] lg:sticky lg:top-20 lg:block" : "min-w-0 lg:border-r lg:border-slate-200 lg:pr-6"}>
        {!isCreator && <div className="mb-4 hidden lg:block"><p className="text-xs font-semibold uppercase tracking-[.16em] text-slate-900">{role.replaceAll("_"," ")} space</p><h2 className="mt-1 text-lg font-bold tracking-tight">Your workspace</h2></div>}
        {isCreator && <CreatorWorkspaceNav collapsed userName={userName} userImage={userImage}/>}
        {!isCreator && <nav className="rounded-2xl border border-slate-200 bg-white p-2"><Link href="/dashboard/brand" className="flex items-center gap-3 rounded-xl bg-slate-900 px-3.5 py-3 text-sm font-semibold text-white"><ArrowLeft size={16}/> Brand dashboard</Link></nav>}
        {!isCreator && <div className="mt-8 hidden rounded-2xl border border-slate-200 bg-white p-4 lg:block"><p className="text-sm font-semibold">Need a hand?</p><p className="mt-1 text-xs leading-5 text-slate-500">Contact Buildin support for help with campaigns and collaborations.</p><a href="mailto:support@buildin.in" className="mt-3 inline-block text-xs font-semibold text-slate-900">Contact support ↗</a></div>}
      </aside>
      <main className={isCreator ? "min-w-0 pb-24 md:pb-0" : "min-w-0"}>
        {isCreator && <CreatorWorkspaceNav userName={userName} userImage={userImage}/>}
        {!isCreator&&<div className="creator-page-heading mb-6 flex items-end justify-between gap-4"><h1 className="text-[30px] font-bold leading-tight tracking-[-.04em] text-slate-950 sm:text-4xl">{title}</h1><Link href="/" className="hidden items-center gap-2 text-xs font-medium text-slate-500 hover:text-slate-900 sm:inline-flex"><ArrowLeft size={14}/> Back to Buildin</Link></div>}
        {children}
      </main>
    </div>
  </div>;
}
