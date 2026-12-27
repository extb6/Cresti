"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Megaphone } from "lucide-react";
import { runWeeklyCampaignAction } from "@/app/actions/admin";
import { SubmitButton } from "@/components/app/SubmitButton";

type ActionState = { error?: string; success?: string };

export function CampaignRunForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(runWeeklyCampaignAction, {});
  return (
    <form action={formAction} className="space-y-3">
      <p className="text-xs leading-relaxed text-slate-400">
        Each Monday the cron job spotlights one feature and rotates to the next, covering every feature before repeating.
        Use the button below to send this week&apos;s spotlight immediately.
      </p>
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
      <SubmitButton className="btn-primary px-5 py-2.5 text-xs" pendingText="Sending campaign...">
        <Megaphone className="h-3.5 w-3.5" /> Send this week&apos;s spotlight
      </SubmitButton>
    </form>
  );
}
