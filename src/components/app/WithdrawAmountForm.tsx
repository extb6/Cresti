"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Info, Send, Wallet } from "lucide-react";
import { createWithdrawalAction, type ActionState } from "@/app/actions/wallet";
import { SubmitButton } from "@/components/app/SubmitButton";
import { money } from "@/lib/format";
import type { SavedWallet } from "@/app/actions/wallets";

const CRYPTO_NETWORKS = ["TRC20", "ERC20", "BEP20", "Bitcoin", "Ethereum", "Solana", "Polygon"];

export type WithdrawMethodSummary = {
  slug: string;
  name: string;
  network: string;
  category: string;
  currency: string;
  min_amount: number;
  max_amount: number;
  fee_pct: number;
  instructions: string;
};

export function WithdrawAmountForm({
  method,
  globalFeePct,
  wallets,
  balance,
}: {
  method: WithdrawMethodSummary;
  globalFeePct: number;
  wallets: SavedWallet[];
  balance: number;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState<ActionState, FormData>(createWithdrawalAction, {});
  const isCrypto = method.category === "crypto";
  const options = Array.from(new Set([method.network, ...CRYPTO_NETWORKS].filter(Boolean)));
  const [network, setNetwork] = useState(method.network || options[0]);
  const [address, setAddress] = useState("");
  const [walletId, setWalletId] = useState(0);
  const feePct = globalFeePct + method.fee_pct;
  const min = method.min_amount;
  const max = Math.min(method.max_amount, 100000);

  useEffect(() => {
    if (state.success) {
      const t = setTimeout(() => {
        router.push("/app/withdrawals");
        router.refresh();
      }, 1600);
      return () => clearTimeout(t);
    }
  }, [state.success, router]);

  function pickWallet(id: number) {
    setWalletId(id);
    const w = wallets.find((x) => x.id === id);
    if (w) {
      setAddress(w.address);
      if (w.network) setNetwork(w.network);
    }
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="method" value={method.slug} />
      {walletId > 0 && <input type="hidden" name="wallet_id" value={walletId} />}

      {wallets.length > 0 && (
        <label className="block">
          <span className="label">Use a saved wallet (optional)</span>
          <select
            className="input"
            value={walletId}
            onChange={(e) => pickWallet(Number(e.target.value))}
          >
            <option value={0} className="bg-ink-900">Paste a new address</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id} className="bg-ink-900">
                {w.label} · {w.currency} ({w.network}){w.is_default ? " ★" : ""}
              </option>
            ))}
          </select>
        </label>
      )}

      {isCrypto && (
        <label className="block">
          <span className="label">Select network</span>
          <select name="network" className="input" value={network} onChange={(e) => setNetwork(e.target.value)}>
            {options.map((n) => (
              <option key={n} value={n} className="bg-ink-900">
                {n}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="block">
        <span className="label">{isCrypto ? "Wallet address" : "Destination account details"}</span>
        <textarea
          name="address"
          required={walletId === 0}
          value={address}
          onChange={(e) => {
            setAddress(e.target.value);
            if (walletId > 0) setWalletId(0);
          }}
          rows={2}
          className="input resize-none font-mono text-xs"
          placeholder={isCrypto ? `Paste your ${network || ""} receiving wallet address` : "Account name, account number, bank name"}
        />
        <p className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Double-check the address — payouts cannot be reversed.</span>
          <Link href="/app/settings?tab=wallets" className="shrink-0 font-semibold text-brand-bright hover:underline">
            Set withdrawal wallet
          </Link>
        </p>
      </label>

      <label className="block">
        <span className="label">Amount (USD)</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500">$</span>
          <input
            name="amount"
            type="number"
            min={min}
            max={max}
            step="0.01"
            required
            className="input pl-8 font-mono"
            placeholder={String(min)}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Min {money(min)} · Max {money(max)} · {feePct}% processing fee · Available {money(balance)}
        </p>
      </label>

      {method.instructions && (
        <p className="flex items-start gap-1.5 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-amber" />
          {method.instructions}
        </p>
      )}

      {state.error && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
        </p>
      )}
      {state.success && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-lime/30 bg-neon-lime/10 px-3 py-2 text-xs text-neon-lime">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.success}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href="/app/withdrawals" className="btn-ghost justify-center px-4 py-2.5 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Change method
        </Link>
        <SubmitButton className="btn-primary flex-1 justify-center" pendingText="Submitting withdrawal...">
          <Send className="h-4 w-4" /> Proceed withdrawal
        </SubmitButton>
      </div>
      <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
        <Wallet className="h-3.5 w-3.5" /> Requests are reviewed by our team before payout.
      </p>
    </form>
  );
}
