import { requireUser } from "@/lib/auth";
import { getSavedWallets } from "@/app/actions/wallets";
import { WalletManager } from "@/components/app/WalletManager";

export const metadata = { title: "Set Withdrawal Wallet" };
export const dynamic = "force-dynamic";

export default async function WalletsPage() {
  const user = await requireUser();
  const wallets = await getSavedWallets(user.id);
  return (
    <div className="space-y-6">
      <WalletManager wallets={wallets} />
    </div>
  );
}
