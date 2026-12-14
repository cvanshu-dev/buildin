import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { DashboardShell } from "@/components/dashboard-shell";
import { WalletPanel } from "@/components/wallet-panel";

export const dynamic = "force-dynamic";

export default async function CreatorWalletPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "CREATOR") redirect("/dashboard");
  return (
    <DashboardShell title="Wallet" role="Creator" userName={user.name} userImage={user.image}>
      <WalletPanel role="CREATOR" />
    </DashboardShell>
  );
}
