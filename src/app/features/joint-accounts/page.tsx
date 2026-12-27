import type { Metadata } from "next";
import { BadgeCheck, Gift, HandCoins, MessageCircle, ShieldCheck, Users, Wallet, Zap } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { NewFeaturePage, type NewFeatureContent } from "@/components/site/NewFeaturePage";

export const metadata: Metadata = pageMetadata({
  title: "Joint Accounts — pool funds, plan together and split equally",
  description:
    "Combine two or more Recoverly accounts into one joint wallet. Contribute together, run shared plans, chat privately and split returns equally.",
  path: "/features/joint-accounts",
  keywords: ["joint account", "shared wallet", "Recoverly joint accounts", "pool funds"],
});

const content: NewFeatureContent = {
  slug: "joint-accounts",
  name: "Joint Accounts",
  tagline: "One shared wallet. Shared plans. Equal split.",
  description:
    "Combine two or more Recoverly accounts into a single joint account. Every member contributes from their own balance into the joint wallet, the group starts a plan together, earnings accumulate in the joint wallet, and everything is split equally back to each member's main balance.",
  accent: "#5ba8ff",
  icon: Users,
  badge: "Team feature",
  stats: [
    { label: "Members", value: "2–6" },
    { label: "Split", value: "Equal" },
    { label: "Chat", value: "Members only" },
  ],
  steps: [
    {
      title: "Create & invite",
      body: "Name your joint account and invite one or more members by username or email. Each member accepts from their dashboard.",
    },
    {
      title: "Contribute funds",
      body: "Every member transfers money from their own available balance into the shared joint wallet. Contributions are tracked per member.",
    },
    {
      title: "Start a joint plan",
      body: "Use the pooled joint wallet to activate any plan. Daily earnings and bonuses accumulate back into the joint wallet until the plan completes.",
    },
    {
      title: "Chat, split & withdraw",
      body: "Members chat live in a private chat. When plans finish, withdraw to split the joint wallet equally into every member's available balance.",
    },
  ],
  benefits: [
    {
      title: "Pooled capital",
      body: "Reach higher plan tiers together by combining balances into one joint wallet.",
      icon: Wallet,
    },
    {
      title: "Private member chat",
      body: "A live chat page is available only to active members of the joint account — it disappears if the account is disconnected.",
      icon: MessageCircle,
    },
    {
      title: "Equal split payouts",
      body: "Withdrawals and disconnects split the entire joint wallet equally across all active members.",
      icon: HandCoins,
    },
    {
      title: "Per-member tracking",
      body: "See exactly how much each member contributed and a shared ledger of every plan and payout.",
      icon: ShieldCheck,
    },
    {
      title: "Joint account bonus",
      body: "When two or more members are active, every member earns a one-time bonus credited to their bonus balance.",
      icon: Gift,
    },
    {
      title: "Admin oversight",
      body: "Administrators can review joint accounts and disconnect them at any time, removing the chat for everyone.",
      icon: BadgeCheck,
    },
  ],
  faqs: [
    {
      q: "How many members can join a joint account?",
      a: "A joint account needs at least two active members. The creator can invite up to five members at a time.",
    },
    {
      q: "How is the money split when we withdraw?",
      a: "The entire joint wallet balance is split equally among all active members and credited straight to each member's available balance.",
    },
    {
      q: "Who can see the joint chat?",
      a: "Only active members of that joint account. If the account is disconnected by any member or by an administrator, the chat page is removed from every account.",
    },
    {
      q: "Can we disconnect a joint account with a plan still running?",
      a: "No. Joint plans must complete first so all capital and earnings are back in the joint wallet before it is split or disconnected.",
    },
  ],
  ctaLabel: "Open joint accounts",
  ctaHref: "/app/joint",
};

export default function JointAccountsFeaturePage() {
  return <NewFeaturePage content={content} />;
}
