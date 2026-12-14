import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/dashboard-shell";
import { ApplicationNegotiationPanel } from "@/components/application-negotiation-panel";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function BrandApplicationDealRoom({ params }: { params: Promise<{ applicationId: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "BRAND") redirect("/dashboard");
  const { applicationId } = await params;
  const application = await prisma.campaignApplication.findFirst({
    where: { id: applicationId, campaign: { brand: { members: { some: { userId: user.id } } } } },
    select: {
      id: true, status: true, proposedRate: true, pitch: true,
      creatorProfile: { select: { id: true, displayName: true, userId: true, categories: true, user: { select: { image: true } }, socialAccounts: { select: { platform: true, handle: true }, take: 1 } } },
      campaign: { select: { id: true, title: true, deliverables: true, brand: { select: { name: true } } } },
      collaboration: { select: { id: true } },
    },
  });
  if (!application) notFound();
  if (application.status === "ACCEPTED" && application.collaboration) redirect(`/dashboard/brand/collaborations/${application.collaboration.id}`);
  if (!["SUBMITTED", "SHORTLISTED", "NEGOTIATING"].includes(application.status)) redirect("/dashboard/brand?tab=applications");
  return <DashboardShell title="Negotiate" role="Brand">
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/dashboard/brand?tab=applications" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft size={16}/> Back to applications</Link>
      <div className="pb-1">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-950">Negotiate</h2>
        <p className="mt-1 text-sm text-slate-500">Discuss and finalize the collaboration terms.</p>
        <p className="mt-3 text-xs font-semibold text-slate-400">Campaign · <span className="text-slate-700">{application.campaign.title}</span></p>
      </div>
      <ApplicationNegotiationPanel campaignId={application.campaign.id} applicationId={application.id} role="BRAND" proposedRate={application.proposedRate} campaignDeliverables={Array.isArray(application.campaign.deliverables) ? application.campaign.deliverables as string[] : []} creator={{ name: application.creatorProfile.displayName || "Creator", image: application.creatorProfile.user.image, handle: application.creatorProfile.socialAccounts[0]?.handle, platform: application.creatorProfile.socialAccounts[0]?.platform, categories: application.creatorProfile.categories }}/>
    </div>
  </DashboardShell>;
}
