import type { Metadata } from "next";
import { BadgeCheck, Crown, Gift, Handshake, Share2, Sparkles, Star, TrendingUp, Users } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { NewFeaturePage, type NewFeatureContent } from "@/components/site/NewFeaturePage";

export const metadata: Metadata = pageMetadata({
  title: "Ambassador Programme — represent Recoverly and earn more",
  description:
    "Join the Recoverly Ambassador programme for boosted referral commissions, exclusive privileges, ambassador tasks and a one-time bonus on approval.",
  path: "/features/ambassador-programme",
  keywords: ["Recoverly ambassador", "affiliate programme", "referral commission", "ambassador bonus"],
});

const content: NewFeatureContent = {
  slug: "ambassador-programme",
  name: "Ambassador Programme",
  tagline: "Represent the future of finance. Earn more for every referral.",
  description:
    "Ambassadors represent Recoverly in their communities and earn a boosted referral commission, exclusive privileges and ambassador tasks. Applications are open to KYC-verified members and approved ambassadors receive a one-time bonus.",
  accent: "#fbbf24",
  icon: Crown,
  badge: "Partnerships",
  stats: [
    { label: "Bonus", value: "$100" },
    { label: "Commission", value: "Boosted" },
    { label: "Tasks", value: "Live" },
  ],
  steps: [
    {
      title: "Verify your identity",
      body: "Ambassador applications are only available to KYC-verified members. Complete KYC from your dashboard first.",
    },
    {
      title: "Open ambassador verification",
      body: "Find the Ambassador verification option in profile settings, below your personal details, once KYC is verified.",
    },
    {
      title: "Submit your application",
      body: "Pay the one-time submission fee and share a short note about how you will promote Recoverly.",
    },
    {
      title: "Get approved",
      body: "Once approved, your account upgrades to Ambassador, your bonus is credited and your boosted commission goes live.",
    },
  ],
  benefits: [
    {
      title: "Boosted commission",
      body: "Earn a higher commission on referred investments compared to the standard referral programme.",
      icon: TrendingUp,
    },
    {
      title: "One-time bonus",
      body: "Approved ambassadors receive a bonus credited to their bonus balance automatically.",
      icon: Gift,
    },
    {
      title: "Ambassador badge",
      body: "Your account is upgraded with an ambassador badge and exclusive privileges.",
      icon: BadgeCheck,
    },
    {
      title: "Ambassador tasks",
      body: "Complete community growth tasks and track your progress against each target.",
      icon: Star,
    },
    {
      title: "Referral toolkit",
      body: "Share your referral code and track referred members from the referral dashboard.",
      icon: Share2,
    },
    {
      title: "Exclusive privileges",
      body: "Access ambassador-only perks set by the Recoverly team.",
      icon: Sparkles,
    },
  ],
  faqs: [
    {
      q: "Who can become an Ambassador?",
      a: "Any KYC-verified Recoverly member can apply. Once verified, the ambassador option appears in your profile settings.",
    },
    {
      q: "Is there a fee to apply?",
      a: "Yes, there is a one-time submission fee shown on the ambassador verification page before you apply.",
    },
    {
      q: "How do I receive the ambassador bonus?",
      a: "The bonus is credited automatically to your bonus balance as soon as your application is approved.",
    },
    {
      q: "Where do I manage my ambassador account?",
      a: "Your ambassador dashboard shows your referral code, commission, privileges and tasks after approval.",
    },
  ],
  ctaLabel: "Open ambassador verification",
  ctaHref: "/app/ambassador/verify",
};

export default function AmbassadorProgrammeFeaturePage() {
  return <NewFeaturePage content={content} />;
}
