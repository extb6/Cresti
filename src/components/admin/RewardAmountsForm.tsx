"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Gift } from "lucide-react";
import { saveRewardAmountsAction } from "@/app/actions/site";
import { SubmitButton } from "@/components/app/SubmitButton";

type ActionState = { error?: string; success?: string };

export function RewardAmountsForm({
  amounts,
}: {
  amounts: { kyc: number; joint: number; ambassador: number; depositCashback: number };
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(saveRewardAmountsAction, {});
  const fields: { name: string; label: string; hint: string; value: number }[] = [
    { name: "bonus_kyc", label: "KYC verification bonus", hint: "Paid once when a user's KYC is approved.", value: amounts.kyc },
    { name: "bonus_joint", label: "Joint account bonus", hint: "Paid to each member when a joint account reaches two active members.", value: amounts.joint },
    { name: "bonus_ambassador", label: "Ambassador bonus", hint: "Paid when a user becomes an approved ambassador.", value: amounts.ambassador },
    { name: "bonus_deposit_cashback", label: "Deposit cashback", hint: "Paid per completed deposit.", value: amounts.depositCashback },
  ];
  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <label key={f.name} className="block">
            <span className="label">{f.label}</span>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500">$</span>
              <input
                name={f.name}
                type="number"
                min={0}
                step="0.01"
                defaultValue={f.value}
                className="input pl-7 font-mono"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">{f.hint}</p>
          </label>
        ))}
      </div>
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
      <SubmitButton className="btn-primary px-5 py-2.5 text-xs" pendingText="Saving rewards...">
        <Gift className="h-3.5 w-3.5" /> Save reward amounts
      </SubmitButton>
    </form>
  );
}
