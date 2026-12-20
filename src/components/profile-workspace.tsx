
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MediaUploader } from "@/components/media-uploader";
import { SignOutButton } from "@/components/sign-out-button";

type PortfolioItem = {
  id: string;
  title: string;
  mediaUrl: string;
  mediaType: string;
};

type SocialAccount = {
  id: string;
  platform: string;
  handle: string;
  profileUrl?: string;
  followers?: number | null;
  source?: string;
};

type VerificationItem = {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  reviewedAt: string | null;
};

type ProfileData = {
  id?: string;
  name?: string;
  displayName?: string;
  contactPhone?: string | null;
  logoUrl?: string | null;
  user?: { image: string | null; contactPhone?: string | null };
  bio?: string | null;
  city?: string | null;
  state?: string | null;
  website?: string | null;
  industry?: string | null;
  description?: string | null;
  address?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  phone?: string | null;
  gstin?: string | null;
  categories?: string[];
  specialties?: string[];
  languages?: string[];
  portfolioItems?: PortfolioItem[];
  socialAccounts?: SocialAccount[];
};

type ProfileResponse = {
  profile: ProfileData | null;
  error?: string;
};

type VerificationResponse = {
  item: VerificationItem | null;
  error?: string;
};

type FormValues = Record<string, string>;

export function ProfileWorkspace({
  type,
}: {
  type: "CREATOR" | "BRAND";
}) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [verification, setVerification] =
    useState<VerificationItem | null>(null);

  const [form, setForm] = useState<FormValues>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [portfolioMediaType, setPortfolioMediaType] = useState<"IMAGE" | "VIDEO">("IMAGE");
  const [portfolioPublicId, setPortfolioPublicId] = useState("");
  const [portfolioResourceType, setPortfolioResourceType] = useState<"image" | "video" | "raw" | "">("");
  const [platform, setPlatform] = useState("INSTAGRAM");
  const [creatorSection, setCreatorSection] = useState<"profile" | "portfolio" | "social" | "verification">("profile");
  const [handle, setHandle] = useState("");
  const [socialProfileUrl, setSocialProfileUrl] = useState("");
  const creatorCategoryOptions = ["Beauty & Skincare", "Fashion & Style", "Lifestyle", "Food & Beverage", "Travel", "Fitness & Wellness", "Technology", "Gaming", "Education", "Parenting", "Home & Decor", "Photography", "Art & Design", "Business & Finance", "Entertainment", "Automotive", "Sports", "Music", "Comedy", "Personal Care", "Luxury", "Pets", "Sustainability", "Other"];

  // Load profile and latest verification status.
  const load = useCallback(async () => {
    try {
      const [profileResponse, verificationResponse] = await Promise.all([
        fetch("/api/profile", { cache: "no-store" }),
        fetch("/api/verification", { cache: "no-store" }),
      ]);

      const profileData =
        (await profileResponse.json()) as ProfileResponse;

      const verificationData =
        (await verificationResponse.json()) as VerificationResponse;

      if (!profileResponse.ok) {
        throw new Error(
          profileData.error ?? "Unable to load profile."
        );
      }

      if (!verificationResponse.ok) {
        throw new Error(
          verificationData.error ??
            "Unable to load verification status."
        );
      }

      const current = profileData.profile;

      setProfile(current);
      setVerification(verificationData.item ?? null);

      if (!current) return;

      if (type === "CREATOR") {
        setForm({
          displayName: current.displayName ?? "",
          contactPhone: current.user?.contactPhone ?? "",
          bio: current.bio ?? "",
          city: current.city ?? "",
          state: current.state ?? "",
          categories: (current.categories ?? []).join(", "),
          specialties: (current.specialties ?? []).join(", "),
          languages: (current.languages ?? []).join(", "),
        });
      } else {
        setForm({
          name: current.name ?? "",
          website: current.website ?? "",
          industry: current.industry ?? "",
          description: current.description ?? "",
          city: current.city ?? "",
          state: current.state ?? "",
          address: current.address ?? "",
          contactName: current.contactName ?? "",
          contactEmail: current.contactEmail ?? "",
          phone: current.phone ?? "",
          gstin: current.gstin ?? "",
        });
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load dashboard data."
      );
    }
  }, [type]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateField = (key: string, value: string) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const input = (key: string, label: string) => (
    <label
      key={key}
      className="block text-sm text-slate-600"
    >
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900"
        value={form[key] ?? ""}
        onChange={(event) =>
          updateField(key, event.target.value)
        }
      />
    </label>
  );

  // Save profile.
  async function save() {
    setBusy(true);
    setMessage("");

    const split = (value: string) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

    const body =
      type === "CREATOR"
        ? {
            ...form,
            categories: split(form.categories ?? ""),
            specialties: split(form.specialties ?? ""),
            languages: split(form.languages ?? ""),
          }
        : form;

    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = (await response.json()) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Save failed.");
      }

      setMessage("Profile saved.");
      await load();
      if (type === "CREATOR") window.dispatchEvent(new Event("creator-profile-updated"));
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Save failed."
      );
    } finally {
      setBusy(false);
    }
  }

  // Add portfolio item.
  async function addPortfolio() {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/portfolio", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          mediaUrl: url,
          mediaType: portfolioMediaType,
          ...(portfolioPublicId && portfolioResourceType ? { publicId: portfolioPublicId, resourceType: portfolioResourceType } : {}),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error ?? "Unable to add portfolio item."
        );
      }

      setTitle("");
      setUrl("");
      setPortfolioMediaType("IMAGE");
      setPortfolioPublicId("");
      setPortfolioResourceType("");
      setMessage("Portfolio item added.");

      await load();
      window.dispatchEvent(new Event("creator-profile-updated"));
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to add portfolio item."
      );
    } finally {
      setBusy(false);
    }
  }

  async function removePortfolio(id: string) {
    setBusy(true);
    try { const response = await fetch(`/api/portfolio?id=${encodeURIComponent(id)}`, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Unable to delete portfolio item."); setMessage("Portfolio item removed."); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to delete portfolio item."); } finally { setBusy(false); }
  }

  // Add social account.
  async function addSocial() {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/social-accounts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          platform,
          handle,
          ...(socialProfileUrl.trim() ? { profileUrl: socialProfileUrl.trim() } : {}),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error ?? "Unable to save social account."
        );
      }

      setHandle("");
      setSocialProfileUrl("");
      setUrl("");
      setMessage("Social account saved.");

      await load();
      window.dispatchEvent(new Event("creator-profile-updated"));
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to save social account."
      );
    } finally {
      setBusy(false);
    }
  }

  // Submit or resubmit verification.
  async function requestVerification() {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      const data = (await response.json()) as {
        error?: string;
        item?: VerificationItem;
      };

      if (!response.ok) {
        throw new Error(
          data.error ??
            "Unable to submit verification request."
        );
      }

      if (data.item) {
        setVerification(data.item);
      } else {
        await load();
      }

      setMessage("Verification request submitted.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to submit verification request."
      );

      // Refresh in case the server already has a pending request.
      await load();
    } finally {
      setBusy(false);
    }
  }

  const panel =
    "rounded-2xl border border-slate-200 bg-white p-5";

  if (!profile) {
    return (
      <p className="mt-8 text-sm text-slate-600">
        {message || "Loading profile…"}
      </p>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      {type === "CREATOR" && <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2">
        {([{id:"profile",label:"Profile details"},{id:"portfolio",label:"Portfolio"},{id:"social",label:"Social accounts"},{id:"verification",label:"Verification"}] as const).map(tab => <button key={tab.id} type="button" onClick={() => setCreatorSection(tab.id)} className={"rounded-xl px-4 py-2.5 text-sm font-semibold transition " + (creatorSection === tab.id ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100")}>{tab.label}</button>)}
      </div>}
      {type === "CREATOR" && creatorSection === "profile" && <section className={panel}>
        <h2 className="mb-2 text-lg font-semibold">Instagram profile photo</h2>
        <p className="mb-4 text-sm text-slate-600">Your Buildin profile photo is synced directly from the Instagram account you connect. There is no separate profile-photo upload.</p>
        <div className="flex flex-wrap items-center gap-4">
          {profile.user?.image ? <img src={profile.user.image} alt="Instagram profile" className="h-20 w-20 rounded-full border border-slate-200 object-cover" referrerPolicy="no-referrer" /> : <div className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 text-2xl text-slate-500">{(profile.displayName ?? "C").slice(0,1).toUpperCase()}</div>}
          <div className="min-w-0">
            {profile.socialAccounts?.some(account => account.platform === "INSTAGRAM" && account.source === "INSTAGRAM_OAUTH") ? <p className="text-sm font-semibold text-emerald-700">Synced from your connected Instagram account</p> : <><p className="text-sm font-semibold text-slate-800">Instagram not connected</p><Link href="/dashboard/creator/analytics" className="mt-1 inline-flex text-sm font-semibold text-blue-700 hover:text-blue-800">Connect Instagram to add your profile photo →</Link></>}
          </div>
        </div>
      </section>}
      {type === "BRAND" && <section className={panel}>
        <h2 className="mb-2 text-lg font-semibold">Brand logo</h2>
        <p className="mb-4 text-sm text-slate-600">Upload a clear logo so customers can recognise your brand.</p>
        <div className="flex flex-wrap items-center gap-4">
          {profile.logoUrl ? <img src={profile.logoUrl} alt="Brand logo" className="h-20 w-20 rounded-full border border-slate-200 object-cover" /> : <div className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 text-2xl text-slate-500">{(profile.name ?? "B").slice(0,1).toUpperCase()}</div>}
          <MediaUploader context="brand-logo" accept="image/jpeg,image/png,image/webp" maxSizeMb={8} onUpload={async (asset) => {
            const response = await fetch("/api/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, logoUrl: asset.secure_url, logoPublicId: asset.public_id }) });
            const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Could not save brand logo.");
            await load();
          }} />
        </div>
      </section>}
      {/* Profile details */}
      {(type === "BRAND" || creatorSection === "profile") && <section className={panel}>
        <h2 className="mb-5 text-lg font-semibold">
          Profile details
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          {type === "CREATOR" ? (
            <>
              {input("displayName", "Display name")}
              {input("contactPhone", "Private contact number (admin only)") }
              {input("city", "City")}
              {input("state", "State")}
              {input("bio", "Bio")}
              <div className="block text-sm text-slate-600 md:col-span-2"><span className="font-medium">Creator categories</span><p className="mt-1 text-xs text-slate-500">Select every category that describes your content. These are used to match you with campaigns.</p><details className="group relative mt-2"><summary className="flex cursor-pointer list-none items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900"><span>{(form.categories ?? "").split(",").map(value => value.trim()).filter(Boolean).length ? (form.categories ?? "").split(",").map(value => value.trim()).filter(Boolean).join(", ") : "Choose categories"}</span><span className="text-xs text-slate-500">Select multiple ▾</span></summary><div className="mt-2 grid max-h-64 gap-2 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2">{Array.from(new Set([...creatorCategoryOptions, ...(form.categories ?? "").split(",").map(value => value.trim()).filter(Boolean)])).map(category => { const selected = (form.categories ?? "").split(",").map(value => value.trim()).filter(Boolean); return <label key={category} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50"><input type="checkbox" checked={selected.includes(category)} onChange={event => updateField("categories", (event.target.checked ? [...selected, category] : selected.filter(value => value !== category)).join(", "))} className="size-4 rounded border-slate-300" /><span>{category}</span></label>; })}</div></details></div>
              {input("specialties", "Specialties (comma separated)")}
              {input("languages", "Languages (comma separated)")}
            </>
          ) : (
            <>
              {input("name", "Brand name")}
              {input("website", "Website")}
              {input("industry", "Industry")}
              {input("description", "Description")}
              {input("city", "City")}
              {input("state", "State")}
              {input("address", "Address")}
              {input("contactName", "Contact name")}
              {input("contactEmail", "Contact email")}
              {input("phone", "Phone")}
              {input("gstin", "GSTIN")}
            </>
          )}
        </div>

        <button
          disabled={busy}
          onClick={save}
          className="mt-5 rounded-full bg-blue-600 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          Save profile
        </button>
      </section>}

      {/* Creator portfolio and social accounts */}
      {type === "CREATOR" && (
        <>
          {creatorSection === "portfolio" && <section className={panel}>
            <h2 className="font-semibold">Portfolio</h2>

            <p className="mt-1 text-xs text-slate-600">Upload images or videos directly to your portfolio, or paste a hosted media URL.</p>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <input
                className="rounded-xl bg-slate-50 p-3"
                placeholder="Project title"
                value={title}
                onChange={(event) =>
                  setTitle(event.target.value)
                }
              />

              <input className="rounded-xl bg-slate-50 p-3" placeholder="Public media URL (optional if uploaded)" value={url} onChange={(event) => { setUrl(event.target.value); setPortfolioPublicId(""); setPortfolioResourceType(""); }} />
              <div className="md:col-span-2"><MediaUploader context="portfolio" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" maxSizeMb={100} onUpload={(asset) => { setUrl(asset.secure_url); setPortfolioMediaType(asset.resource_type === "video" ? "VIDEO" : "IMAGE"); setPortfolioPublicId(asset.public_id); setPortfolioResourceType(asset.resource_type as "image" | "video" | "raw"); }} /></div>
            </div>

            <button
              disabled={busy || !title.trim() || !url.trim()}
              onClick={addPortfolio}
              className="mt-3 rounded-full border border-slate-200 px-5 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Add item
            </button>

            <ul className="mt-4 space-y-2">
              {(profile.portfolioItems ?? []).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                  <span className="min-w-0 truncate">{item.title}</span>
                  <div className="flex shrink-0 gap-3">
                    <a href={item.mediaUrl} target="_blank" rel="noreferrer" className="text-blue-700 underline">Open</a>
                    <button type="button" disabled={busy} onClick={() => void removePortfolio(item.id)} className="text-red-600">Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>}

          {creatorSection === "social" && <section className={panel}>
            <h2 className="font-semibold">Social accounts</h2><p className="mt-1 text-xs text-slate-600">Add public profile links manually, or connect an Instagram professional account to fetch verified profile and performance data.</p>
            <Link href="/dashboard/creator/analytics" className="mt-3 inline-flex rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-4 py-2.5 text-sm font-semibold text-white">Connect Instagram and view analytics</Link>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <select
                className="rounded-xl border border-slate-200 bg-white p-3 text-slate-900"
                value={platform}
                onChange={(event) => {
                  setPlatform(event.target.value);
                  setSocialProfileUrl("");
                }}
              >
                {[
                  "INSTAGRAM",
                  "YOUTUBE",
                ].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>

              <input
                className="rounded-xl bg-slate-50 p-3"
                placeholder="@username"
                value={handle}
                onChange={(event) =>
                  setHandle(event.target.value)
                }
              />
              {platform !== "INSTAGRAM" && <input
                type="url"
                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                placeholder="https://youtube.com/@yourchannel"
                value={socialProfileUrl}
                onChange={(event) => setSocialProfileUrl(event.target.value)}
              />}

            </div>

            <button
              onClick={addSocial}
              disabled={busy}
              className="mt-3 rounded-full border border-slate-200 px-5 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Save account
            </button>

            <ul className="mt-4 space-y-2">
              {(profile.socialAccounts ?? []).map((account) => (
                <li key={account.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="min-w-0"><p className="font-medium">{account.platform} · {account.handle}</p><p className="text-xs text-slate-500">{account.source === "INSTAGRAM_OAUTH" ? "Connected via Instagram" : account.source === "PUBLIC_DATA_PROVIDER" ? "Public data provider" : "Manually added"}{account.followers != null ? ` · ${account.followers.toLocaleString("en-IN")} followers` : ""}</p></div>
                  </div>
                  {account.profileUrl && <a href={account.profileUrl} target="_blank" rel="noreferrer" className="shrink-0 text-blue-700 underline">Open</a>}
                </li>
              ))}
            </ul>
          </section>}
        </>
      )}

      {/* Verification */}
      {(type === "BRAND" || creatorSection === "verification") && <section className={panel}>
        <h2 className="font-semibold">Verification</h2>

        {verification?.status === "APPROVED" ? (
          <div className="mt-3">
            <p className="font-medium text-emerald-700">
              ✓ Your {type === "BRAND" ? "brand" : "creator"} is verified
            </p>

            <p className="mt-1 text-sm text-slate-600">
              Your verification request has been approved.
            </p>

            {verification.reviewedAt && (
              <p className="mt-2 text-xs text-slate-500">
                Approved on{" "}
                {new Date(
                  verification.reviewedAt
                ).toLocaleDateString()}
              </p>
            )}
          </div>
        ) : verification?.status === "PENDING" ? (
          <div className="mt-3">
            <p className="font-medium text-amber-700">
              Verification pending
            </p>

            <p className="mt-1 text-sm text-slate-600">
              Your profile is currently under manual review.
            </p>
          </div>
        ) : (
          <div className="mt-3">
            {verification?.status === "REJECTED" && (
              <div className="mb-3">
                <p className="font-medium text-red-700">
                  Verification rejected
                </p>

                {verification.reviewNote && (
                  <p className="mt-1 text-sm text-slate-600">
                    Reason: {verification.reviewNote}
                  </p>
                )}
              </div>
            )}

            <p className="text-sm text-slate-600">
              Submit your profile for manual review. Do not upload
              passwords or payment details.
            </p>

            <button
              disabled={busy}
              onClick={requestVerification}
              className="mt-3 rounded-full border border-lime-300/40 px-5 py-2 text-sm text-blue-700 disabled:opacity-50"
            >
              {verification?.status === "REJECTED"
                ? "Resubmit verification"
                : "Request verification"}
            </button>
          </div>
        )}
      </section>}

<>
        {type === "CREATOR" && creatorSection === "profile" && <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><h2 className="text-sm font-semibold text-slate-900">Account</h2><p className="mt-1 text-sm text-slate-500">Sign out of your Buildin creator account.</p></div>
            <SignOutButton />
          </div>
        </section>}
      </>

      {message && (
        <p role="status" className="text-sm text-slate-700">
          {message}
        </p>
      )}
    </div>
  );
}
