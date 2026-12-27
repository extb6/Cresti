import { sql } from "./db";
import { getSettings, setSetting } from "./settings";
import { sendEventEmail } from "./email";
import { FEATURES } from "./features";

export type CampaignFeature = {
  slug: string;
  name: string;
  how: string;
  benefits: string[];
  href: string;
  cta: string;
};

const EXTRA_FEATURES: CampaignFeature[] = [
  {
    slug: "crypto-staking",
    name: "Crypto Staking",
    how: "Choose a staking pool, pick the asset and amount, and confirm. Rewards accrue every 24 hours and are credited straight to your available balance while your principal stays locked for the pool term.",
    benefits: ["Earn daily staking rewards without trading", "Flexible and fixed-term pools for major assets", "Rewards credit automatically every 24 hours"],
    href: "/app/staking",
    cta: "Explore staking pools",
  },
  {
    slug: "cloud-mining",
    name: "Cloud Mining",
    how: "Pick a mining contract, choose how much hashrate power you want to allocate and start mining. Daily mining income lands in your wallet and your capital returns when the contract ends.",
    benefits: ["No hardware, electricity or maintenance costs", "Daily payouts from managed mining clusters", "Full capital returned at contract end"],
    href: "/app/mining",
    cta: "Start cloud mining",
  },
  {
    slug: "recoverly-bots",
    name: "Recoverly Bots",
    how: "Activate a managed bot with the capital you choose. The bot trades automatically around the clock, accrues daily profit and returns your capital at the end of the cycle.",
    benefits: ["Hands-free automated strategies", "Daily profit credited to your balance", "Multiple risk profiles for every budget"],
    href: "/app/bots",
    cta: "Activate a bot",
  },
  {
    slug: "auto-trading-plans",
    name: "Auto Trading Plans",
    how: "Select a plan for any market sector, allocate capital and let it run. Profits accrue daily and pay out on the plan schedule, with your full capital returned at cycle end.",
    benefits: ["Sector-specific managed allocations", "Daily, weekly or monthly payouts", "Unlock loyalty levels and bonuses as you activate"],
    href: "/app/plans",
    cta: "Browse plans",
  },
  {
    slug: "joint-accounts",
    name: "Joint Accounts",
    how: "Invite one or more members, each contributes from their own wallet to a shared joint wallet, then start a plan together. Earnings accumulate in the joint wallet and can be split equally to every member's main balance. A private group chat is included for members only.",
    benefits: ["Pool capital with trusted partners", "Split shared earnings equally on withdrawal", "Private live chat for members only"],
    href: "/app/joint",
    cta: "Create a joint account",
  },
  {
    slug: "ambassador-programme",
    name: "Ambassador Programme",
    how: "Verify your KYC, submit an ambassador application and get reviewed by our team. Approved ambassadors receive a boosted referral commission, exclusive privileges, tasks and a welcome bonus.",
    benefits: ["Boosted commission on referred investments", "Exclusive ambassador badge and privileges", "Welcome bonus on approval"],
    href: "/app/ambassador/verify",
    cta: "Become an ambassador",
  },
];

export function getCampaignFeatures(): CampaignFeature[] {
  const fromFeatures: CampaignFeature[] = FEATURES.map((f) => ({
    slug: f.slug,
    name: f.name,
    how: f.description,
    benefits: f.highlights.slice(0, 3).map((h) => `${h.title} — ${h.body}`),
    href: `/features/${f.slug}`,
    cta: `Explore ${f.name}`,
  }));
  return [...EXTRA_FEATURES, ...fromFeatures];
}

function isoWeekKey(d = new Date()): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** Send this week's feature spotlight to every active member. Runs once per ISO week. */
export async function runWeeklyFeatureCampaign(force = false): Promise<{
  sent: number;
  failed: number;
  feature: string;
  week: string;
  skipped?: boolean;
}> {
  const settings = await getSettings();
  const week = isoWeekKey();
  if (!force && settings.weekly_campaign_last === week) {
    return { sent: 0, failed: 0, feature: "", week, skipped: true };
  }
  const features = getCampaignFeatures();
  const index = Math.max(0, Number(settings.weekly_campaign_index || 0)) % features.length;
  const feature = features[index];
  const base = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("http")
    ? process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")
    : "https://recoverly.live";

  const users = await sql<{ id: number; name: string; email: string }>(
    "SELECT id, name, email FROM users WHERE role = 'user' AND status <> 'suspended'",
  );
  let sent = 0;
  let failed = 0;
  for (const u of users.rows) {
    const status = await sendEventEmail({
      to: u.email,
      userId: u.id,
      name: u.name,
      event: "feature_campaign",
      subject: `${feature.name}: this week's Recoverly feature`,
      headline: `Meet ${feature.name}.`,
      intro: feature.how,
      message: `Why members use it:\n${feature.benefits.map((b) => `• ${b}`).join("\n")}\n\nGive it a try from your dashboard — it only takes a few minutes to get started.`,
      details: [
        { label: "This week's feature", value: feature.name },
        { label: "How it works", value: feature.how },
        { label: "Benefits", value: feature.benefits.join(" · ") },
      ],
      ctaLabel: feature.cta,
      ctaHref: feature.href.startsWith("http") ? feature.href : `${base}${feature.href}`,
    });
    if (status === "sent") sent += 1;
    else if (status === "failed") failed += 1;
  }
  await setSetting("weekly_campaign_index", String((index + 1) % features.length));
  await setSetting("weekly_campaign_last", week);
  return { sent, failed, feature: feature.name, week };
}
