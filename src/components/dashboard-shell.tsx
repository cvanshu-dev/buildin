import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { CreatorWorkspaceNav } from "@/components/creator-workspace-nav";

export function DashboardShell({ title, role, children }: { title: string; role: string; children: React.ReactNode }) {
  const isCreator = role.toUpperCase() === "CREATOR";
  return <div className={`min-h-screen text-slate-900 ${isCreator ? "creator-dashboard-shell" : "bg-slate-50"}`}>
    <header className={`dashboard-topbar sticky top-0 z-40 border-b border-slate-200/70 backdrop-blur-xl ${isCreator ? "bg-white/85" : "bg-white/95"}`}>
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:h-20 sm:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="Buildin home">
          <span className="grid size-10 place-items-center rounded-xl bg-blue-600 text-lg font-bold text-white shadow-sm sm:size-12 sm:rounded-2xl">b.</span>
          <span className="text-[22px] font-extrabold tracking-[-.06em] text-slate-950 sm:text-[26px]">buildin<span className="text-blue-600">.</span></span>
        </Link>
        <div className="flex items-center gap-3">
          {isCreator && <Link href="/dashboard/creator/notifications" aria-label="Notifications" className="relative grid size-10 place-items-center rounded-full text-slate-800 transition hover:bg-blue-50"><span className="text-xl">♧</span><span className="absolute right-2 top-2 size-2 rounded-full bg-blue-600"/></Link>}
          <span className="hidden rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 sm:inline-flex">{role.replaceAll("_"," ")}</span>
          <SignOutButton/>
        </div>
      </div>
    </header>
    <main className={`mx-auto max-w-7xl px-4 pb-28 pt-7 sm:px-6 sm:pb-10 sm:pt-9 ${isCreator ? "creator-dashboard-main" : ""}`}>
      <div className="mb-6 mt-1"><p className="text-xs font-bold uppercase tracking-[.2em] text-blue-700 sm:text-sm">{role.replaceAll("_"," ")} workspace</p><h1 className="mt-1.5 text-[34px] font-bold leading-tight tracking-[-.045em] text-slate-950 sm:text-4xl">{title}</h1>{isCreator && <p className="mt-2 text-sm text-slate-500 sm:text-base">Discover opportunities and manage your collaborations.</p>}</div>
      {isCreator && <CreatorWorkspaceNav/>}
      {children}
    </main>
  </div>;
}