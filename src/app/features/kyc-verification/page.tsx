import type { Metadata } from "next";
import { BadgeCheck, Clock, FileCheck, Gift, Lock, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { NewFeaturePage, type NewFeatureContent } from "@/components/site/NewFeaturePage";

export const metadata: Metadata = pageMetadata({
  title: "KYC Verification — verify once, unlock more",
  description:
    "Complete identity verification on Recoverly to unlock gated features, the Ambassador programme and a one-time verification reward.",
  path: "/features/kyc-verification",
  keywords: ["KYC", "identity verification", "Recoverly KYC", "verified account"],
});

const content: NewFeatureContent = {
  slug: "kyc-verification",
  name: "KYC Verification",
  tagline: "Verify once. Unlock more.",
  description:
    "KYC verification confirms your identity so you can access higher-limit features, join the Ambassador programme and receive your one-time verification reward. Submit your details and a document photo from your dashboard — our team reviews every submission.",
  accent: "#a78bfa",
  icon: BadgeCheck,
  badge: "Identity",
  stats: [
    { label: "Review", value: "24h" },
    { label: "Reward", value: "$10" },
    { label: "Status", value: "Live" },
  ],
  steps: [
    {
      title: "Open your KYC page",
      body: "From your dashboard, open KYC verification and review the instructions shown by our team.",
    },
    {
      title: "Submit your details",
      body: "Enter your legal name, country, phone and document details, then upload a clear photo of your ID.",
    },
    {
      title: "Team review",
      body: "Our verification team reviews your submission and notifies you in-app and by email once a decision is made.",
    },
    {
      title: "Unlocked & rewarded",
      body: "Verified accounts unlock gated features, the Ambassador programme and receive a one-time bonus automatically.",
    },
  ],
  benefits: [
    {
      title: "Unlock gated features",
      body: "Access plans, trading, deposits and withdrawals that require verified identity.",
      icon: Lock,
    },
    {
      title: "One-time reward",
      body: "Receive a verification bonus credited to your bonus balance when your KYC is approved.",
      icon: Gift,
    },
    {
      title: "Ambassador eligibility",
      body: "Only KYC-verified members can apply to become a Recoverly Ambassador.",
      icon: UserCheck,
    },
    {
      title: "Faster reviews",
      body: "Clear document photos and accurate details help our team approve submissions quickly.",
      icon: Clock,
    },
    {
      title: "Secure document handling",
      body: "Your document is stored privately and only visible to our verification team.",
      icon: ShieldCheck,
    },
    {
      title: "Resubmit anytime",
      body: "If a submission is declined, you can submit updated documents with a reviewer note to guide you.",
      icon: FileCheck,
    },
  ],
  faqs: [
    {
      q: "Which documents are accepted?",
      a: "A passport, national ID card or driver's licence. Upload a clear photo with all corners visible and details readable.",
    },
    {
      q: "How long does verification take?",
      a: "Most submissions are reviewed within 24 hours. You will be notified in-app and by email as soon as a decision is made.",
    },
    {
      q: "What happens if my KYC is declined?",
      a: "You will see the reviewer note on your KYC page and can resubmit updated documents right away.",
    },
    {
      q: "Is my KYC information private?",
      a: "Yes. Your documents are only accessible to our verification team and are never shown publicly.",
    },
  ],
  ctaLabel: "Verify your identity",
  ctaHref: "/app/kyc",
};

export default function KycVerificationFeaturePage() {
  return <NewFeaturePage content={content} />;
}
