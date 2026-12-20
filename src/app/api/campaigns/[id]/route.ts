import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

const updateSchema=z.object({
 title:z.string().trim().min(4).max(120).optional(),brief:z.string().trim().min(30).max(5000).optional(),
 coverImageUrl:z.string().url().max(2048).nullable().optional(),
 coverImagePublicId:z.string().min(1).max(240).nullable().optional(),
 objectives:z.array(z.string().trim().min(2).max(100)).max(10).optional(),categories:z.array(z.string().trim().min(1).max(50)).min(1).max(12).optional(),
 platforms:z.array(z.enum(["INSTAGRAM","YOUTUBE"])).min(1).max(2).optional(),deliverables:z.array(z.string().trim().min(2).max(300)).max(20).optional(),contentFormats:z.array(z.string().trim().min(1).max(80)).max(10).optional(),deliverableQuantities:z.record(z.string().trim().min(1).max(80),z.number().int().min(1).max(100)).optional(),creatorCategories:z.array(z.string().trim().min(1).max(50)).max(12).optional(),minimumFollowers:z.record(z.string().trim().min(1).max(30),z.number().int().min(0).max(100000000)).optional(),location:z.string().trim().max(100).nullable().optional(),
 budgetMin:z.number().int().min(0).nullable().optional(),budgetMax:z.number().int().min(0).nullable().optional(),
 promotionType:z.enum(["PRODUCT_PROMOTION","SERVICE_PROMOTION","BUSINESS_PROMOTION","EVENT_PROMOTION","BRAND_AWARENESS"]).optional(),promotionTarget:z.enum(["PRODUCT","SERVICE","BUSINESS_STORE","EVENT","APP_WEBSITE"]).optional(),promotionName:z.string().trim().min(2).max(120).optional(),campaignLocationType:z.enum(["ONLINE","SPECIFIC_CITY","MULTIPLE_CITIES","PAN_INDIA"]).optional(),creatorType:z.enum(["UGC","INFLUENCER","BOTH"]).optional(),audienceLocation:z.string().trim().max(100).optional(),compensationType:z.enum(["PAID","EXCHANGE","PAID_AND_EXCHANGE"]).optional(),productValue:z.number().int().min(0).max(100000000).nullable().optional(),productDeliveryRequired:z.boolean().nullable().optional(),totalBudget:z.number().int().min(1).max(1000000000).optional(),
 slots:z.number().int().min(1).max(100).optional(),applicationDeadline:z.string().datetime().nullable().optional(),
 startDate:z.string().datetime().nullable().optional(),endDate:z.string().datetime().nullable().optional(),
 status:z.enum(["DRAFT","PUBLISHED","PAUSED","CLOSED"]).optional()
}).refine(v=>Object.keys(v).length>0,"Provide at least one field to update.");
const transitions:Record<string,string[]>={DRAFT:["PENDING_REVIEW"],PENDING_REVIEW:["PENDING_REVIEW"],PUBLISHED:["PENDING_REVIEW","PAUSED","CLOSED"],PAUSED:["PENDING_REVIEW","PUBLISHED","CLOSED"],CLOSED:[]};
function stringArray(value:Prisma.JsonValue):string[]{
 return Array.isArray(value)?value.filter((item):item is string=>typeof item==="string"):[];
}
function numberRecord(value:Prisma.JsonValue):Record<string,number>{
 if(!value||Array.isArray(value)||typeof value!=="object")return {};
 const result:Record<string,number>={};
 for(const [key,item] of Object.entries(value))if(typeof item==="number"&&Number.isFinite(item))result[key]=item;
 return result;
}
export async function PATCH(request:Request,context:{params:Promise<{id:string}>}){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 if(user.role!=="BRAND")return NextResponse.json({error:"Brand account required."},{status:403});
 const {id}=await context.params;const parsed=updateSchema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:parsed.error.issues[0]?.message??"Invalid update."},{status:400});
 const campaign=await prisma.campaign.findFirst({where:{id,brand:{members:{some:{userId:user.id,title:"Owner"}}}}});
 if(!campaign)return NextResponse.json({error:"Campaign not found."},{status:404});
 const d=parsed.data;
 const savedStatus=d.status==="PUBLISHED"||(campaign.status==="PUBLISHED"&&Object.keys(d).some(key=>key!=="status"))?"PENDING_REVIEW":d.status;
 const {coverImagePublicId,status:_requestedStatus,...restUpdateData}=d;
 const updateData={...restUpdateData,...(savedStatus!==undefined?{status:savedStatus}:{})};
 const nextMin=d.budgetMin!==undefined?d.budgetMin:campaign.budgetMin,nextMax=d.budgetMax!==undefined?d.budgetMax:campaign.budgetMax;
 if(nextMin!=null&&nextMax!=null&&nextMax<nextMin)return NextResponse.json({error:"Maximum budget must be greater than minimum."},{status:400});
 const totalBudget=d.totalBudget??campaign.totalBudget;
 if(totalBudget!=null&&((nextMin!=null&&nextMin>totalBudget)||(nextMax!=null&&nextMax>totalBudget)))return NextResponse.json({error:"Creator payout limits cannot exceed the total campaign budget."},{status:400});
 const start=d.startDate!==undefined?(d.startDate?new Date(d.startDate):null):campaign.startDate;
 const end=d.endDate!==undefined?(d.endDate?new Date(d.endDate):null):campaign.endDate;
 if(start&&end&&end<start)return NextResponse.json({error:"Campaign end date must be after its start date."},{status:400});
 if(savedStatus&&savedStatus!==campaign.status&&!transitions[campaign.status]?.includes(savedStatus))return NextResponse.json({error:"This campaign status transition is not allowed. Brand submissions are queued for admin review."},{status:409});
 const deadline=d.applicationDeadline!==undefined?(d.applicationDeadline?new Date(d.applicationDeadline):null):campaign.applicationDeadline;
 if(d.status==="PUBLISHED"&&deadline&&deadline<=new Date())return NextResponse.json({error:"Set a future application deadline before publishing."},{status:400});
 if(deadline&&start&&deadline>start)return NextResponse.json({error:"Application deadline must be on or before the campaign start date."},{status:400});
 const publishFields={
  promotionType:d.promotionType??campaign.promotionType,
  promotionTarget:d.promotionTarget??campaign.promotionTarget,
  promotionName:d.promotionName??campaign.promotionName,
  creatorType:d.creatorType??campaign.creatorType,
  creatorCategories:d.creatorCategories??campaign.creatorCategories,
   platforms:d.platforms??campaign.platforms,
   minimumFollowers:d.minimumFollowers??numberRecord(campaign.minimumFollowers),
  compensationType:d.compensationType??campaign.compensationType,
  totalBudget:d.totalBudget??campaign.totalBudget,
  deliverables:d.deliverables??stringArray(campaign.deliverables),
  deliverableQuantities:d.deliverableQuantities??numberRecord(campaign.deliverableQuantities),
  contentFormats:d.contentFormats??stringArray(campaign.contentFormats),
  startDate:start,
  endDate:end,
  applicationDeadline:deadline,
 };
  if(d.status==="PUBLISHED"&&(!publishFields.promotionType||!publishFields.promotionTarget||!publishFields.promotionName||!publishFields.creatorType||!publishFields.creatorCategories.length||!publishFields.platforms.length||publishFields.platforms.some(platform=>!Object.hasOwn(publishFields.minimumFollowers,platform))||!publishFields.compensationType||!publishFields.totalBudget||!publishFields.deliverables.length||publishFields.deliverables.some(item=>!Object.hasOwn(publishFields.deliverableQuantities,item))||!publishFields.contentFormats.length||!publishFields.startDate||!publishFields.endDate||!publishFields.applicationDeadline)) {
  return NextResponse.json({error:"Complete the campaign requirements, budget, deliverables and timeline before publishing."},{status:400});
 }
  const supportedFormats:Record<string,string[]>={INSTAGRAM:["Reel","Story","Feed post","Carousel"],YOUTUBE:["YouTube Short","Dedicated video","Integrated video"]};
  if(d.status==="PUBLISHED"&&(publishFields.contentFormats.some(item=>!publishFields.platforms.some(platform=>supportedFormats[platform]?.includes(item)))||publishFields.deliverables.some(item=>!publishFields.platforms.some(platform=>supportedFormats[platform]?.includes(item))))) {
   return NextResponse.json({error:"Choose content formats and deliverables that match the selected platform."},{status:400});
  }
  if(d.status==="PUBLISHED"&&["EXCHANGE","PAID_AND_EXCHANGE"].includes(publishFields.compensationType??"")&&(d.productValue??campaign.productValue)==null) {
  return NextResponse.json({error:"Enter the product or service value for exchange campaigns."},{status:400});
 }
 let media:{id:string}|null=null;
 if(coverImagePublicId){
  if(!d.coverImageUrl)return NextResponse.json({error:"Campaign cover URL is required with its upload."},{status:400});
  const url=new URL(d.coverImageUrl);
  if(url.protocol!=="https:"||url.hostname!=="res.cloudinary.com")return NextResponse.json({error:"Campaign cover must be hosted on Cloudinary."},{status:400});
  media=await prisma.mediaAsset.findFirst({where:{ownerUserId:user.id,publicId:coverImagePublicId,context:"campaign-cover",resourceType:"image",secureUrl:d.coverImageUrl,linkedAt:null},select:{id:true}});
  if(!media)return NextResponse.json({error:"Campaign cover upload is not verified, already attached, or not owned by this account."},{status:403});
 }else if(d.coverImageUrl!==undefined&&d.coverImageUrl!==campaign.coverImageUrl&&d.coverImageUrl!==null){
  return NextResponse.json({error:"Upload a new campaign cover before changing its image."},{status:400});
 }
 try{
  const updated=await prisma.$transaction(async tx=>{
   const current=await tx.campaign.findUnique({where:{id},select:{status:true,slots:true}});
   if(!current)throw new Error("NOT_FOUND");
   if(savedStatus&&savedStatus!==current.status&&!transitions[current.status]?.includes(savedStatus))throw new Error("STATUS_CONFLICT");
   const accepted=await tx.campaignApplication.count({where:{campaignId:id,status:"ACCEPTED"}});
   if((d.slots??current.slots)<accepted)throw new Error("SLOTS_BELOW_ACCEPTED");
   const result=await tx.campaign.update({where:{id},data:{...updateData,...(d.applicationDeadline!==undefined?{applicationDeadline:deadline}:{}),...(d.startDate!==undefined?{startDate:start}:{}),...(d.endDate!==undefined?{endDate:end}:{})}});
   if(media){
    const linked=await tx.mediaAsset.updateMany({where:{id:media.id,ownerUserId:user.id,context:"campaign-cover",linkedAt:null},data:{linkedAt:new Date()}});
    if(linked.count!==1)throw new Error("MEDIA_ALREADY_LINKED");
   }
   return result;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  return NextResponse.json({campaign:updated});
 }catch(e){
  if(e instanceof Error&&e.message==="SLOTS_BELOW_ACCEPTED")return NextResponse.json({error:"Slots cannot be lower than accepted creators."},{status:409});
  if(e instanceof Error&&e.message==="STATUS_CONFLICT")return NextResponse.json({error:"Campaign status changed. Refresh and try again."},{status:409});
  if(e instanceof Error&&e.message==="NOT_FOUND")return NextResponse.json({error:"Campaign not found."},{status:404});
  if(e instanceof Error&&e.message==="MEDIA_ALREADY_LINKED")return NextResponse.json({error:"Campaign cover upload was already attached. Upload again."},{status:409});
  if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2034")return NextResponse.json({error:"Campaign was updated concurrently. Retry."},{status:409});
  throw e;
 }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
 const user = await getCurrentUser();
 if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
 if (user.role !== "BRAND") return NextResponse.json({ error: "Brand account required." }, { status: 403 });
 const { id } = await context.params;
 try {
  await prisma.$transaction(async (tx) => {
   const campaign = await tx.campaign.findFirst({
    where: { id, brand: { members: { some: { userId: user.id, title: "Owner" } } } },
    select: { id: true },
   });
   if (!campaign) throw new Error("NOT_FOUND");
   const [applications, collaborations, invitations] = await Promise.all([
    tx.campaignApplication.count({ where: { campaignId: id } }),
    tx.collaboration.count({ where: { campaignId: id } }),
    tx.campaignInvitation.count({ where: { campaignId: id } }),
   ]);
   if (applications || collaborations || invitations) throw new Error("CAMPAIGN_IN_USE");
   await tx.campaign.delete({ where: { id } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return NextResponse.json({ success: true });
 } catch (error) {
  if (error instanceof Error && error.message === "NOT_FOUND") {
   return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  if (error instanceof Error && error.message === "CAMPAIGN_IN_USE") {
   return NextResponse.json({ error: "This campaign has applications, invitations, or collaborations. Close it instead of deleting its history." }, { status: 409 });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
   return NextResponse.json({ error: "Campaign activity changed while deleting. Refresh and try again." }, { status: 409 });
  }
  throw error;
 }
}
