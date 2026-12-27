"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Upload } from "lucide-react";
import { confirmDepositAction, type ActionState } from "@/app/actions/wallet";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { SubmitButton } from "@/components/app/SubmitButton";

export function DepositConfirmForm({ depositId }: { depositId: number }) {
  const router = useRouter();
  const [state, formAction] = useActionState<ActionState, FormData>(confirmDepositAction, {});

  useEffect(() => {
    if (state.success) {
      const t = setTimeout(() => {
        router.push("/app/deposits");
        router.refresh();
      }, 1400);
      return () => clearTimeout(t);
    }
  }, [state.success, router]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="id" value={depositId} />
      <ImageUpload name="proof_url" value="" fallback="" label="Upload payment receipt screenshot" />
      <p className="text-[11px] leading-relaxed text-slate-500">
        Upload a clear screenshot showing the completed payment (transaction hash, receipt or bank confirmation).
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

      <SubmitButton className="btn-primary w-full" pendingText="Confirming deposit...">
        <Upload className="h-4 w-4" /> Confirm deposit
      </SubmitButton>
    </form>
  );
}
