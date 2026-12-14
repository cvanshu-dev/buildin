import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { BrandInstagramInsights } from "@/components/brand-instagram-insights";

type Props = { params: Promise<{ id: string }> };

const number = (value: number) => new Intl.NumberFormat("en-IN", { notation: value >= 100000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value);

export default async function PublicCreatorProfilePage({ params }: Props) {
  const { id } = await params;
  const [profile, currentUser] = await Promise.all([
    prisma.creatorProfile.findFirst({
      where: { id, isPublic: true },
      select: {
        id: true, userId: true, displayName: true, bio: true, city: true, state: true,
        categories: true, specialties: true, languages: true,
        user: { select: { image: true, name: true, createdAt: true } },
        socialAccounts: { select: { id: true, platform: true, handle: true, profileUrl: true, followers: true, source: true } },
        portfolioItems: { orderBy: { sortOrder: "asc" }, select: { id: true, title: true, description: true, mediaUrl: true, mediaType: true, createdAt: true } },
      },
    }),
    getCurrentUser(),
  ]);
  if (!profile) notFound();
  const isBrand = currentUser?.role === "BRAND";
  const [reviews, ratingSummary, collaborationCount] = await Promise.all([
    prisma.review.findMany({ where: { targetUserId: profile.userId, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 12, select: { id: true, rating: true, title: true, comment: true, createdAt: true, reviewer: { select: { name: true } }, collaboration: { select: { campaign: { select: { title: true } } } } } }),
    prisma.review.aggregate({ where: { targetUserId: profile.userId, status: "PUBLISHED" }, _avg: { rating: true }, _count: { _all: true } }),
    prisma.collaboration.count({ where: { creatorProfileId: profile.id, status: { in: ["ACTIVE", "COMPLETED"] } } }),
  ]);
  const instagram = profile.socialAccounts.find((account) => account.platform === "INSTAGRAM");
  const youtube = profile.socialAccounts.find((account) => account.platform === "YOUTUBE");
  const rating = ratingSummary._avg.rating;
  return (
    <main className="min-h-screen bg-[#f5f7fc] px-3 py-5 text-slate-950 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-5">
        <a href="/dashboard/brand" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700">← Back to workspace</a>
        <section className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_8px_32px_rgba(15,23,42,.05)]">
          <div className="h-24 bg-gradient-to-r from-[#eaf0ff] via-[#f4f0ff] to-[#fff1f5] sm:h-32" />
          <div className="px-5 pb-6 sm:px-8">
            <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <div className="size-24 shrink-0 overflow-hidden rounded-[24px] border-4 border-white bg-[#edf2ff] shadow-sm sm:size-28">{profile.user.image ? <img src={profile.user.image} alt="" className="size-full object-cover"/> : <div className="grid size-full place-items-center text-3xl font-bold text-blue-700">{(profile.displayName || "C").slice(0,1).toUpperCase()}</div>}</div>
                <div className="min-w-0 pb-1"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Creator profile</p><h1 className="mt-1 truncate text-2xl font-bold tracking-tight sm:text-3xl">{profile.displayName || "Creator"}</h1><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">{profile.city || profile.state ? <>⌖ {[profile.city,profile.state].filter(Boolean).join(", ")}</> : "Location not specified"}</p></div>
              </div>
              <div className="flex flex-wrap gap-2 pb-1">
                {instagram && <a href={instagram.profileUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:border-blue-200">Instagram ↗</a>}
                {youtube && <a href={youtube.profileUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:border-blue-200">YouTube ↗</a>}
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Summary label="Instagram followers" value={instagram?.followers == null ? "—" : number(instagram.followers)} />
              <Summary label="YouTube subscribers" value={youtube?.followers == null ? "—" : number(youtube.followers)} />
              <Summary label="Brand rating" value={rating == null ? "—" : rating.toFixed(1) + " / 5"} />
              <Summary label="Collaborations" value={String(collaborationCount)} />
            </div>
          </div>
        </section>
        {isBrand && <BrandInstagramInsights creatorId={profile.id} />}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,.8fr)]">
          <div className="space-y-5">
            <section className="rounded-[24px] border border-slate-200/80 bg-white p-5 sm:p-6">
              <SectionTitle eyebrow="Creator overview" title="About" />
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">{profile.bio?.trim() || "This creator hasn't added a bio yet."}</p>
              <TagGroup title="Niches & categories" items={profile.categories}/>
              <TagGroup title="Specialties" items={profile.specialties}/>
              <TagGroup title="Languages" items={profile.languages}/>
            </section>
            <section className="rounded-[24px] border border-slate-200/80 bg-white p-5 sm:p-6">
              <SectionTitle eyebrow="Work samples" title={"Portfolio · " + profile.portfolioItems.length} />
              {profile.portfolioItems.length ? <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{profile.portfolioItems.map(item=><a key={item.id} href={item.mediaUrl} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-2xl border border-slate-100 bg-slate-50"><div className="aspect-[4/5] overflow-hidden bg-slate-100">{item.mediaType==="IMAGE" ? <img src={item.mediaUrl} alt={item.title} className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"/> : <video src={item.mediaUrl} className="size-full object-cover" muted playsInline/>}</div><div className="p-3"><p className="truncate text-sm font-semibold">{item.title}</p>{item.description && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.description}</p>}</div></a>)}</div> : <Empty text="No portfolio samples have been added yet."/>}
            </section>
          </div>
          <aside className="space-y-5">
            <section className="rounded-[24px] border border-slate-200/80 bg-white p-5">
              <SectionTitle eyebrow="Social presence" title="Connected platforms"/>
              <div className="mt-4 space-y-3">{profile.socialAccounts.length ? profile.socialAccounts.map(account=><div key={account.id} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3"><div className="min-w-0"><p className="text-sm font-semibold">{account.platform === "INSTAGRAM" ? "Instagram" : account.platform}</p><p className="truncate text-xs text-slate-500">@{account.handle.replace(/^@/,"")}</p></div><div className="text-right"><p className="text-sm font-bold">{account.followers == null ? "—" : number(account.followers)}</p><p className="text-[10px] text-slate-500">{account.platform === "YOUTUBE" ? "Subscribers" : "Followers"}</p></div></div>) : <Empty text="No social accounts linked."/>}</div>
            </section>
            <section className="rounded-[24px] border border-slate-200/80 bg-white p-5">
              <SectionTitle eyebrow="Brand feedback" title="Reviews" />
              <div className="mt-3 flex items-end gap-2"><span className="text-3xl font-bold">{rating == null ? "—" : rating.toFixed(1)}</span><span className="pb-1 text-xs text-slate-500">/ 5 · {ratingSummary._count._all} reviews</span></div>
              <div className="mt-4 space-y-3">{reviews.length ? reviews.map(review=><article key={review.id} className="border-t border-slate-100 pt-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{review.reviewer.name || "Brand"}</p><p className="text-xs text-amber-500">{"★".repeat(review.rating)}<span className="text-slate-200">{"★".repeat(5-review.rating)}</span></p></div>{review.title && <p className="mt-1 text-sm font-semibold">{review.title}</p>}<p className="mt-1 text-xs leading-5 text-slate-600">{review.comment}</p><p className="mt-2 text-[10px] text-slate-400">{review.collaboration.campaign.title} · {new Date(review.createdAt).toLocaleDateString("en-IN")}</p></article>) : <Empty text="No completed-collaboration reviews yet."/>}</div>
            </section>
          </aside>
        </div>
        <p className="px-1 text-[11px] leading-5 text-slate-400">Follower counts reflect the latest value synced to Buildin. Missing data is shown as unavailable, never as zero.</p>
      </div>
    </main>
  );
}

function Summary({label,value}:{label:string;value:string}) { return <div className="rounded-2xl bg-slate-50 px-3 py-3"><p className="text-[10px] font-semibold text-slate-500">{label}</p><p className="mt-1 text-xl font-bold tracking-tight">{value}</p></div>; }
function SectionTitle({eyebrow,title}:{eyebrow:string;title:string}) { return <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-blue-700">{eyebrow}</p><h2 className="mt-1 text-lg font-bold tracking-tight">{title}</h2></div>; }
function TagGroup({title,items}:{title:string;items:string[]}) { return items.length ? <div className="mt-5"><p className="text-xs font-semibold text-slate-500">{title}</p><div className="mt-2 flex flex-wrap gap-2">{items.map(item=><span key={item} className="rounded-full bg-[#eef1ff] px-3 py-1.5 text-xs font-semibold text-slate-700">{item}</span>)}</div></div> : null; }
function Empty({text}:{text:string}) { return <p className="rounded-xl border border-dashed border-slate-200 px-3 py-5 text-center text-xs text-slate-500">{text}</p>; }
