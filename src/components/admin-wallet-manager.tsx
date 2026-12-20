"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Operation = "CREDIT_BRAND" | "CREDIT_CREATOR";
type WalletOwner = {
  id: string;
  name?: string;
  displayName?: string | null;
  user?: { name: string; email: string } | null;
  wallet: { id?: string; balance: number; currency: string };
};
type WalletTransaction = {
  id: string;
  walletId: string;
  amount: number;
  direction: string;
  type: string;
  status: string;
  note?: string | null;
  reference?: string | null;
  collaborationId?: string | null;
  createdAt: string;
  wallet: {
    id: string;
    brand?: { id: string; name: string } | null;
    creatorProfile?: { id: string; displayName?: string | null; user?: { name: string; email: string } } | null;
  };
  actor?: { id: string; name: string; email: string } | null;
};
type WalletPayload = {
  brands: WalletOwner[];
  creators: WalletOwner[];
  transactions: WalletTransaction[];
  totals: Record<string, { amount: number; count: number }>;
};

const money = (n: number, currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
const dateTime = (value: string) => new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const label = (value: string) => value.toLowerCase().replaceAll("_", " ").split(" ").map(word => word ? word[0].toUpperCase() + word.slice(1) : "").join(" ");

export function AdminWalletManager() {
  const [data, setData] = useState<WalletPayload>({ brands: [], creators: [], transactions: [], totals: {} });
  const [operation, setOperation] = useState<Operation>("CREDIT_BRAND");
  const [ownerId, setOwnerId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");
  const [query, setQuery] = useState("");
  const [transactionFilter, setTransactionFilter] = useState("ALL");
  const [view, setView] = useState<"overview" | "brands" | "creators" | "transactions">("overview");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/wallets", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load wallets.");
      setData({
        brands: result.brands ?? [],
        creators: result.creators ?? [],
        transactions: result.transactions ?? [],
        totals: result.totals ?? {},
      });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load wallets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const isBrand = operation === "CREDIT_BRAND";
  const owners = isBrand ? data.brands : data.creators;
  const selectedOwner = owners.find(owner => owner.id === ownerId);
  const brandBalance = data.brands.reduce((sum, item) => sum + item.wallet.balance, 0);
  const creatorBalance = data.creators.reduce((sum, item) => sum + item.wallet.balance, 0);
  const totalCredits = data.totals.CREDIT?.amount ?? 0;
  const totalDebits = data.totals.DEBIT?.amount ?? 0;

  const filteredOwners = useMemo(() => {
    const source = view === "brands" ? data.brands : data.creators;
    const q = query.trim().toLowerCase();
    return source.filter(owner => !q || [owner.name, owner.displayName, owner.user?.name, owner.user?.email, owner.id].some(value => value?.toLowerCase().includes(q)));
  }, [data.brands, data.creators, query, view]);

  const filteredTransactions = useMemo(() => data.transactions.filter(item => {
    const ownerName = item.wallet.brand?.name ?? item.wallet.creatorProfile?.displayName ?? item.wallet.creatorProfile?.user?.name ?? "";
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || [ownerName, item.id, item.reference, item.note, item.type, item.actor?.name, item.collaborationId].some(value => value?.toLowerCase().includes(q));
    const matchesType = transactionFilter === "ALL" || item.direction === transactionFilter;
    return matchesQuery && matchesType;
  }), [data.transactions, query, transactionFilter]);

  async function submitCredit() {
    const parsedAmount = Number(amount);
    if (!ownerId || !Number.isSafeInteger(parsedAmount) || parsedAmount <= 0 || note.trim().length < 3) return;
    if (!window.confirm(`Confirm adding ${money(parsedAmount)} to this ${isBrand ? "brand" : "creator"} wallet? This creates an auditable internal wallet credit.`)) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: operation,
          ownerId,
          amount: parsedAmount,
          note: note.trim(),
          ...(reference.trim() ? { reference: reference.trim() } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Wallet credit failed.");
      setMessage(`${isBrand ? "Brand" : "Creator"} wallet credited. New balance: ${money(result.balance)}.`);
      setAmount("");
      setNote("");
      setReference("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Wallet credit failed.");
    } finally {
      setBusy(false);
    }
  }

  function downloadTransactions() {
    const rows = [
      ["Transaction ID", "Account", "Direction", "Type", "Amount", "Status", "Reference", "Note", "Actor", "Created At"],
      ...filteredTransactions.map(item => [
        item.id,
        item.wallet.brand?.name ?? item.wallet.creatorProfile?.displayName ?? item.wallet.creatorProfile?.user?.name ?? "Unknown",
        item.direction,
        item.type,
        String(item.amount),
        item.status,
        item.reference ?? "",
        item.note ?? "",
        item.actor?.name ?? "",
        item.createdAt,
      ]),
    ];
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "buildin-wallet-transactions.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">Internal balance management</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-950">Wallets</h2>
          <p className="mt-1 text-sm text-slate-500">Manage internal brand and creator balances with a complete transaction trail.</p>
        </div>
        <button type="button" onClick={() => void load()} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Refresh wallets</button>
      </div>

      {message && <p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">{message}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Total wallet balance", brandBalance + creatorBalance],
          ["Brand wallet balance", brandBalance],
          ["Creator wallet balance", creatorBalance],
          ["Net ledger credits", totalCredits - totalDebits],
        ].map(([title, value]) => (
          <section key={String(title)} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">{title}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-950">{money(Number(value))}</p>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {([
          ["overview", "Overview"],
          ["brands", "Brand wallets"],
          ["creators", "Creator wallets"],
          ["transactions", "Transactions"],
        ] as const).map(([key, title]) => (
          <button key={key} type="button" onClick={() => { setView(key); setQuery(""); }} className={`rounded-full px-4 py-2 text-sm font-semibold ${view === key ? "bg-blue-700 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{title}</button>
        ))}
      </div>

      {view === "overview" && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,.8fr)]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-slate-950">Wallet distribution</h3>
            <div className="mt-4 space-y-4">
              <div><div className="flex justify-between text-sm"><span>Brand wallets</span><strong>{money(brandBalance)}</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: `${brandBalance + creatorBalance ? brandBalance / (brandBalance + creatorBalance) * 100 : 0}%` }}/></div></div>
              <div><div className="flex justify-between text-sm"><span>Creator wallets</span><strong>{money(creatorBalance)}</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-violet-600" style={{ width: `${brandBalance + creatorBalance ? creatorBalance / (brandBalance + creatorBalance) * 100 : 0}%` }}/></div></div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Ledger credits</p><p className="mt-1 text-lg font-bold">{money(totalCredits)}</p><p className="text-xs text-slate-400">{data.totals.CREDIT?.count ?? 0} transactions</p></div>
              <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Ledger debits</p><p className="mt-1 text-lg font-bold">{money(totalDebits)}</p><p className="text-xs text-slate-400">{data.totals.DEBIT?.count ?? 0} transactions</p></div>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">Wallet balances represent internal Buildin balances. They are not proof of bank settlement or creator payout.</p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-slate-950">Manual wallet credit</h3>
            <p className="mt-1 text-sm text-slate-500">Credit an internal balance with a reason and optional external reference.</p>
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-600">Account type<select value={operation} onChange={event => { setOperation(event.target.value as Operation); setOwnerId(""); }} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="CREDIT_BRAND">Brand</option><option value="CREDIT_CREATOR">Creator</option></select></label>
              <label className="block text-xs font-semibold text-slate-600">Account<select value={ownerId} onChange={event => setOwnerId(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="">Select account</option>{owners.map(owner => <option key={owner.id} value={owner.id}>{isBrand ? owner.name : owner.displayName || owner.user?.name || "Creator"}{owner.user?.email ? ` · ${owner.user.email}` : ""} · Balance {money(owner.wallet.balance)}</option>)}</select></label>
              <label className="block text-xs font-semibold text-slate-600">Amount (INR)<input type="number" min="1" step="1" value={amount} onChange={event => setAmount(event.target.value)} placeholder="Enter amount" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"/></label>
              <label className="block text-xs font-semibold text-slate-600">Reference (optional)<input value={reference} onChange={event => setReference(event.target.value)} placeholder="Bank / payment reference" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"/></label>
              <label className="block text-xs font-semibold text-slate-600">Reason (required)<textarea value={note} onChange={event => setNote(event.target.value)} placeholder="Explain why this wallet is being credited…" rows={3} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"/></label>
              {selectedOwner && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Current balance: <strong>{money(selectedOwner.wallet.balance)}</strong> · After credit: <strong>{money(selectedOwner.wallet.balance + Number(amount || 0))}</strong></p>}
              <button type="button" disabled={busy || !ownerId || !Number.isSafeInteger(Number(amount)) || Number(amount) <= 0 || note.trim().length < 3} onClick={() => void submitCredit()} className="w-full rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">{busy ? "Saving…" : "Confirm wallet credit"}</button>
            </div>
          </section>
        </div>
      )}

      {(view === "brands" || view === "creators") && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h3 className="font-semibold text-slate-950">{view === "brands" ? "Brand wallets" : "Creator wallets"}</h3><p className="text-xs text-slate-500">{filteredOwners.length} matching accounts</p></div>
            <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name, email or account ID" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm sm:max-w-sm"/>
          </div>
          <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Wallet ID</th><th className="px-4 py-3">Balance</th><th className="px-4 py-3">Currency</th></tr></thead><tbody>{filteredOwners.map(owner => <tr key={owner.id} className="border-t border-slate-100"><td className="px-4 py-3"><strong>{view === "brands" ? owner.name : owner.displayName || owner.user?.name || "Creator"}</strong><p className="text-xs text-slate-500">{owner.user?.email ?? owner.id}</p></td><td className="px-4 py-3 font-mono text-xs text-slate-500">{owner.wallet.id ?? "Wallet not created"}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(owner.wallet.balance, owner.wallet.currency)}</td><td className="px-4 py-3">{owner.wallet.currency}</td></tr>)}</tbody></table>{!filteredOwners.length && <p className="p-8 text-center text-sm text-slate-500">No matching wallets.</p>}</div>
        </section>
      )}

      {view === "transactions" && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div><h3 className="font-semibold text-slate-950">Wallet transaction ledger</h3><p className="text-xs text-slate-500">Latest 100 transactions · append-only history</p></div>
            <div className="flex flex-col gap-2 sm:flex-row"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search account, reference or note" className="rounded-xl border border-slate-200 px-3 py-2 text-sm"/><select value={transactionFilter} onChange={event => setTransactionFilter(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option value="ALL">All directions</option><option value="CREDIT">Credits</option><option value="DEBIT">Debits</option></select><button type="button" onClick={downloadTransactions} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold">Export CSV</button></div>
          </div>
          <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Account</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Reference / note</th><th className="px-4 py-3">Recorded by</th><th className="px-4 py-3">Status</th></tr></thead><tbody>{filteredTransactions.map(item => <tr key={item.id} className="border-t border-slate-100"><td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{dateTime(item.createdAt)}</td><td className="px-4 py-3"><strong>{item.wallet.brand?.name ?? item.wallet.creatorProfile?.displayName ?? item.wallet.creatorProfile?.user?.name ?? "Unknown"}</strong><p className="text-xs text-slate-500">{item.wallet.brand ? "Brand" : "Creator"}</p></td><td className="px-4 py-3"><span className="font-medium">{label(item.type)}</span><p className="text-xs text-slate-500">{item.direction}</p></td><td className={`px-4 py-3 font-semibold tabular-nums ${item.direction === "CREDIT" ? "text-emerald-700" : "text-red-700"}`}>{item.direction === "CREDIT" ? "+" : "−"}{money(item.amount)}</td><td className="max-w-[260px] px-4 py-3"><p className="break-all text-xs">{item.reference || "No reference"}</p><p className="mt-1 truncate text-xs text-slate-500">{item.note || "—"}</p></td><td className="px-4 py-3 text-xs text-slate-600">{item.actor?.name ?? "System"}</td><td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{label(item.status)}</span></td></tr>)}</tbody></table>{!filteredTransactions.length && <p className="p-8 text-center text-sm text-slate-500">No wallet transactions match these filters.</p>}</div>
        </section>
      )}

      {loading && <p className="text-sm text-slate-500">Refreshing wallet data…</p>}
      <p className="text-xs leading-5 text-slate-500">Creator payouts made by bank transfer or UPI belong in Finance. They must not be recorded as creator-wallet debits. This screen only changes internal wallet balances through the supported credit operation.</p>
    </div>
  );
}
