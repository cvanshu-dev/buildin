import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { AdminStaffManager } from "@/components/admin-staff-manager";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const user = await getCurrentUser();
  if (!user || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) redirect("/dashboard/admin");
  return <div className="min-h-screen bg-slate-50"><div className="mx-auto max-w-7xl px-4 pt-6 sm:px-8"><Link href="/dashboard/admin" className="text-sm font-semibold text-blue-700 hover:underline">← Back to admin dashboard</Link></div><AdminStaffManager /></div>;
}
