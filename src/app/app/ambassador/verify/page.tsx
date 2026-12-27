import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCheck, CheckCircle2, Clock, Crown, Gift, XCircle } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getRewardAmounts } from "@/lib/bonuses";
import { money } from "@/lib/format";
import { getAmbassadorRequest, getAmbassadorSettings } from "@/lib/ambassador";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { AmbassadorApplyForm, AmbassadorFeeForm } from "@/components/app/AmbassadorForms";

export const metadata = { title: "Ambassador Verification" };
export const dynamic = "force-dynamic";

export default async function AmbassadorVerifyPage() {
  const user = await requireUser();
  // Ambassador verification is only available to KYC-verified members.
  if (user.kyc_status !== "verified") redirect("/app/kyc");

  const [settings, request, rewards] = await Promise.all([
    getAmbassadorSettings(),
    getAmbassadorRequest(user.id),
    getRewardAmounts(),
  ]);
  const isAmbassador = user.ambassador_status === "ambassador";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ambassador verification"
        description="Confirm your eligibility and submit your ambassador application. Approved ambassadors unlock boosted commissions, tasks and exclusive privileges."
        actions={
          isAmbassador ? (
            <Link href="/app/ambassador" className="btn-primary px-4 py-2 text-xs">
              <Crown className="h-3.5 w-3.5" /> Ambassador dashboard
            </Link>
          ) : undefined
        }
      />


      {!settings.enabled && !isAmbassador ? (
        <div className="neon-card py-12 text-center">
          <Crown className="mx-auto h-8 w-8 text-slate-600" />
          <p className="mt-3 text-sm text-slate-300">The Ambassador programme is temporarily closed.</p>
          <p className="mt-1 text-xs text-slate-500">Please check back soon.</p>
        </div>
      ) : isAmbassador ? (
        <Panel title="You are an approved Ambassador" subtitle="Your ambassador dashboard, tasks and referral tools are live." icon={Crown}>
          <div className="rounded-xl border border-neon-lime/25 bg-neon-lime/[0.06] px-4 py-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-neon-lime">
              <CheckCircle2 className="h-4 w-4" /> Verification complete
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Your ambassador bonus has been credited and your account is upgraded with ambassador privileges.
            </p>
            <Link href="/app/ambassador" className="btn-primary mt-4 inline-flex px-4 py-2 text-xs">
              Open ambassador dashboard
            </Link>
          </div>
        </Panel>
      ) : request && request.status === "pending_fee" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Panel title={`Application #${request.id} — awaiting fee`} subtitle="Pay the one-time submission fee to complete your application." icon={Clock}>
            <p className="text-xs leading-relaxed text-slate-400">
              Pay the one-time submission fee of{" "}
              <span className="font-mono font-semibold text-amber-200">{money(request.fee_amount)}</span> to complete your
              application. Once your payment reference is confirmed, our team reviews your application.
            </p>
            {request.note && (
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-slate-400">
                <span className="font-semibold text-slate-200">Your note: </span>
                {request.note}
              </p>
            )}
          </Panel>
          <AmbassadorFeeForm id={request.id} feeAmount={request.fee_amount} wallet={settings.wallet} network={settings.network} />
        </div>
      ) : request && request.status === "pending_review" ? (
        <Panel title="Application under review" subtitle="Our team is reviewing your ambassador application." icon={Clock}>
          <div className="rounded-xl border border-neon-amber/25 bg-neon-amber/[0.06] px-4 py-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-neon-amber">
              <Clock className="h-4 w-4" /> Submitted — awaiting review
            </p>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-400">
              We received your submission fee reference{" "}
              {request.payment_ref ? <span className="font-mono text-slate-200">({request.payment_ref})</span> : null} for
              application #{request.id}. You&apos;ll be notified by email and in-app once a decision is made.
            </p>
          </div>
        </Panel>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <Panel
            title={request && request.status === "declined" ? "Re-apply to become an Ambassador" : "Apply to become an Ambassador"}
            subtitle="Your KYC is verified — you're eligible to apply."
            icon={Crown}
          >
            {request && request.status === "declined" && (
              <p className="mb-4 flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Your previous application was not approved.
                  {request.admin_note ? ` Reviewer note: ${request.admin_note}` : ""} You are welcome to apply again
                  with an updated note.
                </span>
              </p>
            )}
            <AmbassadorApplyForm fee={settings.fee} minLevel={settings.minLevel} requirements={settings.requirements || undefined} />
          </Panel>
          <aside className="space-y-4">
            <div className="neon-card border-amber-300/20">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <CheckCircle2 className="h-4 w-4 text-amber-300" /> Programme highlights
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-400">
                <li>• {settings.commissionPct}% commission on referred investments</li>
                <li>• One-time submission fee of {money(settings.fee)}</li>
                <li>• One-time ambassador bonus of {money(rewards.ambassador)} on approval</li>
                <li>• Account upgraded to Ambassador with badge, tasks and privileges</li>
              </ul>
            </div>
            {settings.terms && (
              <div className="neon-card">
                <h3 className="text-sm font-semibold text-white">Programme terms</h3>
                <p className="mt-2 whitespace-pre-line text-[11px] leading-relaxed text-slate-400">{settings.terms}</p>
              </div>
            )}
          </aside>
        </div>
      )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">KYC verification</p>
            <p className="mt-3 flex items-center gap-2 text-lg font-bold text-neon-lime">
              <BadgeCheck className="h-5 w-5" /> Verified
            </p>
            <p className="mt-1 text-[11px] text-slate-500">You are eligible to apply</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              <Gift className="h-3.5 w-3.5" /> Ambassador bonus
            </p>
            <p className="mt-3 font-mono text-2xl font-bold text-neon-lime">{money(rewards.ambassador)}</p>
            <p className="mt-1 text-[11px] text-slate-500">Paid once when approved</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Application status</p>
            <p className="mt-3 text-lg font-bold text-white">
              {isAmbassador
                ? "Ambassador"
                : request
                  ? request.status === "pending_fee"
                    ? "Awaiting fee"
                    : request.status === "pending_review"
                      ? "Under review"
                      : request.status === "declined"
                        ? "Not approved"
                        : request.status
                  : "Not applied"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">One-time fee {money(settings.fee)}</p>
          </div>
        </div>
    </div>
  );
}
