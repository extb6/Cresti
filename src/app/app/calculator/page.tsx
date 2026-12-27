import { IncomeCalculator } from "@/components/site/IncomeCalculator";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Income Calculator" };
export const dynamic = "force-dynamic";

export default async function AppCalculatorPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <IncomeCalculator embedded />
    </div>
  );
}
