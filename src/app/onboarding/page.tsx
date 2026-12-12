import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { dashboardForRole } from "@/lib/roles";
import { OnboardingForm } from "@/components/onboarding-form";

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (user.role !== "PENDING") redirect(dashboardForRole(user.role));
  return <main className="min-h-screen bg-[#f7f8f7]"><OnboardingForm /></main>;
}
