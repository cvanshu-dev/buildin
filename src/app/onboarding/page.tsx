import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { dashboardForRole } from "@/lib/roles";
import { OnboardingForm } from "@/components/onboarding-form";

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (user.role !== "PENDING") redirect(dashboardForRole(user.role));
  return <div className="min-h-screen bg-[#07100f] p-3 sm:p-6"><div className="mx-auto max-w-6xl"><OnboardingForm /></div></div>;
}
