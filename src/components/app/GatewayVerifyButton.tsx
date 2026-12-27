"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { verifyGatewayDepositAction, type ActionState } from "@/app/actions/wallet";
import { SubmitButton } from "@/components/app/SubmitButton";

export function GatewayVerifyButton({ depositId }: { depositId: number }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionState, FormData>(verifyGatewayDepositAction, {});
  const doneRef = useRef(false);
  const busyRef = useRef(false);

  useEffect(() => {
    if (state.success) {
      doneRef.current = true;
      router.refresh();
    }
  }, [state.success, router]);

  // Silently poll the gateway while the user is on the payment page.
  useEffect(() => {
    const timer = setInterval(async () => {
      if (doneRef.current || busyRef.current) return;
      busyRef.current = true;
      try {
        const fd = new FormData();
        fd.set("id", String(depositId));
        const res = await verifyGatewayDepositAction({}, fd);
        if (res?.success) {
          doneRef.current = true;
          router.refresh();
        }
      } catch {
        /* keep polling */
      } finally {
        busyRef.current = false;
      }
    }, 12000);
    return () => clearInterval(timer);
  }, [depositId, router]);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={depositId} />
      <SubmitButton className="btn-primary w-full px-4 py-2.5 text-xs" pendingText="Checking payment...">
        <RefreshCw className="h-3.5 w-3.5" /> I&apos;ve paid — verify payment
      </SubmitButton>
      <p className="text-center text-[11px] text-slate-500">
        We also check automatically every few seconds. You&apos;ll be credited as soon as the network confirms.
      </p>
      {state.error && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-amber/30 bg-neon-amber/10 px-3 py-2 text-[11px] leading-relaxed text-neon-amber">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.error}
        </p>
      )}
      {state.success && (
        <p className="flex items-start gap-2 rounded-lg border border-neon-lime/30 bg-neon-lime/10 px-3 py-2 text-[11px] leading-relaxed text-neon-lime">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {state.success}
        </p>
      )}
      {pending && <span className="sr-only">Verifying</span>}
    </form>
  );
}
