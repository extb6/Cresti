import { DeskTerminal } from "@/components/app/DeskTerminal";

export const metadata = { title: "Crypto Margin Terminal" };
export const dynamic = "force-dynamic";

export default async function Page() {
  return (
    <DeskTerminal
      slug="margin"
      category="Crypto"
    />
  );
}
