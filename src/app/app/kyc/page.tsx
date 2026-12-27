import Link from "next/link";
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Gift,
  KeyRound,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { KYC_FEATURES, kycStatusLabel } from "@/lib/kyc";
import { getRewardAmounts } from "@/lib/bonuses";
import { money } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { KycForm } from "@/components/app/ProfileForms";

export const metadata = { title: "KYC Verification" };
export const dynamic = "force-dynamic";

type SubmissionRow = {
  id: number;
  full_name: string;
  country: string;
  document_type: string;
  document_number: string;
  status: string;
  reason: string;
  created_at: string;
};

function badgeClass(status: string) {
  if (status === "verified") return "border-neon-lime/30 bg-neon-lime/10 text-neon-lime";
  if (status === "pending") return "border-neon-amber/30 bg-neon-amber/10 text-neon-amber";
  if (status === "rejected") return "border-neon-red/30 bg-neon-red/10 text-neon-red";
  return "border-white/10 bg-white/5 text-slate-300";
}

export default async function KycPage() {
  const user = await requireUser();
  const [settings, subsRes, rewards] = await Promise.all([
    getSettings(),
    sql<SubmissionRow>(
      `SELECT id, full_name, country, document_type, document_number, status, reason, created_at
       FROM kyc_submissions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
      [user.id],
    ),
    getRewardAmounts(),
  ]);
  const submissions = subsRes.rows;
  const status = user.kyc_status || "none";
  const instructions = settings.kyc_instructions || "";
  const gateOn = settings.kyc_gate_enabled === "true";
  const gated = KYC_FEATURES.filter((f) => gateOn && settings[f.key] === "true");

  return (
    <div className="space-y-6">
      <PageHeader
        title="KYC Verification"
        description="Verify your identity to unlock KYC-gated features, the Ambassador programme and your one-time verification reward."
        actions={
          <span className={`badge ${badgeClass(status)}`}>{kycStatusLabel(status)}</span>
        }
      />


      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Panel title="Identity verification" subtitle="Submit your details and a clear photo of your government-issued ID." icon={BadgeCheck}>
          {instructions && (
            <p className="mb-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-slate-400">
              {instructions}
            </p>
          )}

          {status === "verified" ? (
            <div className="rounded-xl border border-neon-lime/25 bg-neon-lime/[0.06] px-4 py-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-neon-lime">
                <CheckCircle2 className="h-4 w-4" /> Your identity is verified
              </p>
              <p className="mt-1 text-xs text-slate-400">
                All KYC-gated features are unlocked on your account. Your verification reward was credited to your bonus
                balance.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/app/bonuses" className="btn-primary px-4 py-2 text-xs">
                  <Gift className="h-3.5 w-3.5" /> View bonuses
                </Link>
              </div>
            </div>
          ) : status === "pending" ? (
            <div className="rounded-xl border border-neon-amber/25 bg-neon-amber/[0.06] px-4 py-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-neon-amber">
                <Clock className="h-4 w-4" /> Documents under review
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Our verification team is reviewing your submission. You&apos;ll receive a notification and email as soon
                as a decision is made.
              </p>
            </div>
          ) : (
            <div className="max-w-xl">
              {status === "rejected" && (
                <p className="mb-4 flex items-start gap-2 rounded-lg border border-neon-red/30 bg-neon-red/10 px-3 py-2 text-xs text-neon-red">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Your previous submission was declined. You can
                  submit updated documents below.
                </p>
              )}
              <KycForm defaultCountry={user.country ?? ""} defaultPhone={user.phone ?? ""} />
            </div>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Submission history" subtitle="Your latest KYC submissions." icon={Clock}>
            {submissions.length === 0 ? (
              <p className="text-xs text-slate-500">No KYC submissions yet.</p>
            ) : (
              <div className="space-y-3">
                {submissions.map((s) => (
                  <div key={s.id} className="rounded-xl border border-white/10 bg-black/30 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-white">
                        {s.document_type.replace(/_/g, " ")} · {s.document_number}
                      </p>
                      <span className={`badge ${badgeClass(s.status)}`}>{kycStatusLabel(s.status)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {s.full_name} · {s.country} ·{" "}
                      {new Date(s.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                    </p>
                    {s.reason && <p className="mt-2 text-[11px] leading-relaxed text-neon-red">Reviewer note: {s.reason}</p>}
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Features that require KYC" subtitle="These unlock automatically once you are verified." icon={ShieldCheck}>
            {gated.length === 0 ? (
              <p className="text-xs text-slate-500">No features are currently gated behind KYC.</p>
            ) : (
              <ul className="space-y-2">
                {gated.map((f) => (
                  <li key={f.key} className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs">
                    <span className="text-slate-300">{f.label}</span>
                    <span className={`badge ${status === "verified" ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime" : "border-white/10 bg-white/5 text-slate-400"}`}>
                      {status === "verified" ? "Unlocked" : "Locked"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Verification status</p>
            <p className="mt-3 flex items-center gap-2 text-lg font-bold text-white">
              {status === "verified" ? (
                <BadgeCheck className="h-5 w-5 text-neon-lime" />
              ) : status === "pending" ? (
                <Clock className="h-5 w-5 text-neon-amber" />
              ) : status === "rejected" ? (
                <XCircle className="h-5 w-5 text-neon-red" />
              ) : (
                <KeyRound className="h-5 w-5 text-slate-400" />
              )}
              {kycStatusLabel(status)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Account: @{user.username}</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              <Gift className="h-3.5 w-3.5" /> Verification reward
            </p>
            <p className="mt-3 font-mono text-2xl font-bold text-neon-lime">{money(rewards.kyc)}</p>
            <p className="mt-1 text-[11px] text-slate-500">Paid once when KYC is approved</p>
          </div>
          <div className="stat-tile neon-card p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Gated features</p>
            <p className="mt-3 font-mono text-2xl font-bold text-white">{gated.length}</p>
            <p className="mt-1 text-[11px] text-slate-500">Unlocked automatically after approval</p>
          </div>
        </div>
    </div>
  );
}
