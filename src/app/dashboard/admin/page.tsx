import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { isStaffRole } from "@/lib/roles";
import { AdminDashboard } from "@/components/admin-dashboard";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();
  if (!user || !isStaffRole(user.role)) redirect("/dashboard");
  const admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  const canCampaigns = ["ADMIN", "SUPER_ADMIN", "CAMPAIGN_MANAGER"].includes(user.role);
  return <>
    <div className="mx-auto mt-6 grid max-w-7xl gap-2 px-4 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
      {canCampaigns && <Link href="/dashboard/admin/campaigns" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"><span className="block">Campaign Management</span><span className="mt-1 block text-xs font-normal text-slate-500">Review full campaign and brand details, edit and publish →</span></Link>}
      <Link href="/dashboard/admin/operations" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"><span className="block">Managed Operations</span><span className="mt-1 block text-xs font-normal text-slate-500">Take operational ownership of funded collaborations →</span></Link>
      {admin && <Link href="/dashboard/admin/trust" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"><span className="block">Issues & Disputes</span><span className="mt-1 block text-xs font-normal text-slate-500">Investigate and resolve collaboration disputes →</span></Link>}
      {admin && <Link href="/dashboard/admin/staff" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"><span className="block">Staff & Team</span><span className="mt-1 block text-xs font-normal text-slate-500">Manage operational staff access and roles →</span></Link>}
    </div>
    <AdminDashboard role={user.role} name={user.name} />
  </>;
}
