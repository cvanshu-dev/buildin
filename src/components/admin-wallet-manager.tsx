"use client";

import { useCallback, useEffect, useState } from "react";

type Operation = "CREDIT_BRAND" | "CREDIT_CREATOR";
type Owner = {
  id: string;
  name?: string;
  displayName?: string | null;
  user?: { name: string; email: string };
  wallet: { balance: number; currency: string };
};

const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function AdminWalletManager() {
  const [brands, setBrands] = useState<Owner[]>([]);
  const [creators, setCreators] = useState<Owner[]>([]);
  const [operation, setOperation] = useState<Operation>("CREDIT_BRAND");
  const [ownerId, setOwnerId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/wallets", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load wallets.");
      setBrands(data.brands || []);
      setCreators(data.creators || []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load wallets.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const isBrand = operation === "CREDIT_BRAND";
  const isCredit = true;
  const owners = isBrand ? brands : creators;
  const selectedOwner = owners.find(owner => owner.id === ownerId);
  const actionLabel = isBrand ? "Credit brand wallet" : "Credit creator wallet";

  async function submit() {
    const parsedAmount = Number(amount);
    if (!ownerId || !Number.isSafeInteger(parsedAmount) || parsedAmount <= 0 || note.trim().length < 3) return;

    const confirmation = `Confirm adding ₹${parsedAmount.toLocaleString("en-IN")} to this ${isBrand ? "brand" : "creator"} wallet?`;
    if (!window.confirm(confirmation)) return;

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
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Wallet update failed.");

      setMessage(isBrand ? "Brand wallet credited successfully." : "Creator wallet credited successfully.");
      setAmount("");
      setNote("");
      setReference("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Wallet update failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 space-y-5">
      {message && <p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">{message}</p>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-semibold text-slate-950">Manual wallet operation</h3>
        <p className="mt-1 text-sm text-slate-500">
          Add verified funds to the selected brand or creator wallet.
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">
            Operation
            <select
              value={operation}
              onChange={event => { setOperation(event.target.value as Operation); setOwnerId(""); setMessage(""); }}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="CREDIT_BRAND">Add funds to brand wallet</option>
              <option value="CREDIT_CREATOR">Add funds to creator wallet</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-600">
            {isBrand ? "Brand account" : "Creator account"}
            <select
              value={ownerId}
              onChange={event => setOwnerId(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">Select account</option>
              {owners.map(owner => (
                <option key={owner.id} value={owner.id}>
                  {isBrand ? owner.name : owner.displayName || owner.user?.name || "Creator"}
                  {owner.user?.email ? ` · ${owner.user.email}` : ""}
                  { ` · Balance ${money(owner.wallet.balance)}` }
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-600">
            Amount (INR)
            <input type="number" min="1" step="1" value={amount} onChange={event => setAmount(event.target.value)} placeholder="Enter amount" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </label>

          <label className="text-xs font-semibold text-slate-600">
            "Payment / funding reference (optional)"
            <input value={reference} onChange={event => setReference(event.target.value)} placeholder="Enter transaction reference" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </label>

          <label className="text-xs font-semibold text-slate-600 md:col-span-2">
            Internal note (required)
            <input value={note} onChange={event => setNote(event.target.value)} placeholder="Reason for adding wallet funds…" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
          </label>
        </div>

        {selectedOwner && (
          <p className="mt-3 text-sm text-slate-600">
            Current balance: <strong>{money(selectedOwner.wallet.balance)}</strong>
          </p>
        )}

        <button
          type="button"
          disabled={busy || !ownerId || !Number.isSafeInteger(Number(amount)) || Number(amount) <= 0 || note.trim().length < 3}
          onClick={() => void submit()}
          className="mt-4 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy ? "Saving…" : actionLabel}
        </button>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold">Brand wallets</h3>
          <div className="mt-3 divide-y divide-slate-100">
            {brands.map(brand => (
              <div key={brand.id} className="flex justify-between gap-3 py-3 text-sm">
                <span className="font-medium text-slate-800">{brand.name}</span>
                <span className="text-right">
                  <strong className="block">{money(brand.wallet.balance)}</strong>
                </span>
              </div>
            ))}
            {!brands.length && <p className="py-4 text-sm text-slate-500">No brand wallets yet.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold">Creator wallets</h3>
          <div className="mt-3 divide-y divide-slate-100">
            {creators.map(creator => (
              <div key={creator.id} className="flex justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <strong className="block truncate text-slate-800">{creator.displayName || creator.user?.name || "Creator"}</strong>
                  <span className="text-xs text-slate-500">{creator.user?.email}</span>
                </span>
                <strong className="shrink-0">{money(creator.wallet.balance)}</strong>
              </div>
            ))}
            {!creators.length && <p className="py-4 text-sm text-slate-500">No creator wallets yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
