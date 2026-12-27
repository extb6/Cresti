"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  HandCoins,
  Play,
  ShieldAlert,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import {
  contributeJointAction,
  createJointAccountAction,
  disconnectJointAction,
  respondJointInviteAction,
  startJointPlanAction,
  withdrawJointAction,
  type ActionState,
} from "@/app/actions/joint";
import { SubmitButton } from "@/components/app/SubmitButton";
import { money } from "@/lib/format";

function Feedback({ state }: { state: ActionState }) {
  if (!state.error && !state.success) return null;
  return state.error ? (
    <p className="flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
    </p>
  ) : (
    <p className="flex items-start gap-2 rounded-lg border border-neon-lime/30 bg-neon-lime/10 px-3 py-2 text-xs text-neon-lime">
      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.success}
    </p>
  );
}

export function JointCreateForm({ enabled }: { enabled: boolean }) {
  const [state, formAction] = useActionState<ActionState, FormData>(createJointAccountAction, {});
  if (!enabled) {
    return (
      <div className="rounded-2xl border border-neon-amber/25 bg-neon-amber/[0.06] px-4 py-3 text-xs text-neon-amber">
        Joint accounts are temporarily paused by the administrator.
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="label">Joint account name</span>
        <input name="name" required maxLength={60} className="input" placeholder="Family Growth Fund" />
      </label>
      <label className="block">
        <span className="label">Invite members</span>
        <textarea
          name="invites"
          required
          rows={3}
          className="input font-mono text-xs"
          placeholder="@username or email, separated by commas or new lines"
        />
        <p className="mt-1.5 text-[11px] text-slate-500">
          Add up to 5 members. They must have an active Recoverly account. A joint account becomes active once at
          least two members accept.
        </p>
      </label>
      <Feedback state={state} />
      <SubmitButton className="btn-primary w-full" pendingText="Creating joint account...">
        <UserPlus className="h-4 w-4" /> Create joint account
      </SubmitButton>
    </form>
  );
}

export function JointInviteActions({ jointId, name, inviter }: { jointId: number; name: string; inviter?: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(respondJointInviteAction, {});
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <form action={formAction} className="flex-1">
          <input type="hidden" name="joint_id" value={jointId} />
          <input type="hidden" name="decision" value="accept" />
          <SubmitButton className="btn-primary w-full px-4 py-2 text-xs" pendingText="Joining...">
            <CheckCircle2 className="h-3.5 w-3.5" /> Accept
          </SubmitButton>
        </form>
        <form action={formAction} className="flex-1">
          <input type="hidden" name="joint_id" value={jointId} />
          <input type="hidden" name="decision" value="decline" />
          <SubmitButton className="btn-ghost w-full px-4 py-2 text-xs" pendingText="Declining...">
            Decline
          </SubmitButton>
        </form>
      </div>
      <Feedback state={state} />
      {inviter && <p className="text-[11px] text-slate-500">Invited by @{inviter} to join “{name}”.</p>}
    </div>
  );
}

export function JointContributeForm({
  jointId,
  balance,
  disabled,
}: {
  jointId: number;
  balance: number;
  disabled?: boolean;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(contributeJointAction, {});
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="joint_id" value={jointId} />
      <label className="block">
        <span className="label">Amount to transfer</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500">$</span>
          <input
            name="amount"
            type="number"
            min={1}
            step="0.01"
            required
            disabled={disabled}
            className="input pl-7 font-mono"
            placeholder="100.00"
          />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Moves funds from your available balance ({money(balance)}) into the shared joint wallet.
        </p>
      </label>
      <Feedback state={state} />
      <SubmitButton className="btn-primary w-full" pendingText="Transferring..." disabled={disabled}>
        <HandCoins className="h-4 w-4" /> Transfer to joint wallet
      </SubmitButton>
    </form>
  );
}

export type JointPlanOption = {
  id: number;
  name: string;
  amount_type: string;
  min_amount: number;
  max_amount: number;
  fixed_amount: number;
  duration: number;
  daily_min: number;
  daily_max: number;
  kyc_required: boolean;
};

export function JointPlanForm({
  jointId,
  plans,
  jointBalance,
  kycVerified,
  disabled,
}: {
  jointId: number;
  plans: JointPlanOption[];
  jointBalance: number;
  kycVerified: boolean;
  disabled?: boolean;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(startJointPlanAction, {});
  const [planId, setPlanId] = useState<string>(plans[0] ? String(plans[0].id) : "");
  const selected = plans.find((p) => String(p.id) === planId);
  const isFixed = selected?.amount_type === "fixed";
  const locked = selected?.kyc_required && !kycVerified;

  if (plans.length === 0) {
    return <p className="text-xs text-slate-500">No plans are available right now. Check back soon.</p>;
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="joint_id" value={jointId} />
      <label className="block">
        <span className="label">Choose a plan</span>
        <select
          name="plan_id"
          className="input"
          value={planId}
          onChange={(e) => setPlanId(e.target.value)}
          disabled={disabled}
        >
          {plans.map((p) => (
            <option key={p.id} value={p.id} className="bg-ink-900">
              {p.name} · {p.amount_type === "fixed" ? money(p.fixed_amount) : `${money(p.min_amount)}–${money(p.max_amount)}`} · {p.duration} days
              {p.kyc_required ? " · KYC" : ""}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <div className="grid gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-[11px] text-slate-400 sm:grid-cols-3">
          <p>
            <span className="block text-slate-500">Daily return</span>
            <span className="font-mono text-slate-200">
              {selected.daily_min.toFixed(2)}%–{selected.daily_max.toFixed(2)}%
            </span>
          </p>
          <p>
            <span className="block text-slate-500">Duration</span>
            <span className="font-mono text-slate-200">{selected.duration} days</span>
          </p>
          <p>
            <span className="block text-slate-500">Available in joint wallet</span>
            <span className="font-mono text-slate-200">{money(jointBalance)}</span>
          </p>
        </div>
      )}
      <label className="block">
        <span className="label">{isFixed ? "Plan amount" : "Amount from joint wallet"}</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500">$</span>
          <input
            name="amount"
            type="number"
            step="0.01"
            min={isFixed ? undefined : 1}
            required
            disabled={disabled}
            defaultValue={isFixed && selected ? selected.fixed_amount : undefined}
            key={isFixed && selected ? selected.fixed_amount : "range"}
            readOnly={isFixed}
            className="input pl-7 font-mono"
            placeholder={isFixed && selected ? String(selected.fixed_amount) : "0.00"}
          />
        </div>
        {isFixed && selected && (
          <p className="mt-1.5 text-[11px] text-slate-500">This plan has a fixed amount of {money(selected.fixed_amount)}.</p>
        )}
      </label>
      {locked && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-amber/30 bg-neon-amber/10 px-3 py-2 text-xs text-neon-amber">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> This plan is reserved for KYC-verified members.
          <Link href="/app/kyc" className="font-semibold underline">Verify now</Link>
        </p>
      )}
      <Feedback state={state} />
      <SubmitButton className="btn-primary w-full" pendingText="Starting joint plan..." disabled={disabled || locked}>
        <Play className="h-4 w-4" /> Start joint plan
      </SubmitButton>
    </form>
  );
}

export function JointWithdrawButton({
  jointId,
  balance,
  disabled,
  label = "Split & withdraw to members",
}: {
  jointId: number;
  balance: number;
  disabled?: boolean;
  label?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(withdrawJointAction, {});
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="joint_id" value={jointId} />
      <Feedback state={state} />
      <SubmitButton className="btn-primary w-full" pendingText="Splitting balance..." disabled={disabled || balance <= 0}>
        <Wallet className="h-4 w-4" /> {label}
      </SubmitButton>
    </form>
  );
}

export function JointDisconnectButton({ jointId, disabled }: { jointId: number; disabled?: boolean }) {
  const [state, formAction] = useActionState<ActionState, FormData>(disconnectJointAction, {});
  const [confirming, setConfirming] = useState(false);
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="joint_id" value={jointId} />
      <Feedback state={state} />
      {confirming ? (
        <div className="flex flex-wrap gap-2">
          <SubmitButton className="btn-danger flex-1 px-4 py-2 text-xs" pendingText="Disconnecting...">
            Yes, disconnect
          </SubmitButton>
          <button type="button" onClick={() => setConfirming(false)} className="btn-ghost flex-1 px-4 py-2 text-xs">
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setConfirming(true)}
          className="btn-danger w-full px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
        >
          Disconnect joint account
        </button>
      )}
    </form>
  );
}

export function JointChatLink({ jointId }: { jointId: number }) {
  return (
    <Link href={`/app/joint/${jointId}/chat`} className="btn-primary px-4 py-2 text-xs">
      <Users className="h-3.5 w-3.5" /> Open member chat <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}
