import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  title: z.string().trim().min(4).max(120).optional(),
  brief: z.string().trim().min(30).max(5000).optional(),
  coverImageUrl: z.string().url().max(2048).nullable().optional(),
  objectives: z.array(z.string().trim().min(2).max(100)).max(10).optional(),
  categories: z.array(z.string().trim().min(1).max(50)).min(1).max(12).optional(),
  platforms: z.array(z.enum(["INSTAGRAM", "YOUTUBE"])).min(1).max(2).optional(),
  deliverables: z.array(z.string().trim().min(2).max(300)).max(20).optional(),
  contentFormats: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  deliverableQuantities: z.record(z.string().trim().min(1).max(80), z.number().int().min(1).max(100)).optional(),
  minimumFollowers: z.record(z.string().trim().min(1).max(30), z.number().int().min(0).max(100000000)).optional(),
  creatorCategories: z.array(z.string().trim().min(1).max(50)).max(12).optional(),
  promotionType: z.enum(["PRODUCT_PROMOTION","SERVICE_PROMOTION","BUSINESS_PROMOTION","EVENT_PROMOTION","BRAND_AWARENESS"]).optional(),
  promotionTarget: z.enum(["PRODUCT","SERVICE","BUSINESS_STORE","EVENT","APP_WEBSITE"]).optional(),
  promotionName: z.string().trim().min(2).max(120).optional(),
  campaignLocationType: z.enum(["ONLINE","SPECIFIC_CITY","MULTIPLE_CITIES","PAN_INDIA"]).optional(),
  creatorType: z.enum(["UGC","INFLUENCER","BOTH"]).optional(),
  audienceLocation: z.string().trim().max(100).optional(),
  compensationType: z.enum(["PAID","EXCHANGE","PAID_AND_EXCHANGE"]).optional(),
  productValue: z.number().int().min(0).max(100000000).nullable().optional(),
  productDeliveryRequired: z.boolean().nullable().optional(),
  totalBudget: z.number().int().min(1).max(1000000000).nullable().optional(),
  location: z.string().trim().max(100).nullable().optional(),
  budgetMin: z.number().int().min(0).nullable().optional(),
  budgetMax: z.number().int().min(0).nullable().optional(),
  slots: z.number().int().min(1).max(100).optional(),
  applicationDeadline: z.string().datetime().nullable().optional(),
  startDate: z.string().datetime().nullable().optional(),
  endDate: z.string().datetime().nullable().optional(),
  status: z.enum(["PUBLISHED","PAUSED","CLOSED","REJECTED"]).optional(),
  assignedManagerId: z.string().min(1).nullable().optional(),
}).refine(v => Object.keys(v).length > 0, "Provide at least one field to update.");

const transitions: Record<string, string[]> = {
  DRAFT: ["PUBLISHED", "REJECTED"],
  PENDING_REVIEW: ["PUBLISHED", "REJECTED"],
  PUBLISHED: ["PAUSED", "CLOSED"],
  PAUSED: ["PUBLISHED", "CLOSED"],
  REJECTED: [],
  CLOSED: [],
};

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "SUPER_ADMIN", "CAMPAIGN_MANAGER"].includes(actor.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid campaign update." }, { status: 400 });

  const current = await prisma.campaign.findUnique({
    where: { id },
    select: { id: true, status: true, assignedManagerId: true, applicationDeadline: true, startDate: true, endDate: true, budgetMin: true, budgetMax: true, totalBudget: true, slots: true, promotionType: true, promotionTarget: true, promotionName: true, creatorType: true, creatorCategories: true, platforms: true, minimumFollowers: true, compensationType: true, deliverables: true, deliverableQuantities: true, contentFormats: true },
  });
  if (!current) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  if (actor.role === "CAMPAIGN_MANAGER") {
    if (current.assignedManagerId !== actor.id) return NextResponse.json({ error: "This campaign is not assigned to you." }, { status: 403 });
    if (parsed.data.assignedManagerId !== undefined || parsed.data.status) return NextResponse.json({ error: "Only an administrator can publish, reject or reassign campaigns." }, { status: 403 });
  }
  if (parsed.data.assignedManagerId !== undefined && !["ADMIN", "SUPER_ADMIN"].includes(actor.role)) return NextResponse.json({ error: "Only administrators can assign campaign managers." }, { status: 403 });
  if (parsed.data.assignedManagerId) {
    const manager = await prisma.user.findFirst({ where: { id: parsed.data.assignedManagerId, role: "CAMPAIGN_MANAGER", status: "ACTIVE" }, select: { id: true } });
    if (!manager) return NextResponse.json({ error: "Select an active campaign manager." }, { status: 400 });
  }
  if (parsed.data.status && current.status !== parsed.data.status && !transitions[current.status]?.includes(parsed.data.status)) {
    return NextResponse.json({ error: "This campaign status transition is not allowed." }, { status: 409 });
  }

  const d = parsed.data;
  const min = d.budgetMin !== undefined ? d.budgetMin : current.budgetMin;
  const max = d.budgetMax !== undefined ? d.budgetMax : current.budgetMax;
  const total = d.totalBudget !== undefined ? d.totalBudget : current.totalBudget;
  if (min != null && max != null && max < min) return NextResponse.json({ error: "Maximum budget must be greater than minimum." }, { status: 400 });
  if (total != null && ((min != null && min > total) || (max != null && max > total))) return NextResponse.json({ error: "Creator payout limits cannot exceed the total campaign budget." }, { status: 400 });
  const deadline = d.applicationDeadline !== undefined ? (d.applicationDeadline ? new Date(d.applicationDeadline) : null) : current.applicationDeadline;
  const start = d.startDate !== undefined ? (d.startDate ? new Date(d.startDate) : null) : current.startDate;
  const end = d.endDate !== undefined ? (d.endDate ? new Date(d.endDate) : null) : current.endDate;
  if (start && end && end < start) return NextResponse.json({ error: "Campaign end date must be after its start date." }, { status: 400 });
  if (deadline && start && deadline > start) return NextResponse.json({ error: "Application deadline must be on or before the campaign start date." }, { status: 400 });
  if (d.status === "PUBLISHED") {
    const promotionType = d.promotionType ?? current.promotionType;
    const promotionTarget = d.promotionTarget ?? current.promotionTarget;
    const promotionName = d.promotionName ?? current.promotionName;
    const creatorType = d.creatorType ?? current.creatorType;
    const creatorCategories = d.creatorCategories ?? current.creatorCategories;
    const platforms = d.platforms ?? current.platforms;
    const compensationType = d.compensationType ?? current.compensationType;
    const deliverables = d.deliverables ?? (Array.isArray(current.deliverables) ? current.deliverables.filter((v): v is string => typeof v === "string") : []);
    const formats = d.contentFormats ?? (Array.isArray(current.contentFormats) ? current.contentFormats.filter((v): v is string => typeof v === "string") : []);
    const quantities = d.deliverableQuantities ?? (current.deliverableQuantities && typeof current.deliverableQuantities === "object" && !Array.isArray(current.deliverableQuantities) ? current.deliverableQuantities as Record<string, number> : {});
    const followers = d.minimumFollowers ?? (current.minimumFollowers && typeof current.minimumFollowers === "object" && !Array.isArray(current.minimumFollowers) ? current.minimumFollowers as Record<string, number> : {});
    if (!promotionType || !promotionTarget || !promotionName || !creatorType || !creatorCategories.length || !platforms.length || platforms.some(p => !Object.hasOwn(followers, p)) || !compensationType || !total || !deliverables.length || deliverables.some(item => !Object.hasOwn(quantities, item)) || !formats.length || !deadline || !start || !end) {
      return NextResponse.json({ error: "Complete campaign requirements, creator criteria, budget, deliverables and timeline before publishing." }, { status: 400 });
    }
    if (deadline <= new Date()) return NextResponse.json({ error: "Application deadline must be in the future." }, { status: 400 });
  }

  const { applicationDeadline, startDate, endDate, ...rest } = d;
  const updateData: Prisma.CampaignUncheckedUpdateInput = {
    ...rest,
    ...(applicationDeadline !== undefined ? { applicationDeadline: applicationDeadline ? new Date(applicationDeadline) : null } : {}),
    ...(startDate !== undefined ? { startDate: startDate ? new Date(startDate) : null } : {}),
    ...(endDate !== undefined ? { endDate: endDate ? new Date(endDate) : null } : {}),
  };
  try {
    const updated = await prisma.$transaction(async tx => {
      const accepted = await tx.campaignApplication.count({ where: { campaignId: id, status: "ACCEPTED" } });
      if (d.slots !== undefined && d.slots < accepted) throw new Error("SLOTS_BELOW_ACCEPTED");
      const saved = await tx.campaign.update({ where: { id }, data: updateData });
      await tx.auditLog.create({ data: { actorId: actor.id, action: d.status === "PUBLISHED" ? "CAMPAIGN_APPROVED_AND_PUBLISHED" : d.status === "REJECTED" ? "CAMPAIGN_REJECTED" : "CAMPAIGN_ADMIN_EDITED", entityType: "CAMPAIGN", entityId: id, metadata: { previousStatus: current.status, nextStatus: saved.status, changedFields: Object.keys(d), previousCampaign: { title: current.id, status: current.status }, editorRole: actor.role } } });
      return saved;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ campaign: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "SLOTS_BELOW_ACCEPTED") return NextResponse.json({ error: "Creator slots cannot be lower than the number of already accepted creators." }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return NextResponse.json({ error: "Campaign was updated concurrently. Refresh and retry." }, { status: 409 });
    throw error;
  }
}
