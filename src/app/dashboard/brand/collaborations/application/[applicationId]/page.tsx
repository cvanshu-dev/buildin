import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function BrandApplicationDealRoomRedirect({ params }: { params: Promise<{ applicationId: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "BRAND") redirect("/dashboard");
  const { applicationId } = await params;
  redirect(`/dashboard/brand?tab=applications&negotiate=${encodeURIComponent(applicationId)}`);
}
