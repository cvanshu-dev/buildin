import { redirect } from "next/navigation";

export default function BrandCampaignsPage() {
  redirect("/dashboard/brand?tab=campaigns");
}
