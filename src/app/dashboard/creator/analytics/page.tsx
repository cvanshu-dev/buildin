"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Instagram, RefreshCw, Unplug } from "lucide-react";

type Insight = {
  name: string;
  values?: { value: number; end_time?: string }[];
};
type MediaInsight = {
  id: string;
  caption: string;
  mediaType: string;
  permalink: string | null;
  timestamp: string | null;
  likeCount: number | null;
  commentsCount: number | null;
  views: number | null;
  reach: number | null;
  shares: number | null;
  saves: number | null;
  interactions: number | null;
  insightsUnavailable: boolean;
};
type Analytics = {
  connected: boolean;
  expired?: boolean;
  handle?: string;
  followers?: number | null;
  accountId?: string;
  period?: { since: string; until: string };
  insights?: Insight[];
  insightsUnavailable?: boolean;
  insightsMessage?: string;
  media?: MediaInsight[];
  mediaUnavailable?: boolean;
  mediaMessage?: string;
  error?: string;
};

const numberFormat = new Intl.NumberFormat("en-IN");
const insightLabels: Record<string, string> = {
  reach: "Daily reach (30-day sum)",
  views: "Views (30 days)",
  accounts_engaged: "Daily engaged accounts (30-day sum)",
  total_interactions: "Interactions (30 days)",
};

function sumInsight(insights: Insight[], name: string) {
  const metric = insights.find((item) => item.name === name);
  if (!metric?.values?.length) return null;
  return metric.values.reduce((total, item) => total + item.value, 0);
}

function metricValue(value: number | null) {
  return value == null ? "—" : numberFormat.format(value);
}

export default function CreatorAnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/instagram/analytics", { cache: "no-store" });
      const result = (await response.json()) as Analytics;
      if (!response.ok) throw new Error(result.error || "Unable to load Instagram analytics.");
      setData(result);
    } catch (reason) {
      setData(null);
      setError(reason instanceof Error ? reason.message : "Unable to load Instagram analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get("instagram_connected")) setNotice("Instagram connected successfully.");
    const errorCode = query.get("instagram_error");
    if (errorCode) {
      const messages: Record<string, string> = {
        config: "Instagram connection is not configured. Add the Meta app credentials and token encryption key to the server environment.",
        state: "Instagram could not verify this connection request. Please try connecting again.",
        cancelled: "Instagram connection was cancelled.",
        connect: "Instagram could not be connected. Check your Meta app settings, granted permissions, and callback URL, then try again.",
      };
      setNotice(messages[errorCode] || "Instagram connection failed. Please try again.");
    }
    void load();
  }, [load]);

  async function disconnect() {
    if (!data?.accountId || !window.confirm("Disconnect Instagram and remove its saved access token?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/social-accounts?id=${encodeURIComponent(data.accountId)}`, {
        method: "DELETE",
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to disconnect Instagram.");
      setData({ connected: false });
      setNotice("Instagram disconnected.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to disconnect Instagram.");
    } finally {
      setBusy(false);
    }
  }

  const metrics = data?.insights ?? [];
  const statCards = [
    { name: "reach", label: insightLabels.reach },
    { name: "views", label: insightLabels.views },
    { name: "total_interactions", label: insightLabels.total_interactions },
    { name: "accounts_engaged", label: insightLabels.accounts_engaged },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Instagram account performance</p>
          <h2 className="mt-1 text-xl font-semibold">Creator analytics</h2>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {notice && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading Instagram analytics…</div>
      ) : !data?.connected ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="mb-4 grid size-12 place-items-center rounded-xl bg-pink-50 text-pink-600"><Instagram /></div>
          <h3 className="text-lg font-semibold">Connect your Instagram professional account</h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Connect an Instagram Business or Creator account to load account and post insights directly from Meta. Personal accounts and accounts without eligible Insights access are not supported.</p>
          <a href="/api/instagram/connect" className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Connect Instagram</a>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <p className="text-sm text-slate-500">Connected Instagram account</p>
              <p className="mt-1 font-semibold">@{data.handle}</p>
              {data.followers != null && <p className="mt-1 text-sm text-slate-600">{numberFormat.format(data.followers)} followers · synced from Instagram</p>}
            </div>
            <button onClick={() => void disconnect()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              <Unplug size={15} /> Disconnect
            </button>
          </div>

          {data.expired ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <p className="text-sm text-amber-900">The Instagram access token has expired. Reconnect your account to refresh analytics.</p>
              <a href="/api/instagram/connect" className="mt-3 inline-flex rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Reconnect Instagram</a>
            </div>
          ) : (
            <>
              {data.insightsUnavailable && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{data.insightsMessage || "Account insights are unavailable for this account or time period."}</p>}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statCards.map((card) => {
                  const value = sumInsight(metrics, card.name);
                  return <article key={card.name} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">{card.label}</p>
                    <p className="mt-2 text-2xl font-bold tabular-nums">{value == null ? "—" : numberFormat.format(value)}</p>
                  </article>;
                })}
              </div>
              <p className="text-xs text-slate-500">Account metrics cover the last 30 days. Daily reach and engaged-account figures are summed by day and are not unique-person totals for the full period.</p>

              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">Recent Instagram content</h3>
                    <p className="mt-1 text-sm text-slate-500">Per-post views, reach, likes, comments, shares and saves where Meta provides them.</p>
                  </div>
                  {data.media?.length ? <span className="text-xs text-slate-500">Latest {data.media.length} posts</span> : null}
                </div>
                {data.mediaUnavailable ? (
                  <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{data.mediaMessage || "Instagram could not return your recent posts."}</p>
                ) : data.media?.length ? (
                  <div className="mt-4 space-y-3">
                    {data.media.map((post) => (
                      <article key={post.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{post.mediaType.replaceAll("_", " ")}</p>
                            <p className="mt-1 line-clamp-2 text-sm text-slate-700">{post.caption || "Instagram post"}</p>
                            {post.timestamp && <p className="mt-1 text-xs text-slate-500">{new Date(post.timestamp).toLocaleDateString("en-IN")}</p>}
                          </div>
                          {post.permalink && <a className="shrink-0 text-sm font-medium text-blue-700 hover:underline" href={post.permalink} target="_blank" rel="noreferrer">View post ↗</a>}
                        </div>
                        {post.insightsUnavailable && <p className="mt-3 text-xs text-amber-800">Some metrics are unavailable for this post or account.</p>}
                        <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
                          {([
                            ["Views", post.views],
                            ["Reach", post.reach],
                            ["Likes", post.likeCount],
                            ["Comments", post.commentsCount],
                            ["Shares", post.shares],
                            ["Saves", post.saves],
                          ] satisfies [string, number | null][]).map(([label, value]) => (
                            <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
                              <p className="text-xs text-slate-500">{label}</p>
                              <p className="mt-1 font-semibold tabular-nums">{metricValue(value)}</p>
                            </div>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">No recent posts were returned by Instagram.</p>
                )}
              </section>
            </>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-500"><BarChart3 size={14} /> Metrics come from Meta’s Instagram API; availability depends on professional-account eligibility, permissions and the post type.</div>
      <Link href="/dashboard/creator" className="text-sm font-medium text-blue-700 hover:underline">Back to creator dashboard</Link>
    </section>
  );
}
