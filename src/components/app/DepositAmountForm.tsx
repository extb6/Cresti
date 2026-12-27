"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Info } from "lucide-react";
import Link from "next/link";
import { createDepositAction, type ActionState } from "@/app/actions/wallet";
import { SubmitButton } from "@/components/app/SubmitButton";
import { money } from "@/lib/format";

export type DepositMethodSummary = {
  slug: string;
  name: string;
  network: string;
  category: string;
  currency: string;
  min_amount: number;
  max_amount: number;
  fee_pct: number;
  instructions: string;
  rate_label: string;
  secure_label: string;
};

const CRYPTO_NETWORKS = ["TRC20", "ERC20", "BEP20", "Bitcoin", "Ethereum", "Solana", "Polygon"];

export function DepositAmountForm({
  method,
  networks,
}: {
  method: DepositMethodSummary;
  networks?: string[];
}) {
  const router = useRouter();
  const [state, formAction] = useActionState<ActionState & { id?: number }, FormData>(createDepositAction, {});
  const isCrypto = method.category === "crypto";
  const options = networks && networks.length > 0 ? networks : CRYPTO_NETWORKS;

  useEffect(() => {
    if (state.success && state.id) {
      router.push(`/app/deposits/confirm/${state.id}`);
    }
  }, [state.success, state.id, router]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="method" value={method.slug} />

      {isCrypto && (
        <label className="block">
          <span className="label">Select network</span>
          <select name="network" className="input" defaultValue={method.network || options[0]}>
            {Array.from(new Set([method.network, ...options].filter(Boolean))).map((n) => (
              <option key={n} value={n} className="bg-ink-900">
                {n}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Choose the network you will send from. Send only on the same network to avoid lost funds.
          </p>
        </label>
      )}

      <label className="block">
        <span className="label">Amount (USD)</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500">$</span>
          <input
            name="amount"
            type="number"
            min={method.min_amount}
            max={Math.min(method.max_amount, 100000)}
            step="0.01"
            required
            className="input pl-8 font-mono"
            placeholder={String(method.min_amount)}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Min {money(method.min_amount)} · Max {money(Math.min(method.max_amount, 100000))} · Deposit fee{" "}
          {method.fee_pct > 0 ? `${method.fee_pct}%` : "0%"}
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

      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href="/app/deposits" className="btn-ghost justify-center px-4 py-2.5 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Change method
        </Link>
        <SubmitButton className="btn-primary flex-1 justify-center" pendingText="Creating deposit...">
          Make deposit <ArrowRight className="h-4 w-4" />
        </SubmitButton>
      </div>
    </form>
  );
}
