"use client";

import { useCallback, useEffect, useState } from "react";

type Staff = { id: string; name: string; email: string; role: string; status: string; createdAt: string };
type Payload = { staff: Staff[]; eligibleUsers: Staff[] };
const pretty = (value: string) => value.toLowerCase().replaceAll("_", " ").split(" ").map(word => word ? word[0].toUpperCase() + word.slice(1) : "").join(" ");

export function AdminStaffManager() {
  const [data, setData] = useState<Payload>({ staff: [], eligibleUsers: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/staff", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load staff.");
      setData({ staff: result.staff ?? [], eligibleUsers: result.eligibleUsers ?? [] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load staff.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function changeRole(user: Staff, role: string) {
    const action = role === "PENDING" ? "remove staff access from" : "assign " + pretty(role) + " to";
    if (!window.confirm(`Are you sure you want to ${action} ${user.name}?`)) return;
    setBusy(user.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, role }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Staff role update failed.");
      setMessage("Staff role updated.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Staff role update failed.");
    } finally {
      setBusy("");
    }
  }

  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">Admin settings</p><h1 className="mt-1 text-2xl font-bold text-slate-950">Staff & team</h1><p className="mt-1 text-sm text-slate-500">Manage operational staff access. Brand and creator accounts are not eligible for staff promotion.</p></div>
      <button onClick={() => void load()} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">Refresh</button>
    </div>
    {message && <p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">{message}</p>}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-5"><h2 className="font-semibold text-slate-950">Current operational staff</h2><p className="mt-1 text-xs text-slate-500">Campaign managers and finance managers</p></div>
      <div className="divide-y divide-slate-100">{data.staff.map(user => <div key={user.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div><p className="font-semibold text-slate-900">{user.name}</p><p className="text-xs text-slate-500">{user.email} · {pretty(user.status)}</p></div>
        <div className="flex items-center gap-2"><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold">{pretty(user.role)}</span><button disabled={busy === user.id} onClick={() => void changeRole(user, "PENDING")} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-40">Remove staff role</button></div>
      </div>)}{!data.staff.length && <p className="p-8 text-center text-sm text-slate-500">No operational staff accounts.</p>}</div>
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-5"><h2 className="font-semibold text-slate-950">Eligible accounts for staff access</h2><p className="mt-1 text-xs text-slate-500">Only active pending accounts without a creator profile or brand membership are listed by the server.</p></div>
      <div className="divide-y divide-slate-100">{data.eligibleUsers.map(user => <div key={user.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div><p className="font-semibold text-slate-900">{user.name}</p><p className="text-xs text-slate-500">{user.email}</p></div>
        <div className="flex flex-wrap gap-2"><button disabled={busy === user.id} onClick={() => void changeRole(user, "CAMPAIGN_MANAGER")} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Make campaign manager</button><button disabled={busy === user.id} onClick={() => void changeRole(user, "FINANCE_MANAGER")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-40">Make finance manager</button></div>
      </div>)}{!data.eligibleUsers.length && <p className="p-8 text-center text-sm text-slate-500">No eligible pending accounts available.</p>}</div>
    </section>
    {loading && <p className="text-sm text-slate-500">Loading staff…</p>}
  </main>;
}
