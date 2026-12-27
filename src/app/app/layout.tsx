import { requireUser } from "@/lib/auth";
import { accrueUser } from "@/lib/profit";
import { accrueCryptoEarn } from "@/lib/crypto-earn";
import { settleDueTrades } from "@/lib/portfolio";
import { accrueJointPlansForUser } from "@/lib/joint";
import { sql } from "@/lib/db";
import { getNotifications, getUnreadCount } from "@/lib/notify";
import { getControls } from "@/lib/controls";
import { getUserPrefs } from "@/lib/prefs";
import { DashboardShell } from "@/components/shell/DashboardShell";
import { getPublicConfig } from "@/lib/site-config";
import { getMenu } from "@/lib/menus";
import { getRewardAmounts, getUserReferralLevel } from "@/lib/bonuses";
import { getSettings } from "@/lib/settings";
import { KycReminder } from "@/components/app/KycReminder";
import { DEFAULT_USER_MENU } from "@/lib/menu-defaults";

export const dynamic = "force-dynamic";

export const metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  await accrueUser(user.id).catch(() => {});
  await accrueCryptoEarn(user.id).catch(() => {});
  await settleDueTrades(user.id).catch(() => {});
  await accrueJointPlansForUser(user.id).catch(() => {});
  const [fresh, notifications, unread, controls, prefs, config, menu, rewards, levelInfo, settings] = await Promise.all([
    sql<{ balance: string }>("SELECT balance FROM users WHERE id = $1", [user.id]),
    getNotifications("user", user.id, 30),
    getUnreadCount("user", user.id),
    getControls(),
    getUserPrefs(user.id),
    getPublicConfig().catch(() => null),
    getMenu("user").catch(() => undefined),
    getRewardAmounts().catch(() => ({ kyc: 0, joint: 0, ambassador: 0, depositCashback: 0 })),
    getUserReferralLevel(user.id).catch(() => null),
    getSettings().catch(() => null),
  ]);
  const balance = Number(fresh.rows[0]?.balance ?? user.balance);
  const referralLevels = levelInfo?.levels ?? [];
  const referralBonusPool = referralLevels.reduce((sum, level) => sum + Number(level.bonus_amount || 0), 0);
  const nextLevel = levelInfo?.next ?? null;
  const referralNextBonus =
    nextLevel && Number(nextLevel.bonus_amount) > 0
      ? {
          name: nextLevel.bonus_name?.trim() || `${nextLevel.name} level bonus`,
          amount: Number(nextLevel.bonus_amount),
          minReferrals: Number(nextLevel.min_referrals),
          remaining: Math.max(0, Number(nextLevel.min_referrals) - Number(levelInfo?.count ?? 0)),
          level: Number(nextLevel.level),
        }
      : null;
  const referral = {
    pct: settings?.referral_pct || "5",
    bonusPool: referralBonusPool,
    nextBonus: referralNextBonus,
  };
  const baseMenu = menu ?? DEFAULT_USER_MENU;
  // Ambassador tools are hidden until KYC is verified.
  const userMenu =
    user.kyc_status === "verified"
      ? baseMenu
      : baseMenu.filter((item) => item.href !== "/app/ambassador" && item.id !== "user-ambassador");
  const announcement = controls.maintenance_mode
    ? "Maintenance mode is active — some actions may be temporarily unavailable."
    : controls.announcement;

  return (
    <div className={`min-h-screen bg-ink-950 ${prefs.compact_view === "true" ? "compact-ui" : ""}`}>
      <div className="grid-bg pointer-events-none fixed inset-0 opacity-30" />
      <DashboardShell
        mode="user"
        name={user.name}
        username={user.username}
        email={user.email}
        role={user.role}
        balance={balance}
        initialNotifications={notifications}
        initialUnread={unread}
        announcement={announcement}
        logo={config?.favicon || "/icon.png"}
        companyName={config?.companyName}
        avatar={user.avatar_url || ""}
        nav={userMenu}
        referral={referral}
      />
      <main className="relative mx-auto w-full max-w-6xl px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
        {children}
      </main>
      <KycReminder userId={user.id} status={user.kyc_status} reward={rewards.kyc} />
    </div>
  );
}
