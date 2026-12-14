import Link from "next/link";
import { ArrowLeft, Bell, BriefcaseBusiness, ClipboardList, Handshake, Layers3, Settings, Wallet } from "lucide-react";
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

export function DashboardShell({ title, role, children, description, backHref, backLabel = "Back" , activeSection = "applications" }: {
  title: string; role: string; children: React.ReactNode; description?: string;
  backHref?: string; backLabel?: string; activeSection?: DashboardSection;
}) {
  const isCreator = role.toUpperCase() === "CREATOR";
  return <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-xl bg-blue-600 text-sm font-black text-white">B.</span><span className="text-lg font-extrabold tracking-tight">Buildin</span></Link>
        <div className="flex items-center gap-3"><button type="button" aria-label="Notifications" className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100"><Bell size={19}/><span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-blue-600"/></button><span className="grid size-9 place-items-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700"> </span><SignOutButton/></div>
      </div>
    </header>
    <div className={`mx-auto grid max-w-[1600px] gap-6 px-4 py-5 sm:px-6 ${isCreator ? "lg:grid-cols-[76px_minmax(0,1fr)] lg:gap-4" : "lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-10"} lg:px-8 lg:py-8`}>
      <aside className={isCreator ? "relative z-30 hidden h-[calc(100vh-140px)] lg:sticky lg:top-20 lg:block" : "min-w-0 lg:border-r lg:border-slate-200 lg:pr-6"}>
        {isCreator ? <CreatorWorkspaceNav collapsed/> : <nav className="space-y-1 pt-3">
          {brandNavigation.map(item => { const Icon = item.icon; const active = activeSection === item.id; return <Link key={item.id} href={item.href} className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${active ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100"}`}><Icon size={19}/>{item.label}</Link>; })}
        </nav>}
      </aside>
      <main className={isCreator ? "min-w-0 pb-24 lg:pb-0" : "min-w-0"}>
        {isCreator && <div className="mb-4 lg:hidden"><CreatorWorkspaceNav/></div>}
        <div className="mb-7">
          {backHref && <Link href={backHref} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700"><ArrowLeft size={16}/>{backLabel}</Link>}
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-[34px]">{title}</h1>
          {description && <p className="mt-1.5 text-base text-slate-500">{description}</p>}
        </div>
        {children}
      </main>
    </div>
  </div>;
}
