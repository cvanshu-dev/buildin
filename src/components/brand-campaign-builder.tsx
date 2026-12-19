"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clock3, ImagePlus, Instagram, Plus, Search, Layers3, Users, Wallet, Handshake, MoreHorizontal, FileText, Pencil, Copy, Pause, Play, CheckCircle2, Trash2 } from "lucide-react";
import { MediaUploader } from "@/components/media-uploader";

type Campaign = {
  id: string;
  createdAt?: string;
  title: string;
  brief: string;
  coverImageUrl?: string | null;
  status: string;
  managementMode: string;
  objectives: string[];
  categories: string[];
  creatorCategories?: string[];
  platforms: string[];
  deliverables: string[];
  contentFormats?: string[];
  deliverableQuantities?: Record<string, number>;
  minimumFollowers: Record<string, number>;
  location: string | null;
  campaignLocationType?: string | null;
  promotionType?: string | null;
  promotionTarget?: string | null;
  promotionName?: string | null;
  creatorType?: string | null;
  audienceLocation?: string | null;
  compensationType?: string | null;
  productValue?: number | null;
  productDeliveryRequired?: boolean | null;
  totalBudget?: number | null;
  budgetMin: number | null;
  budgetMax: number | null;
  slots: number;
  applicationDeadline: string | null;
  startDate: string | null;
  endDate: string | null;
  _count?: { applications: number };
};

type FormState = {
  title: string;
  category: string;
  platforms: string[];
  promotionType: string;
  promotionTarget: string;
  promotionName: string;
  campaignLocationType: string;
  location: string;
  coverImageUrl: string;
  coverImagePublicId: string;
  contentFormats: string[];
  creatorCategories: string[];
  creatorType: string;
  minimumFollowers: Record<string, number>;
  audienceLocation: string;
  audienceLocationDetail: string;
  deliverableQuantities: Record<string, number>;
  compensationType: string;
  productValue: string;
  productDeliveryRequired: string;
  totalBudget: string;
  budgetMin: string;
  budgetMax: string;
  slots: string;
  applicationDeadline: string;
  startDate: string;
  endDate: string;
};

const steps = [
  { title: "Campaign basics", subtitle: "What are you promoting, and where?" },
  { title: "Campaign requirements", subtitle: "Choose your creator and content fit." },
  { title: "Budget and timeline", subtitle: "Set a clear budget and schedule." },
  { title: "Review and publish", subtitle: "Check the details before creators see it." },
];
const campaignCategories = ["Fashion", "Beauty", "Food & Beverage", "Fitness", "Travel", "Technology", "Lifestyle", "Education", "Other"];
const creatorCategories = ["Fashion", "Beauty & Skincare", "Fitness & Wellness", "Food & Beverage", "Travel", "Lifestyle", "Technology", "Gaming", "Education", "Entertainment", "Finance", "Other"];
const formats: Record<string, string[]> = {
  INSTAGRAM: ["Reel", "Story", "Feed post", "Carousel"],
};
const followerTiers = [
  { label: "Any audience", value: 0 },
  { label: "Nano · 1,000+", value: 1_000 },
  { label: "Micro · 10,000+", value: 10_000 },
  { label: "Mid-tier · 50,000+", value: 50_000 },
  { label: "Macro · 100,000+", value: 100_000 },
  { label: "Mega · 500,000+", value: 500_000 },
];
const promotionTypes = [
  ["PRODUCT_PROMOTION", "Product promotion"],
  ["SERVICE_PROMOTION", "Service promotion"],
  ["BUSINESS_PROMOTION", "Business promotion"],
  ["EVENT_PROMOTION", "Event promotion"],
  ["BRAND_AWARENESS", "Brand awareness"],
];
const promotionTargets = [
  ["PRODUCT", "Product"],
  ["SERVICE", "Service"],
  ["BUSINESS_STORE", "Business / Store"],
  ["EVENT", "Event"],
  ["APP_WEBSITE", "App / Website"],
];
const locationTypes = [
  ["ONLINE", "Online"],
  ["SPECIFIC_CITY", "Specific city"],
  ["MULTIPLE_CITIES", "Multiple cities"],
  ["PAN_INDIA", "Pan India"],
];
const creatorTypes = [
  ["UGC", "UGC creator", "Creates content for your brand"],
  ["INFLUENCER", "Influencer", "Promotes your brand to their audience"],
  ["BOTH", "Both", "Creates content and promotes it"],
];
const compensationTypes = [
  ["PAID", "Paid collaboration", "Creator compensation is paid"],
  ["EXCHANGE", "Product / service exchange", "Offer value in exchange for content"],
  ["PAID_AND_EXCHANGE", "Paid + product / service", "Combine creator pay and an exchange"],
];
const audienceLocations = ["Any location", "India", "Specific state", "Specific city"];
const platformNames: Record<string, string> = { INSTAGRAM: "Instagram" };
const amount = (value: number | null | undefined) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(value ?? 0);
const toInputDate = (value: string | null | undefined) => value ? new Date(value).toISOString().slice(0, 16) : "";

function blankForm(): FormState {
  return {
    title: "", category: "", platforms: ["INSTAGRAM"], promotionType: "", promotionTarget: "",
    promotionName: "", campaignLocationType: "ONLINE", location: "", coverImageUrl: "",
    coverImagePublicId: "", contentFormats: [], creatorCategories: [], creatorType: "",
    minimumFollowers: { INSTAGRAM: 0 }, audienceLocation: "Any location", audienceLocationDetail: "",
    deliverableQuantities: {}, compensationType: "PAID", productValue: "",
    productDeliveryRequired: "true", totalBudget: "", budgetMin: "", budgetMax: "", slots: "1",
    applicationDeadline: "", startDate: "", endDate: "",
  };
}

export function BrandCampaignBuilder({
  campaigns,
  brandName,
  busy,
  onReload,
  onLoadApps,
  onCampaignAction,
  activeCollaborationCount,
}: {
  campaigns: Campaign[];
  brandName: string;
  busy: boolean;
  onReload: () => Promise<void>;
  onLoadApps: (id: string) => Promise<void>;
  onCampaignAction: (id: string, status: string) => Promise<void>;
  activeCollaborationCount: number;
}) {
  const [form, setForm] = useState<FormState>(blankForm);
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [campaignQuery, setCampaignQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [autoSaveState, setAutoSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const lastAutosavedRef = useRef("");
  const draftCampaignIdRef = useRef<string | null>(null);
  const draftSaveInFlightRef = useRef<Promise<void> | null>(null);

  const averageBudget = useMemo(() => {
    const total = Number(form.totalBudget);
    const slots = Number(form.slots);
    return total > 0 && slots > 0 ? Math.floor(total / slots) : 0;
  }, [form.slots, form.totalBudget]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
    setFieldErrors((current) => {
      const next = { ...current };
      const keys = [String(key)];
      if (key === "deliverableQuantities") keys.push("deliverables");
      if (key === "budgetMin" || key === "budgetMax") keys.push("budgetMin", "budgetMax");
      if (key === "startDate" || key === "endDate") keys.push("startDate", "endDate", "applicationDeadline");
      for (const field of keys) delete next[field];
      return next;
    });
  }

  function togglePlatform(platform: string) {
    setForm((current) => {
      const platforms = current.platforms.includes(platform)
        ? current.platforms.filter((item) => item !== platform)
        : [...current.platforms, platform];
      const availableFormats = platforms.filter((item) => item === "INSTAGRAM").flatMap((item) => formats[item] ?? []);
      const deliverableQuantities = Object.fromEntries(
        Object.entries(current.deliverableQuantities).filter(([item]) => availableFormats.includes(item)),
      );
      const minimumFollowers = Object.fromEntries(
        platforms.map((item) => [item, current.minimumFollowers[item] ?? 0]),
      );
      return {
        ...current,
        platforms,
        contentFormats: current.contentFormats.filter((item) => availableFormats.includes(item)),
        deliverableQuantities,
        minimumFollowers,
      };
    });
  }

  function toggleValue(key: "contentFormats" | "creatorCategories", value: string) {
    update(key, form[key].includes(value) ? form[key].filter((item) => item !== value) : [...form[key], value]);
  }

  function validateStep(target: number) {
    const next: Record<string, string> = {};
    if (target > 0) {
      if (form.title.trim().length < 4) next.title = "Enter a campaign name (at least 4 characters).";
      if (!form.category) next.category = "Select a campaign category.";
      if (!form.platforms.length) next.platforms = "Select at least one platform.";
      if (!form.promotionType) next.promotionType = "Select a promotion type.";
      if (!form.promotionTarget) next.promotionTarget = "Choose what you are promoting.";
      if (form.promotionName.trim().length < 2) next.promotionName = "Enter the product or service name.";
      if (["SPECIFIC_CITY", "MULTIPLE_CITIES"].includes(form.campaignLocationType) && !form.location.trim()) {
        next.location = "Enter the city or cities for this campaign.";
      }
    }
    if (target > 1) {
      if (!form.contentFormats.length) next.contentFormats = "Select at least one content format.";
      if (!form.creatorCategories.length) next.creatorCategories = "Select at least one creator category.";
      if (!form.creatorType) next.creatorType = "Choose the type of creator you need.";
      if (!Object.keys(form.deliverableQuantities).length) next.deliverables = "Select at least one deliverable.";
    }
    if (target > 2) {
      const total = Number(form.totalBudget);
      const creators = Number(form.slots);
      if (!Number.isInteger(total) || total < 1) next.totalBudget = "Enter a valid total campaign budget.";
      if (!Number.isInteger(creators) || creators < 1) next.slots = "Enter at least one creator.";
      if (!form.applicationDeadline || new Date(form.applicationDeadline) <= new Date()) {
        next.applicationDeadline = "Choose a future application deadline.";
      }
      if (!form.startDate) next.startDate = "Choose a campaign start date.";
      if (!form.endDate) next.endDate = "Choose a campaign end date.";
      if (form.startDate && form.endDate && new Date(form.endDate) < new Date(form.startDate)) {
        next.endDate = "Campaign end must be on or after its start date.";
      }
      if (form.applicationDeadline && form.startDate && new Date(form.applicationDeadline) > new Date(form.startDate)) {
        next.applicationDeadline = "Deadline must be on or before the campaign start date.";
      }
      if (form.budgetMin && form.budgetMax && Number(form.budgetMax) < Number(form.budgetMin)) {
        next.budgetMax = "Maximum payout must be at least the minimum payout.";
      }
      if ((form.budgetMin && Number(form.budgetMin) > total) || (form.budgetMax && Number(form.budgetMax) > total)) {
        if (form.budgetMin && Number(form.budgetMin) > total) next.budgetMin = "Minimum payout cannot exceed the total budget.";
        if (form.budgetMax && Number(form.budgetMax) > total) next.budgetMax = "Maximum payout cannot exceed the total budget.";
      }
      if (["Specific state", "Specific city"].includes(form.audienceLocation) && !form.audienceLocationDetail.trim()) {
        next.audienceLocationDetail = "Enter the state or city for your target audience.";
      }
      if (["EXCHANGE", "PAID_AND_EXCHANGE"].includes(form.compensationType) && (form.productValue === "" || Number(form.productValue) < 0)) {
        next.productValue = "Enter the product or service value.";
      }
    }
    setFieldErrors(next);
    const firstInvalid = Object.keys(next)[0];
    if (firstInvalid) {
      const basicsFields = ["title", "category", "platforms", "promotionType", "promotionTarget", "promotionName", "location"];
      const requirementFields = ["contentFormats", "creatorCategories", "creatorType", "deliverables", "audienceLocationDetail", "productValue"];
      setStep(basicsFields.includes(firstInvalid) ? 0 : requirementFields.includes(firstInvalid) ? 1 : 2);
      setError("Please complete the highlighted fields before continuing.");
      window.setTimeout(() => {
        const field = document.querySelector<HTMLElement>(`[data-field="${firstInvalid}"]`);
        field?.scrollIntoView({ behavior: "smooth", block: "center" });
        field?.querySelector<HTMLElement>("input, select, textarea, button")?.focus({ preventScroll: true });
      }, 50);
      return false;
    }
    setError("");
    return true;
  }

  function createPayload(status: "DRAFT" | "PUBLISHED") {
    const nextStatus = editing && editing.status !== "DRAFT" ? editing.status : status;
    const deliverables = Object.entries(form.deliverableQuantities).map(([name]) => name);
    const deliverableSummary = Object.entries(form.deliverableQuantities)
      .map(([name, quantity]) => `${quantity} × ${name}`)
      .join(", ");
    const audience = form.audienceLocation === "Any location"
      ? "Any location"
      : [form.audienceLocation, form.audienceLocationDetail.trim()].filter(Boolean).join(": ");
    const brief = [
      `${form.promotionType.replaceAll("_", " ").toLowerCase()} for ${form.promotionName.trim() || "a brand offering"}.`,
      form.creatorType ? `Looking for ${form.creatorType.toLowerCase()} creators.` : "",
      deliverableSummary ? `Requested deliverables: ${deliverableSummary}.` : "",
    ].filter(Boolean).join(" ");
    return {
      title: form.title.trim(),
      brief: brief.length >= 30 ? brief : `Campaign from ${brandName}: ${brief} Creators can review the campaign details here.`,
      coverImageUrl: form.coverImageUrl || null,
      ...(form.coverImagePublicId ? { coverImagePublicId: form.coverImagePublicId } : {}),
      objectives: form.promotionType ? [form.promotionType.replaceAll("_", " ").toLowerCase()] : [],
      categories: form.category ? [form.category] : ["Other"],
      creatorCategories: form.creatorCategories,
      platforms: ["INSTAGRAM"],
      deliverables,
      contentFormats: form.contentFormats,
      deliverableQuantities: form.deliverableQuantities,
      minimumFollowers: form.minimumFollowers,
      promotionType: form.promotionType || undefined,
      promotionTarget: form.promotionTarget || undefined,
      promotionName: form.promotionName.trim() || undefined,
      campaignLocationType: form.campaignLocationType || undefined,
      creatorType: form.creatorType || undefined,
      audienceLocation: audience,
      compensationType: form.compensationType || undefined,
      productValue: form.productValue ? Number(form.productValue) : null,
      productDeliveryRequired: ["EXCHANGE", "PAID_AND_EXCHANGE"].includes(form.compensationType)
        ? form.productDeliveryRequired === "true"
        : null,
      totalBudget: form.totalBudget ? Number(form.totalBudget) : undefined,
      location: form.location.trim() || (form.campaignLocationType === "PAN_INDIA" ? "Pan India" : form.campaignLocationType === "ONLINE" ? "Online" : null),
      budgetMin: form.budgetMin ? Number(form.budgetMin) : null,
      budgetMax: form.budgetMax ? Number(form.budgetMax) : null,
      slots: Number(form.slots) || 1,
      applicationDeadline: form.applicationDeadline ? new Date(form.applicationDeadline).toISOString() : null,
      startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
      endDate: form.endDate ? new Date(form.endDate).toISOString() : null,
      status: nextStatus,
    };
  }

  useEffect(() => {
    if (!isCreating || (editing && editing.status !== "DRAFT") || form.title.trim().length < 4) {
      setAutoSaveState("idle");
      return;
    }
    const snapshot = JSON.stringify(form);
    if (snapshot === lastAutosavedRef.current) return;
    const timeout = window.setTimeout(async () => {
      // Serialize autosaves so concurrent field changes cannot create multiple drafts.
      if (draftSaveInFlightRef.current) {
        await draftSaveInFlightRef.current.catch(() => undefined);
        setForm((current) => ({ ...current }));
        return;
      }
      const saveId = draftCampaignIdRef.current ?? editing?.id ?? null;
      const request = (async () => {
        setAutoSaveState("saving");
        const payload = createPayload("DRAFT");
        const { coverImageUrl: _coverImageUrl, coverImagePublicId: _coverImagePublicId, ...draftPayload } = payload;
        const response = await fetch(saveId ? "/api/campaigns/" + saveId : "/api/campaigns", {
          method: saveId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draftPayload),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Autosave failed.");
        if (result.campaign?.id) {
          draftCampaignIdRef.current = result.campaign.id;
          setEditing(result.campaign);
        }
        lastAutosavedRef.current = snapshot;
        setAutoSaveState("saved");
      })();
      draftSaveInFlightRef.current = request;
      try { await request; }
      catch { setAutoSaveState("error"); }
      finally {
        draftSaveInFlightRef.current = null;
        // Re-run the effect if fields changed during the in-flight request.
        setForm((current) => ({ ...current }));
      }
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [form, isCreating, editing?.id, editing?.status]);

  async function save(status: "DRAFT" | "PUBLISHED") {
    if (status === "PUBLISHED" && !validateStep(3)) return;
    if (!form.title.trim() || form.title.trim().length < 4) {
      setFieldErrors({ title: "Enter a campaign name (at least 4 characters)." });
      setError("Please complete the highlighted field.");
      setStep(0);
      window.setTimeout(() => document.querySelector<HTMLElement>('[data-field="title"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
      return;
    }
    setWorking(true);
    setError("");
    setFieldErrors({});
    setMessage("");
    try {
      // Wait for a first autosave to return its ID; then update that draft.
      if (draftSaveInFlightRef.current) await draftSaveInFlightRef.current.catch(() => undefined);
      const campaignId = draftCampaignIdRef.current ?? editing?.id ?? null;
      const response = await fetch(campaignId ? "/api/campaigns/" + campaignId : "/api/campaigns", {
        method: campaignId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createPayload(status)),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to save campaign.");
      setMessage(editing ? "Campaign changes saved." : status === "PUBLISHED" ? "Campaign published. Creators can now discover it." : "Campaign saved as a draft.");
      setEditing(null);
      draftCampaignIdRef.current = null;
      lastAutosavedRef.current = "";
      setAutoSaveState("idle");
      setIsCreating(false);
      setForm(blankForm());
      setStep(0);
      await onReload();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save campaign.");
    } finally {
      setWorking(false);
    }
  }

  function editCampaign(campaign: Campaign) {
    const quantities = campaign.deliverableQuantities ?? {};
    const audience = campaign.audienceLocation ?? "Any location";
    const [audienceType, ...audienceDetails] = audience === "Any location" ? ["Any location"] : audience.split(": ");
    setEditing(campaign);
    draftCampaignIdRef.current = campaign.id;
    setIsCreating(true);
    setStep(0);
    setMessage("");
    setError("");
    setFieldErrors({});
    setForm({
      ...blankForm(),
      title: campaign.title,
      category: campaign.categories[0] ?? "",
      platforms: ["INSTAGRAM"],
      promotionType: campaign.promotionType ?? "",
      promotionTarget: campaign.promotionTarget ?? "",
      promotionName: campaign.promotionName ?? "",
      campaignLocationType: campaign.campaignLocationType ?? "ONLINE",
      location: campaign.location ?? "",
      coverImageUrl: campaign.coverImageUrl ?? "",
      contentFormats: campaign.contentFormats ?? [],
      creatorCategories: campaign.creatorCategories ?? [],
      creatorType: campaign.creatorType ?? "",
      minimumFollowers: campaign.minimumFollowers ?? {},
      audienceLocation: audienceType,
      audienceLocationDetail: audienceDetails.join(": "),
      deliverableQuantities: quantities,
      compensationType: campaign.compensationType ?? "PAID",
      productValue: campaign.productValue?.toString() ?? "",
      productDeliveryRequired: campaign.productDeliveryRequired === false ? "false" : "true",
      totalBudget: campaign.totalBudget?.toString() ?? "",
      budgetMin: campaign.budgetMin?.toString() ?? "",
      budgetMax: campaign.budgetMax?.toString() ?? "",
      slots: String(campaign.slots),
      applicationDeadline: toInputDate(campaign.applicationDeadline),
      startDate: toInputDate(campaign.startDate),
      endDate: toInputDate(campaign.endDate),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function duplicateCampaign(campaign: Campaign) {
    setWorking(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${campaign.title} (Copy)`.slice(0, 120),
          brief: campaign.brief,
          objectives: campaign.objectives ?? [],
          categories: campaign.categories,
          creatorCategories: campaign.creatorCategories ?? [],
          platforms: ["INSTAGRAM"],
          deliverables: campaign.deliverables ?? [],
          contentFormats: campaign.contentFormats ?? [],
          deliverableQuantities: campaign.deliverableQuantities ?? {},
          minimumFollowers: campaign.minimumFollowers ?? {},
          promotionType: campaign.promotionType,
          promotionTarget: campaign.promotionTarget,
          promotionName: campaign.promotionName,
          campaignLocationType: campaign.campaignLocationType,
          creatorType: campaign.creatorType,
          audienceLocation: campaign.audienceLocation,
          compensationType: campaign.compensationType,
          productValue: campaign.productValue,
          productDeliveryRequired: campaign.productDeliveryRequired,
          totalBudget: campaign.totalBudget,
          location: campaign.location,
          budgetMin: campaign.budgetMin,
          budgetMax: campaign.budgetMax,
          slots: campaign.slots,
          status: "DRAFT",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to duplicate campaign.");
      setMessage("Campaign duplicated as a draft.");
      await onReload();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to duplicate campaign.");
    } finally {
      setWorking(false);
    }
  }

  async function deleteCampaign(campaign: Campaign) {
    const confirmed = window.confirm(`Delete "${campaign.title}" permanently? This cannot be undone.`);
    if (!confirmed) return;
    setWorking(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/campaigns/${campaign.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to delete campaign.");
      setMessage("Campaign deleted.");
      await onReload();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete campaign.");
    } finally {
      setWorking(false);
    }
  }

  const availableFormats = form.platforms.flatMap((platform) => formats[platform] ?? []);
  const countByStatus = (status: string) => campaigns.filter((campaign) => campaign.status === status).length;
  const filteredCampaigns = campaigns.filter((campaign) => {
    const matchesStatus = statusFilter === "ALL" || campaign.status === statusFilter;
    const searchText = `${campaign.title} ${campaign.promotionName ?? ""} ${campaign.categories.join(" ")} ${campaign.platforms.join(" ")}`.toLowerCase();
    return matchesStatus && searchText.includes(campaignQuery.trim().toLowerCase());
  });
  const campaignStatusFilters: [string, string, number][] = [
    ["ALL", "All", campaigns.length],
    ["DRAFT", "Drafts", countByStatus("DRAFT")],
    ["PUBLISHED", "Live", countByStatus("PUBLISHED")],
    ["PAUSED", "Paused", countByStatus("PAUSED")],
    ["CLOSED", "Closed", countByStatus("CLOSED")],
  ];
  const startCampaign = () => {
    setEditing(null);
    draftCampaignIdRef.current = null;
    lastAutosavedRef.current = "";
    setAutoSaveState("idle");
    setForm(blankForm());
    setStep(0);
    setError("");
    setFieldErrors({});
    setMessage("");
    setIsCreating(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
      <button id="brand-campaign-create" type="button" onClick={startCampaign} className="hidden" tabIndex={-1} aria-hidden="true" />
      {message && <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-950">{message}</p>}
      {error && <p role="alert" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900">{error}</p>}

      {!isCreating && <section className="mb-6 hidden gap-3 md:grid md:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={<Layers3 size={21}/>} label="Total Campaigns" value={campaigns.length.toString()} />
        <MetricCard icon={<Users size={21}/>} label="Applications" value={campaigns.reduce((sum, item) => sum + (item._count?.applications ?? 0), 0).toString()} />
        <MetricCard icon={<Handshake size={21}/>} label="Active Collaborations" value={activeCollaborationCount.toString()} />
        <MetricCard icon={<Wallet size={21}/>} label="Total Budget" value={amount(campaigns.reduce((sum, item) => sum + (item.totalBudget ?? item.budgetMax ?? item.budgetMin ?? 0), 0))} />
      </section>}

      {isCreating && <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-slate-50 px-5 py-5 sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[#111827]">{editing ? "Edit campaign" : "Create campaign"}</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{steps[step].title}</h2>
              <p className="mt-1 text-sm text-slate-600">{steps[step].subtitle}</p>
            </div>
            <span className="rounded-full border border-white bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-600" role="status">{autoSaveState === "saving" ? "Saving draft…" : autoSaveState === "saved" ? "Draft saved" : autoSaveState === "error" ? "Autosave failed · keep editing and retry" : "Draft saves automatically"}</span>
          </div>
          <div className="mt-6 grid grid-cols-4 gap-2" aria-label={`Step ${step + 1} of 4`}>
            {steps.map((item, index) => <button key={item.title} type="button" onClick={() => { if (index <= step || validateStep(index)) setStep(index); }} className="group text-left" aria-current={index === step ? "step" : undefined} aria-label={`Go to step ${index + 1}: ${item.title}`}>
              <span className={`block h-1.5 rounded-full transition ${index <= step ? "bg-[#111827]" : "bg-slate-200"}`} />
              <span className={`mt-2 hidden text-[11px] font-semibold sm:block ${index === step ? "text-slate-900" : index < step ? "text-slate-900" : "text-slate-500"}`}>{index < step ? <Check size={12} className="mr-1 inline" /> : null}{String(index + 1).padStart(2, "0")} · {item.title}</span>
            </button>)}
          </div>
        </div>

        <div className="grid gap-7 p-5 sm:p-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(250px,.6fr)]">
          <div className="min-w-0">
            {step === 0 && <div className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field fieldKey="title" error={fieldErrors.title} label="Campaign name" hint="Give your campaign a clear, memorable title." className="sm:col-span-2">
                  <input autoFocus maxLength={120} value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="e.g. New Summer Collection" className={inputClass} />
                </Field>
                <Field label="Brand">
                  <div className={`${inputClass} flex items-center bg-slate-50 font-medium`}>{brandName}<span className="ml-auto text-xs text-slate-900">Verified</span></div>
                </Field>
                <Field fieldKey="category" error={fieldErrors.category} label="Campaign category">
                  <select value={form.category} onChange={(event) => update("category", event.target.value)} className={inputClass}>
                    <option value="">Select a category</option>{campaignCategories.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
              </div>

              <Field fieldKey="platforms" error={fieldErrors.platforms} label="Choose your platforms" hint="Instagram campaigns are supported currently.">
                <div className="grid gap-3 sm:grid-cols-2">
                  <PlatformCard selected={form.platforms.includes("INSTAGRAM")} title="Instagram" subtitle="Reels · Stories · Posts" onClick={() => { if (!form.platforms.includes("INSTAGRAM")) togglePlatform("INSTAGRAM"); }} icon={<Instagram size={21} />} />
                </div>
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field fieldKey="promotionType" error={fieldErrors.promotionType} label="Promotion type">
                  <select value={form.promotionType} onChange={(event) => update("promotionType", event.target.value)} className={inputClass}>
                    <option value="">What is your campaign goal?</option>{promotionTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </Field>
                <Field fieldKey="promotionTarget" error={fieldErrors.promotionTarget} label="What are you promoting?">
                  <select value={form.promotionTarget} onChange={(event) => update("promotionTarget", event.target.value)} className={inputClass}>
                    <option value="">Choose what you are promoting</option>{promotionTargets.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </Field>
                <Field fieldKey="promotionName" error={fieldErrors.promotionName} label="Product or service name" className="sm:col-span-2">
                  <input maxLength={120} value={form.promotionName} onChange={(event) => update("promotionName", event.target.value)} placeholder="e.g. Daily Glow Serum" className={inputClass} />
                </Field>
                <Field label="Campaign location">
                  <select value={form.campaignLocationType} onChange={(event) => update("campaignLocationType", event.target.value)} className={inputClass}>
                    {locationTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </Field>
                {["SPECIFIC_CITY", "MULTIPLE_CITIES"].includes(form.campaignLocationType) && <Field fieldKey="location" error={fieldErrors.location} label={form.campaignLocationType === "SPECIFIC_CITY" ? "City" : "Cities"} hint="Separate multiple cities with commas.">
                  <input maxLength={100} value={form.location} onChange={(event) => update("location", event.target.value)} placeholder={form.campaignLocationType === "SPECIFIC_CITY" ? "e.g. Mumbai" : "e.g. Mumbai, Pune, Delhi"} className={inputClass} />
                </Field>}
              </div>

              <Field label="Campaign cover" hint="Optional · JPG or PNG · up to 8 MB">
                {form.coverImageUrl && <img src={form.coverImageUrl} alt="Campaign cover preview" className="mb-3 h-40 w-full rounded-2xl object-cover" />}
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-700"><ImagePlus size={17} />{form.coverImageUrl ? "Replace cover image" : "Upload a campaign cover"}</div>
                  <MediaUploader context="campaign-cover" accept="image/jpeg,image/png,image/webp" maxSizeMb={8} onUpload={(asset) => {
                    update("coverImageUrl", asset.secure_url);
                    update("coverImagePublicId", asset.public_id);
                  }} />
                </div>
              </Field>
            </div>}

            {step === 1 && <div className="space-y-6">
              <Field fieldKey="contentFormats" error={fieldErrors.contentFormats} label="Content format" hint="The content style a creator can make. Select all that apply.">
                <div className="flex flex-wrap gap-2">{availableFormats.map((item) => <Chip key={item} active={form.contentFormats.includes(item)} onClick={() => toggleValue("contentFormats", item)}>{item}</Chip>)}</div>
                {!availableFormats.length && <p className="text-sm text-slate-900">Select Instagram in Campaign basics.</p>}
              </Field>

              <Field fieldKey="creatorCategories" error={fieldErrors.creatorCategories} label="Creator category" hint="Choose the creator niches most relevant to this campaign.">
                <div className="flex flex-wrap gap-2">{creatorCategories.map((item) => <Chip key={item} active={form.creatorCategories.includes(item)} onClick={() => toggleValue("creatorCategories", item)}>{item}</Chip>)}</div>
              </Field>

              <Field fieldKey="creatorType" error={fieldErrors.creatorType} label="What kind of creator are you looking for?">
                <div className="grid gap-3 md:grid-cols-3">{creatorTypes.map(([value, title, description]) => <ChoiceCard key={value} selected={form.creatorType === value} onClick={() => update("creatorType", value)} title={title} description={description} />)}</div>
              </Field>

              <Field label="Minimum followers" hint="Choose the minimum audience size for each selected platform. UGC creators can use “Any audience”.">
                <div className="grid gap-3 sm:grid-cols-2">{form.platforms.map((platform) => <label key={platform} className="rounded-2xl border border-slate-200 p-4">
                  <span className="block text-sm font-semibold text-slate-800">{platformNames[platform]}</span>
                  <select value={form.minimumFollowers[platform] ?? 0} onChange={(event) => update("minimumFollowers", { ...form.minimumFollowers, [platform]: Number(event.target.value) })} className={`${inputClass} mt-2`}>
                    {followerTiers.map((tier) => <option key={tier.value} value={tier.value}>{tier.label}</option>)}
                  </select>
                </label>)}</div>
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Audience location" hint="Optional target. Creators can self-assess; audience demographics aren’t verified yet.">
                  <select value={form.audienceLocation} onChange={(event) => update("audienceLocation", event.target.value)} className={inputClass}>
                    {audienceLocations.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                {["Specific state", "Specific city"].includes(form.audienceLocation) && <Field fieldKey="audienceLocationDetail" error={fieldErrors.audienceLocationDetail} label={form.audienceLocation === "Specific state" ? "State" : "City"}>
                  <input maxLength={80} value={form.audienceLocationDetail} onChange={(event) => update("audienceLocationDetail", event.target.value)} placeholder={form.audienceLocation === "Specific state" ? "e.g. Maharashtra" : "e.g. Mumbai"} className={inputClass} />
                </Field>}
              </div>

              <Field fieldKey="deliverables" error={fieldErrors.deliverables} label="Deliverables" hint="What the creator must deliver. Set quantities separately for each item.">
                <div className="space-y-2">{availableFormats.map((item) => {
                  const quantity = form.deliverableQuantities[item];
                  return <div key={item} className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${quantity ? "border-slate-200 bg-slate-50/60" : "border-slate-200 bg-white"}`}>
                    <label className="flex min-w-0 items-center gap-3 text-sm font-medium text-slate-800">
                      <input type="checkbox" checked={Boolean(quantity)} onChange={(event) => update("deliverableQuantities", event.target.checked ? { ...form.deliverableQuantities, [item]: 1 } : Object.fromEntries(Object.entries(form.deliverableQuantities).filter(([name]) => name !== item)))} className="size-4 accent-slate-900" />
                      {item}
                    </label>
                    {quantity && <div className="flex items-center gap-2 text-xs text-slate-500"><span>Quantity</span><input aria-label={`${item} quantity`} type="number" min={1} max={100} value={quantity} onChange={(event) => update("deliverableQuantities", { ...form.deliverableQuantities, [item]: Math.max(1, Number(event.target.value) || 1) })} className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-sm text-slate-900" /></div>}
                  </div>;
                })}</div>
                {!availableFormats.length && <p className="text-sm text-slate-500">Choose a platform first to see deliverable options.</p>}
              </Field>

              <Field label="Product or service arrangement">
                <div className="grid gap-3 md:grid-cols-3">{compensationTypes.map(([value, title, description]) => <ChoiceCard key={value} selected={form.compensationType === value} onClick={() => update("compensationType", value)} title={title} description={description} />)}</div>
              </Field>
              {["EXCHANGE", "PAID_AND_EXCHANGE"].includes(form.compensationType) && <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
                <Field fieldKey="productValue" error={fieldErrors.productValue} label="Product / service value (₹)">
                  <input type="number" min={0} step={1} value={form.productValue} onChange={(event) => update("productValue", event.target.value)} placeholder="e.g. 2500" className={inputClass} />
                </Field>
                <Field label="Product delivery required?">
                  <select value={form.productDeliveryRequired} onChange={(event) => update("productDeliveryRequired", event.target.value)} className={inputClass}><option value="true">Yes, ship or arrange delivery</option><option value="false">No, creator collects / accesses it</option></select>
                </Field>
              </div>}
            </div>}

            {step === 2 && <div className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field fieldKey="totalBudget" error={fieldErrors.totalBudget} label="Total campaign budget (₹)" hint="Your total planned spend for this campaign.">
                  <input autoFocus type="number" min={1} step={1} value={form.totalBudget} onChange={(event) => update("totalBudget", event.target.value)} placeholder="e.g. 20000" className={inputClass} />
                </Field>
                <Field fieldKey="slots" error={fieldErrors.slots} label="Number of creators">
                  <input type="number" min={1} max={100} step={1} value={form.slots} onChange={(event) => update("slots", event.target.value)} className={inputClass} />
                </Field>
                <Field fieldKey="budgetMin" error={fieldErrors.budgetMin} label="Minimum creator payout (₹)" hint="Optional">
                  <input type="number" min={0} step={1} value={form.budgetMin} onChange={(event) => update("budgetMin", event.target.value)} placeholder="Not specified" className={inputClass} />
                </Field>
                <Field fieldKey="budgetMax" error={fieldErrors.budgetMax} label="Maximum creator payout (₹)" hint="Optional">
                  <input type="number" min={0} step={1} value={form.budgetMax} onChange={(event) => update("budgetMax", event.target.value)} placeholder="Not specified" className={inputClass} />
                </Field>
              </div>

              <section className="rounded-2xl border border-slate-100 bg-[#f1f5f9] p-5 text-slate-900">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500"><span className="text-slate-300">₹</span> Budget snapshot</div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div><p className="text-xs text-slate-400">Total budget</p><p className="mt-1 text-lg font-bold">{form.totalBudget ? amount(Number(form.totalBudget)) : "—"}</p></div>
                  <div><p className="text-xs text-slate-400">Creators needed</p><p className="mt-1 text-lg font-bold">{form.slots || "—"}</p></div>
                  <div><p className="text-xs text-slate-400">Avg. per creator</p><p className="mt-1 text-lg font-bold">{averageBudget ? amount(averageBudget) : "—"}</p></div>
                </div>
                <p className="mt-3 text-[11px] text-slate-400">Average is total budget divided by creators; final creator payouts may vary.</p>
              </section>

              <div className="grid gap-5 sm:grid-cols-3">
                <Field fieldKey="applicationDeadline" error={fieldErrors.applicationDeadline} label="Application deadline">
                  <input type="datetime-local" value={form.applicationDeadline} onChange={(event) => update("applicationDeadline", event.target.value)} className={inputClass} />
                </Field>
                <Field fieldKey="startDate" error={fieldErrors.startDate} label="Campaign starts">
                  <input type="datetime-local" value={form.startDate} onChange={(event) => update("startDate", event.target.value)} className={inputClass} />
                </Field>
                <Field fieldKey="endDate" error={fieldErrors.endDate} label="Campaign ends">
                  <input type="datetime-local" value={form.endDate} onChange={(event) => update("endDate", event.target.value)} className={inputClass} />
                </Field>
              </div>
            </div>}

            {step === 3 && <CampaignPreview form={form} brandName={brandName} averageBudget={averageBudget} />}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <div className="flex gap-2">
                {step > 0 && <button type="button" onClick={() => { setError(""); setFieldErrors({}); setStep((current) => current - 1); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><ArrowLeft size={16} /> Back</button>}
                <button type="button" onClick={() => { setEditing(null); draftCampaignIdRef.current = null; lastAutosavedRef.current = ""; setIsCreating(false); setForm(blankForm()); setStep(0); setError(""); setFieldErrors({}); }} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-50">{editing ? "Cancel edit" : "Exit builder"}</button>
              </div>
              {step < 3 ? <button type="button" onClick={() => { if (validateStep(step + 1)) setStep((current) => current + 1); }} className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#000000]">Continue <ArrowRight size={16} /></button> : <div className="flex flex-wrap gap-2">
                {(!editing || editing.status === "DRAFT") && <button type="button" disabled={working || busy} onClick={() => void save("DRAFT")} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{working ? "Saving…" : "Save as draft"}</button>}
                <button type="button" disabled={working || busy} onClick={() => void save("PUBLISHED")} className="rounded-xl bg-gradient-to-r from-slate-900 to-slate-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50">{working ? "Saving…" : editing ? "Save changes" : "Publish campaign"}</button>
              </div>}
            </div>
          </div>

          <aside className="hidden xl:block">
            <div className="sticky top-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Campaign at a glance</p>
              <h3 className="mt-3 break-words text-lg font-bold text-slate-950">{form.title || "Your campaign title"}</h3>
              <p className="mt-1 text-sm text-slate-500">{brandName}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">{form.platforms.map((item) => <span key={item} className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">{platformNames[item]}</span>)}{form.category && <span className="rounded-full bg-white px-2.5 py-1 text-xs text-slate-600">{form.category}</span>}</div>
              <div className="my-4 border-t border-slate-200" />
              <SummaryLine label="Promotion" value={form.promotionName || "Add product or service"} />
              <SummaryLine label="Creator type" value={creatorTypes.find(([value]) => value === form.creatorType)?.[1] ?? "Choose a creator type"} />
              <SummaryLine label="Deliverables" value={Object.entries(form.deliverableQuantities).map(([item, quantity]) => `${quantity} × ${item}`).join(", ") || "Select deliverables"} />
              <SummaryLine label="Campaign budget" value={form.totalBudget ? amount(Number(form.totalBudget)) : "Set a budget"} />
              <SummaryLine label="Creators" value={form.slots || "1"} />
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Clock3 size={14} />{form.applicationDeadline ? `Apply by ${new Date(form.applicationDeadline).toLocaleDateString("en-IN")}` : "Set an application deadline"}</div>
            </div>
          </aside>
        </div>
      </section>}

      <section>
        <div className="mb-4 md:hidden">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-3" role="group" aria-label="Filter campaigns by status" style={{ scrollbarWidth: "none" }}>
            {campaignStatusFilters.map(([value, label, count]) => {
              const displayLabel = value === "ALL" ? "All Campaigns" : value === "PUBLISHED" ? "Active" : value === "CLOSED" ? "Completed" : label;
              return <button key={value} type="button" onClick={() => setStatusFilter(value)} aria-pressed={statusFilter === value} className={"inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold transition " + (statusFilter === value ? "border-[#111827] bg-[#111827] text-white shadow-sm" : "border-slate-200 bg-white text-slate-600")}>
                {displayLabel}<span className={"rounded-full px-1.5 py-0.5 text-[10px] " + (statusFilter === value ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500")}>{count}</span>
              </button>;
            })}
          </div>
          <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
            <label className="relative min-w-0 flex-1"><Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><input aria-label="Search campaigns" value={campaignQuery} onChange={(event) => setCampaignQuery(event.target.value)} placeholder="Search campaigns..." className="h-[52px] w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-slate-500"/></label>
            <div className="inline-flex h-[52px] shrink-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700">Newest <span className="text-slate-400">⌄</span></div>
          </div>
        </div>
        <div className="mb-5 hidden flex-wrap items-center justify-between gap-4 border-b border-slate-200 md:flex">
          <div className="flex min-w-0 gap-6 overflow-x-auto" role="group" aria-label="Filter campaigns by status">
            {campaignStatusFilters.map(([value, label, count]) => {
              const displayLabel = value === "ALL" ? "All Campaigns" : value === "PUBLISHED" ? "Active" : value === "CLOSED" ? "Completed" : label;
              return <button key={value} type="button" onClick={() => setStatusFilter(value)} aria-pressed={statusFilter === value} className={"relative shrink-0 pb-3 text-sm font-semibold transition " + (statusFilter === value ? "text-[#111827]" : "text-slate-500 hover:text-slate-900")}>
                {displayLabel}<span className={"ml-2 text-xs " + (statusFilter === value ? "text-slate-900" : "text-slate-400")}>{count}</span>
                {statusFilter === value && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[#111827]" />}
              </button>;
            })}
          </div>
          <div className="flex items-center gap-2 pb-2"><label className="relative"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input aria-label="Search campaigns" value={campaignQuery} onChange={(event) => setCampaignQuery(event.target.value)} placeholder="Search campaigns" className="w-40 rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-slate-500 sm:w-48"/></label><span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Newest</span></div>
        </div>
        {filteredCampaigns.length ? <div className="grid gap-3">
          {filteredCampaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} busy={working || busy} onApps={() => onLoadApps(campaign.id)} onEdit={() => editCampaign(campaign)} onDuplicate={() => void duplicateCampaign(campaign)} onDelete={() => void deleteCampaign(campaign)} onAction={(status) => void onCampaignAction(campaign.id, status)} />)}
        </div> : campaigns.length > 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center"><p className="font-semibold text-slate-900">No campaigns match these filters</p><p className="mt-1 text-sm text-slate-500">Try another search or choose a different status.</p><button type="button" onClick={() => { setCampaignQuery(""); setStatusFilter("ALL"); }} className="mt-4 text-sm font-semibold text-slate-900 hover:text-slate-950">Clear filters</button></div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center"><p className="font-semibold text-slate-900">Your campaign list starts here</p><p className="mt-1 text-sm text-slate-500">Create a draft to review your setup, then publish when you’re ready.</p></div>}
      </section>
    </div>
  );
}

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-4 focus:ring-slate-600/10";

function Field({ label, hint, className = "", fieldKey, error, children }: { label: string; hint?: string; className?: string; fieldKey?: string; error?: string; children: React.ReactNode }) {
  return <label data-field={fieldKey} data-invalid={Boolean(error)} className={`block min-w-0 ${className}`}><span className="block text-sm font-semibold text-slate-800">{label}</span>{hint && <span className="mt-1 block text-xs leading-5 text-slate-500">{hint}</span>}<div className={`mt-2 ${error ? "[&>input]:!border-red-500 [&>select]:!border-red-500 [&>textarea]:!border-red-500 [&>div]:!border-red-500 [&>div]:!ring-1 [&>div]:!ring-red-100" : ""}`}>{children}</div>{error && <span role="alert" className="mt-1.5 block text-xs font-medium text-red-600">{error}</span>}</label>;
}
function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-pressed={active} className={`rounded-full border px-3.5 py-2 text-sm font-medium transition ${active ? "border-slate-300 bg-slate-50 text-slate-950" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>{active && <Check size={14} className="mr-1 inline" />}{children}</button>;
}
function ChoiceCard({ selected, title, description, onClick }: { selected: boolean; title: string; description: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-pressed={selected} className={`rounded-2xl border p-4 text-left transition ${selected ? "border-slate-300 bg-slate-50/70 ring-2 ring-slate-100" : "border-slate-200 hover:border-slate-300"}`}><span className="flex items-start justify-between gap-2 text-sm font-bold text-slate-900">{title}{selected && <Check size={16} className="shrink-0 text-slate-900" />}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span></button>;
}
function PlatformCard({ selected, title, subtitle, icon, onClick }: { selected: boolean; title: string; subtitle: string; icon: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-pressed={selected} className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${selected ? "border-slate-300 bg-gradient-to-br from-slate-50 to-slate-50 ring-2 ring-slate-100" : "border-slate-200 hover:border-slate-300"}`}><span className={`grid size-11 shrink-0 place-items-center rounded-xl ${selected ? "bg-gradient-to-br from-slate-900 to-slate-600 text-white" : "bg-slate-100 text-slate-500"}`}>{icon}</span><span className="min-w-0 flex-1"><span className="block font-bold text-slate-900">{title}</span><span className="mt-0.5 block text-xs text-slate-500">{subtitle}</span></span><span className={`grid size-5 place-items-center rounded-full border ${selected ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300"}`}>{selected && <Check size={13} />}</span></button>;
}
function SummaryLine({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-3 py-2 text-xs"><span className="shrink-0 text-slate-500">{label}</span><span className="max-w-[65%] text-right font-semibold text-slate-800">{value}</span></div>;
}

function CampaignPreview({ form, brandName, averageBudget }: { form: FormState; brandName: string; averageBudget: number }) {
  const target = promotionTargets.find(([value]) => value === form.promotionTarget)?.[1] ?? "Not selected";
  const creatorType = creatorTypes.find(([value]) => value === form.creatorType)?.[1] ?? "Not selected";
  const compensation = compensationTypes.find(([value]) => value === form.compensationType)?.[1] ?? "Not selected";
  const location = locationTypes.find(([value]) => value === form.campaignLocationType)?.[1] ?? "Online";
  const audience = form.audienceLocation === "Any location" ? "Any location" : `${form.audienceLocation}${form.audienceLocationDetail ? ` · ${form.audienceLocationDetail}` : ""}`;
  return <div className="space-y-4">
    <div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Creator-facing preview</p><h3 className="mt-1 text-lg font-bold text-slate-950">Review every detail before publishing.</h3></div>
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {form.coverImageUrl ? <img src={form.coverImageUrl} alt="" className="h-48 w-full object-cover" /> : <div className="grid h-36 place-items-center bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100 text-sm font-semibold text-slate-900">Campaign cover image (optional)</div>}
      <div className="space-y-4 p-5">
        <div><p className="text-xs font-semibold text-slate-900">{brandName} · {form.category || "Campaign category"}</p><h4 className="mt-1 text-xl font-bold text-slate-950">{form.title || "Campaign name"}</h4></div>
        <div className="flex flex-wrap gap-2">{form.platforms.map((item) => <span key={item} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{platformNames[item]}</span>)}{form.contentFormats.map((item) => <span key={item} className="rounded-full bg-slate-50 px-3 py-1 text-xs text-slate-950">{item}</span>)}</div>
        <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          <PreviewLine label="Promoting" value={`${form.promotionName || "Product / service name"} · ${target}`} />
          <PreviewLine label="Creator type" value={creatorType} />
          <PreviewLine label="Creator categories" value={form.creatorCategories.join(", ") || "Not selected"} />
          <PreviewLine label="Minimum followers" value={form.platforms.map((platform) => `${platformNames[platform]} ${new Intl.NumberFormat("en-IN").format(form.minimumFollowers[platform] ?? 0)}+`).join(" · ") || "Any"} />
          <PreviewLine label="Deliverables" value={Object.entries(form.deliverableQuantities).map(([item, quantity]) => `${quantity} × ${item}`).join(", ") || "Not selected"} />
          <PreviewLine label="Compensation" value={compensation} />
          {["EXCHANGE", "PAID_AND_EXCHANGE"].includes(form.compensationType) && <PreviewLine label="Product / service value" value={form.productValue ? amount(Number(form.productValue)) : "Not set"} />}
          <PreviewLine label="Budget" value={form.totalBudget ? `${amount(Number(form.totalBudget))} total · ${averageBudget ? amount(averageBudget) + " avg/creator" : ""}` : "Not set"} />
          <PreviewLine label="Creators needed" value={form.slots || "1"} />
          <PreviewLine label="Application deadline" value={form.applicationDeadline ? new Date(form.applicationDeadline).toLocaleString("en-IN") : "Not set"} />
          <PreviewLine label="Campaign dates" value={form.startDate && form.endDate ? `${new Date(form.startDate).toLocaleDateString("en-IN")} – ${new Date(form.endDate).toLocaleDateString("en-IN")}` : "Not set"} />
          <PreviewLine label="Campaign location" value={form.location || location} />
          <PreviewLine label="Audience location" value={audience} />
        </div>
        <p className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs leading-5 text-slate-950">Creators apply through Buildin. Once you publish, eligible creators can discover and apply to this campaign.</p>
      </div>
    </article>
  </div>;
}
function PreviewLine({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-medium text-slate-900">{value}</p></div>;
}

function CampaignCard({ campaign, busy, onApps, onEdit, onDuplicate, onDelete, onAction }: {
  campaign: Campaign; busy: boolean; onApps: () => void; onEdit: () => void; onDuplicate: () => void; onDelete: () => void; onAction: (status: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const statusStyles: Record<string, string> = { PUBLISHED: "bg-slate-50 text-slate-900", DRAFT: "bg-slate-100 text-slate-600", PAUSED: "bg-slate-50 text-slate-900", CLOSED: "bg-slate-100 text-slate-600" };
  const statusLabel = campaign.status === "PUBLISHED" ? "Active" : campaign.status === "CLOSED" ? "Completed" : campaign.status.charAt(0) + campaign.status.slice(1).toLowerCase();
  const applicationCount = campaign._count?.applications ?? 0;
  const budget = amount(campaign.totalBudget ?? campaign.budgetMax ?? campaign.budgetMin);
  const created = campaign.createdAt ? new Date(campaign.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null;
  const menu = <><button type="button" aria-label="Close campaign actions" className="fixed inset-0 z-20 cursor-default" onClick={(event) => { event.stopPropagation(); setMenuOpen(false); }}/><div role="menu" onClick={(event) => event.stopPropagation()} aria-label={"Campaign actions for " + campaign.title} className="absolute right-0 top-11 z-30 min-w-[205px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 text-left shadow-[0_16px_45px_rgba(15,23,42,.16)]"><p className="px-3 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Campaign actions</p>
    <MenuAction icon={<FileText size={15}/>} onClick={() => { setMenuOpen(false); onApps(); }}>View applications <span className="ml-auto text-[10px] text-slate-400">{applicationCount}</span></MenuAction>
    <MenuAction icon={<Pencil size={15}/>} onClick={() => { setMenuOpen(false); onEdit(); }}>Edit campaign</MenuAction>
    <MenuAction icon={<Copy size={15}/>} onClick={() => { setMenuOpen(false); onDuplicate(); }}>Duplicate campaign</MenuAction><MenuAction icon={<Trash2 size={15}/>} danger onClick={() => { setMenuOpen(false); onDelete(); }}>Delete campaign</MenuAction><div className="my-1.5 border-t border-slate-100"/>
    {campaign.status === "DRAFT" && <MenuAction icon={<Play size={15}/>} onClick={() => { setMenuOpen(false); onAction("PUBLISHED"); }}>Publish campaign</MenuAction>}
    {campaign.status === "PUBLISHED" && <MenuAction icon={<Pause size={15}/>} onClick={() => { setMenuOpen(false); onAction("PAUSED"); }}>Pause campaign</MenuAction>}
    {campaign.status === "PAUSED" && <MenuAction icon={<Play size={15}/>} onClick={() => { setMenuOpen(false); onAction("PUBLISHED"); }}>Resume campaign</MenuAction>}
    {["PUBLISHED", "PAUSED"].includes(campaign.status) && <MenuAction icon={<CheckCircle2 size={15}/>} danger onClick={() => { setMenuOpen(false); onAction("CLOSED"); }}>Complete campaign</MenuAction>}
  </div></>;
  return <article role="button" tabIndex={0} aria-label={"Open applications for " + campaign.title} onClick={onApps} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onApps(); } }} className="group cursor-pointer rounded-2xl border border-slate-200/90 bg-white px-4 py-4 shadow-[0_2px_8px_rgba(16,24,40,.035)] transition hover:border-slate-200 hover:shadow-[0_7px_22px_rgba(16,24,40,.07)] focus:outline-none focus:ring-2 focus:ring-slate-600/30 sm:px-5">
    <div className="flex items-start gap-3 md:hidden">
      {campaign.coverImageUrl ? <img src={campaign.coverImageUrl} alt="" className="size-[74px] shrink-0 rounded-xl bg-slate-100 object-cover" /> : <div className="grid size-[74px] shrink-0 place-items-center rounded-xl bg-[#f1f5f9] text-xl font-bold text-[#111827]">{campaign.title.slice(0,1).toUpperCase()}</div>}
      <div className="min-w-0 flex-1 pt-0.5">
        <h3 className="truncate text-[17px] font-bold tracking-tight text-slate-950">{campaign.title}</h3>
        <p className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] text-slate-600">{campaign.platforms.map((item) => <span key={item} className="inline-flex items-center gap-1">{item === "INSTAGRAM" ? <Instagram size={15} className="text-[#475569]"/> : null}{platformNames[item] ?? item}</span>)}{campaign.categories.length > 0 && <><span className="text-slate-300">·</span><span className="truncate">{campaign.categories.join(", ")}</span></>}</p>
        {created && <p className="mt-1.5 text-[12px] text-slate-500">Created {created}</p>}
        <span className={"mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold " + (statusStyles[campaign.status] ?? statusStyles.DRAFT)}><span className={"size-1.5 rounded-full " + (campaign.status === "PUBLISHED" ? "bg-slate-900" : campaign.status === "PAUSED" ? "bg-slate-900" : "bg-slate-400")}/>{statusLabel}</span>
      </div>
      <div className="relative -mr-1 -mt-1 shrink-0" onClick={(event) => event.stopPropagation()}>
        <button type="button" aria-label={"Actions for " + campaign.title} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-slate-50"><MoreHorizontal size={21}/></button>
        {menuOpen && menu}
      </div>
    </div>
    <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3 md:hidden">
      <div className="min-w-0 pr-2"><p className="text-[11px] text-slate-500">Applications</p><p className="mt-1 text-lg font-bold leading-tight tabular-nums text-slate-950">{applicationCount}</p></div>
      <div className="min-w-0 px-3"><p className="text-[11px] text-slate-500">Creators</p><p className="mt-1 text-lg font-bold leading-tight tabular-nums text-slate-950">{campaign.slots}</p></div>
      <div className="min-w-0 pl-3"><p className="text-[11px] text-slate-500">Budget</p><p className="mt-1 truncate text-lg font-bold leading-tight tabular-nums text-slate-950">{budget}</p></div>
    </div>
    <div className="hidden md:grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(110px,.24fr)_minmax(110px,.24fr)_minmax(135px,.3fr)_auto] xl:items-center">
      <div className="flex min-w-0 items-center gap-4">
        {campaign.coverImageUrl ? <img src={campaign.coverImageUrl} alt="" className="size-16 shrink-0 rounded-xl bg-slate-100 object-cover sm:size-[88px]" /> : <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-[#f1f5f9] text-xl font-bold text-[#111827] sm:size-[88px] sm:text-2xl">{campaign.title.slice(0,1).toUpperCase()}</div>}
        <div className="min-w-0"><h3 className="truncate text-[17px] font-bold tracking-tight text-slate-950">{campaign.title}</h3><p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-slate-600">{campaign.platforms.map((item) => platformNames[item] ?? item).join(" · ")}{campaign.categories.length > 0 && <><span className="text-slate-300">·</span>{campaign.categories.join(", ")}</>}</p>{created && <p className="mt-2 text-[12px] text-slate-500">Created {created}</p>}</div>
      </div>
      <div className="flex items-center xl:justify-center"><span className={"inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold " + (statusStyles[campaign.status] ?? statusStyles.DRAFT)}><span className={"size-1.5 rounded-full " + (campaign.status === "PUBLISHED" ? "bg-slate-900" : campaign.status === "PAUSED" ? "bg-slate-900" : "bg-slate-400")}/>{statusLabel}</span></div>
      <div className="border-l-0 pl-0 xl:border-l xl:pl-4"><p className="text-[11px] text-slate-500">Applications</p><p className="mt-1 text-lg font-bold tabular-nums text-slate-950">{applicationCount}</p></div>
      <div className="border-l border-slate-100 pl-4"><p className="text-[11px] text-slate-500">Creators</p><p className="mt-1 text-lg font-bold tabular-nums text-slate-950">{campaign.slots}</p></div>
      <div className="flex items-center justify-between gap-3 border-l-0 pl-0 xl:border-l xl:pl-4"><div><p className="text-[11px] text-slate-500">Budget</p><p className="mt-1 whitespace-nowrap text-lg font-bold tabular-nums text-slate-950">{budget}</p></div><div className="relative" onClick={(event) => event.stopPropagation()}><button type="button" aria-label={"Actions for " + campaign.title} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className={"grid size-10 place-items-center rounded-xl border transition " + (menuOpen ? "border-slate-200 bg-slate-50 text-slate-900" : "border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900")}><MoreHorizontal size={20}/></button>{menuOpen && menu}</div></div>
    </div>
  </article>;
}
function MenuAction({ children, onClick, danger = false, icon }: { children: React.ReactNode; onClick: () => void; danger?: boolean; icon?: React.ReactNode }) {
  return <button role="menuitem" type="button" onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition ${danger ? "text-red-600 hover:bg-red-50" : "text-slate-700 hover:bg-slate-50"}`}><span className={danger ? "text-red-500" : "text-slate-400"}>{icon}</span>{children}</button>;
}

function MetricCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="flex min-h-[104px] items-center gap-5 rounded-2xl border border-slate-200/80 bg-white px-6 py-5 shadow-[0_2px_10px_rgba(15,23,42,0.035)]">
    <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-[#f1f5f9] text-xl font-bold text-[#111827]">{icon}</span>
    <div className="min-w-0"><p className="text-[26px] font-bold tracking-tight text-slate-950">{value}</p><p className="mt-0.5 text-sm font-medium text-slate-600">{label}</p></div>
  </div>;
}
