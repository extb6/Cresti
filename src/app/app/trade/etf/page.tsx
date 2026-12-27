import { DeskTerminal } from "@/components/app/DeskTerminal";

export const metadata = { title: "ETF Trading Terminal" };
export const dynamic = "force-dynamic";

export default async function Page() {
  return (
    <DeskTerminal
      slug="etf"
      category="ETFs"
    />
  );
}
