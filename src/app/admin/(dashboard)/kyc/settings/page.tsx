import Link from "next/link";
import { ArrowLeft, BadgeCheck, Gift, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { KYC_FEATURES } from "@/lib/kyc";
import { getRewardAmounts } from "@/lib/bonuses";
import { money } from "@/lib/format";
import { saveKycSettingsAction } from "@/app/actions/site";
import { AdminForm, CheckRow } from "@/components/admin/AdminForm";

export const metadata = { title: "Admin · KYC Settings" };
export const dynamic = "force-dynamic";

export default async function AdminKycSettingsPage() {
  await requireAdmin();
  const [settings, rewards] = await Promise.all([getSettings(), getRewardAmounts()]);

  return (
    <div className="space-y-6">

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="neon-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">KYC gating</p>
          <p className="mt-3 text-lg font-bold text-white">
            {settings.kyc_gate_enabled === "true" ? "Enabled" : "Disabled"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Master switch for feature gating</p>
        </div>
        <div className="neon-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Gated features</p>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {KYC_FEATURES.filter((f) => settings[f.key] === "true").length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">of {KYC_FEATURES.length} available</p>
        </div>
        <div className="neon-card p-4">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            <Gift className="h-3.5 w-3.5" /> KYC reward
          </p>
          <p className="mt-3 font-mono text-2xl font-bold text-neon-lime">{money(rewards.kyc)}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Adjust on the{" "}
            <Link href="/admin/bonuses" className="text-brand-bright hover:underline">Bonuses</Link> page
          </p>
        </div>
      </div>

      <section className="neon-card max-w-4xl p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-brand-bright">
          <ShieldCheck className="h-4 w-4" /> Verification gate settings
        </h2>
        <div className="mt-4">
          <AdminForm action={saveKycSettingsAction} className="space-y-4">
            <CheckRow
              name="kyc_gate_enabled"
              label="Enable KYC gating"
              hint="Master switch. When off, no feature requires KYC (except the Ambassador programme, which always requires verified KYC)."
              checked={settings.kyc_gate_enabled === "true"}
            />
            <div>
              <p className="label">Features that require verified KYC</p>
              <p className="mb-2 text-[11px] leading-relaxed text-slate-500">
                Checked features are blocked for unverified users. Unchecked features remain accessible to users who have
                not completed KYC — turn on the master switch above to enforce these rules.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {KYC_FEATURES.map((f) => (
                  <CheckRow key={f.key} name={f.key} label={f.label} checked={settings[f.key] === "true"} />
                ))}
              </div>
            </div>
            <label className="block">
              <span className="label">Instructions shown to users</span>
              <textarea
                name="kyc_instructions"
                rows={3}
                defaultValue={settings.kyc_instructions || ""}
                className="input min-h-[90px] py-3 leading-relaxed"
                placeholder="Use a clear photo of your government-issued ID. Documents are reviewed within 24 hours."
              />
            </label>
          </AdminForm>
        </div>
      </section>

      <section className="neon-card max-w-4xl p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <BadgeCheck className="h-4 w-4 text-brand-bright" /> How KYC works
        </h2>
        <ol className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
          <li>1. Users submit their identity details and document photo from their KYC page.</li>
          <li>2. Submissions appear in <Link href="/admin/kyc" className="text-brand-bright hover:underline">KYC Verification</Link> for review.</li>
          <li>3. Approving KYC marks the account verified, unlocks gated features and pays the KYC reward automatically.</li>
          <li>4. Declined users can resubmit with a corrected document.</li>
        </ol>
      </section>
    </div>
  );
}
