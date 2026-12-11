import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { BrandCollaborationWorkspace } from "@/components/brand-collaboration-workspace";
import { DashboardShell } from "@/components/dashboard-shell";
export const dynamic = "force-dynamic";
export default async function BrandCollaborationPage({params}:{params:Promise<{id:string}>}){
 const user=await getCurrentUser();if(!user||user.role!=="BRAND")redirect("/dashboard");
 const {id}=await params;const access=await prisma.collaboration.findFirst({where:{id,campaign:{brand:{members:{some:{userId:user.id}}}}},select:{id:true}});
 if(!access)notFound();
 return <DashboardShell title="Deal negotiation" role="Brand"><BrandCollaborationWorkspace id={id}/></DashboardShell>;
}