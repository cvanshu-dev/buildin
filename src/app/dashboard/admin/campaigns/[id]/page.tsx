import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { CampaignReviewWorkspace } from "@/components/campaign-review-workspace";

export const dynamic = "force-dynamic";

export default async function CampaignReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor || !["ADMIN", "SUPER_ADMIN", "CAMPAIGN_MANAGER"].includes(actor.role)) redirect("/dashboard");
  const { id } = await params;
  const campaign = await prisma.campaign.findFirst({
    where: { id, ...(actor.role === "CAMPAIGN_MANAGER" ? { assignedManagerId: actor.id } : {}) },
    include: {
      assignedManager: { select: { id: true, name: true, email: true } },
      brand: { include: { members: { orderBy: { createdAt: "asc" }, take: 5, include: { user: { select: { id: true, name: true, email: true, contactPhone: true } } } } } },
      briefAttachments: { orderBy: { createdAt: "desc" } },
      applications: {
        orderBy: { createdAt: "desc" },
        include: {
          creatorProfile: { include: { user: { select: { id: true, name: true, email: true, contactPhone: true, image: true } }, socialAccounts: true } },
          negotiationOffers: { orderBy: { version: "asc" } },
          collaboration: { include: { assignment: { include: { manager: { select: { id: true, name: true } } } }, pricing: true } },
        },
      },
      collaborations: { select: { id: true, status: true, agreedAmount: true } },
    },
  });
  if (!campaign) notFound();
  const auditEvents = await prisma.auditLog.findMany({ where: { entityType: "CAMPAIGN", entityId: id }, orderBy: { createdAt: "desc" }, take: 100, include: { actor: { select: { name: true, email: true } } } });
  return <CampaignReviewWorkspace campaign={{ ...campaign, auditEvents }} canAssignManager={["ADMIN", "SUPER_ADMIN"].includes(actor.role)} />;
}
