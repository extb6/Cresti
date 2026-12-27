import { redirect } from "next/navigation";

export const metadata = { title: "Set Withdrawal Wallet" };
export const dynamic = "force-dynamic";

export default function WalletsPage() {
  redirect("/app/settings?tab=wallets");
}
