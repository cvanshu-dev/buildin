import Link from "next/link";
import { ArrowLeft, Bell, ClipboardList, Handshake, Layers3, Settings, Wallet } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { CreatorWorkspaceNav } from "@/components/creator-workspace-nav";

type DashboardSection = "campaigns" | "applications" | "collaborations" | "finance" | "settings";
const brandNavigation: { id: DashboardSection; label: string; href: string; icon: typeof Layers3 }[] = [
  { id: "campaigns", label: "Campaigns", href: "/dashboard/brand?tab=campaigns", icon: Layers3 },
  { id: "applications", label: "Applications", href: "/dashboard/brand?tab=applications", icon: ClipboardList },
  { id: "collaborations", label: "Collaborations", href: "/dashboard/brand?tab=collaborations", icon: Handshake },
  { id: "finance", label: "Finance", href: "/dashboard/brand?tab=finance", icon: Wallet },
  { id: "settings", label: "Settings", href: "/dashboard/brand?tab=profile", icon: Settings },
];

export function DashboardShell({ title, role, children, description, backHref, backLabel = "Back", activeSection = "applications", variant = "default" }: {
  title: string; role: string; children: React.ReactNode; description?: string;
  backHref?: string; backLabel?: string; activeSection?: DashboardSection; variant?: "default" | "negotiation";
}) {
  const isCreator = role.toUpperCase() === "CREATOR";
  if (variant === "negotiation") return <div className="min-h-screen bg-white text-slate-900">
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white">
      <div className="mx-auto flex h-[68px] max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-xl bg-blue-600 text-sm font-black text-white">B.</span><span className="text-lg font-extrabold tracking-tight">Buildin</span></Link>
        <div className="flex items-center gap-3"><button type="button" aria-label="Notifications" className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100"><Bell size={19}/><span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-blue-600"/></button><SignOutButton/></div>
      </div>
    </header>
    <div className="mx-auto grid max-w-[1600px] gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10 lg:px-8 lg:py-0">
      <aside className="hidden min-h-[calc(100vh-68px)] border-r border-slate-100 pr-5 pt-10 lg:block">
        {isCreator ? <CreatorWorkspaceNav/> : <nav className="space-y-1">
          {brandNavigation.map(item => { const Icon = item.icon; const active = activeSection === item.id; return <Link key={item.id} href={item.href} className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${active ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100"}`}><Icon size={19}/>{item.label}</Link>; })}
        </nav>}
      </aside>
      <main className="min-w-0 py-8">
        <div className="mb-7">
          {backHref && <Link href={backHref} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700"><ArrowLeft size={16}/>{backLabel}</Link>}
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-[34px]">{title}</h1>
          {description && <p className="mt-1.5 text-base text-slate-500">{description}</p>}
        </div>
        {children}
      </main>
    </div>
  </div>;
  return <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-black text-white">b.</span><span className="text-lg font-extrabold tracking-tight">buildin<span className="text-blue-600">.</span></span></Link>
        <div className="flex items-center gap-3"><span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 sm:inline-flex">{role.replaceAll("_"," ")}</span><SignOutButton/></div>
      </div>
    </header>
    <div className={`mx-auto grid max-w-[1600px] gap-6 px-4 py-5 sm:px-6 ${isCreator ? "lg:grid-cols-[76px_minmax(0,1fr)] lg:gap-4" : "lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-10"} lg:px-8 lg:py-8`}>
      <aside className={isCreator ? "relative z-30 hidden h-[calc(100vh-140px)] lg:sticky lg:top-20 lg:block" : "min-w-0 lg:border-r lg:border-slate-200 lg:pr-6"}>
        {!isCreator && <div className="mb-4 hidden lg:block"><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-600">{role.replaceAll("_"," ")} space</p><h2 className="mt-1 text-lg font-bold tracking-tight">Your workspace</h2></div>}
        {isCreator && <CreatorWorkspaceNav collapsed/>}
        {!isCreator && <nav className="rounded-2xl border border-slate-200 bg-white p-2"><Link href="/dashboard/brand" className="flex items-center gap-3 rounded-xl bg-blue-600 px-3.5 py-3 text-sm font-semibold text-white"><ArrowLeft size={16}/> Brand dashboard</Link></nav>}
        {!isCreator && <div className="mt-8 hidden rounded-2xl border border-slate-200 bg-white p-4 lg:block"><p className="text-sm font-semibold">Need a hand?</p><p className="mt-1 text-xs leading-5 text-slate-500">Contact Buildin support for help with campaigns and collaborations.</p><a href="mailto:support@buildin.in" className="mt-3 inline-block text-xs font-semibold text-blue-700">Contact support ↗</a></div>}
      </aside>
      <main className={isCreator ? "min-w-0 pb-24 lg:pb-0" : "min-w-0"}>
        {isCreator && <div className="mb-4 lg:hidden"><CreatorWorkspaceNav/></div>}
        <div className="mb-6 flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-600">{role.replaceAll("_"," ")} workspace</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1></div>{!isCreator&&<Link href="/" className="hidden items-center gap-2 text-xs font-medium text-slate-500 hover:text-blue-700 sm:inline-flex"><ArrowLeft size={14}/> Back to Buildin</Link>}</div>
        {children}
      </main>
    </div>
  </div>;
}
