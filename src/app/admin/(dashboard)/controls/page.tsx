import { ShieldCheck } from "lucide-react";
import { getControls } from "@/lib/controls";
import { UserEndControlsForm } from "@/components/admin/UserEndControlsForm";

export const metadata = { title: "Admin · User-End Controls" };
export const dynamic = "force-dynamic";

export default async function AdminControlsPage() {
  const controls = await getControls();

  return (
    <div className="space-y-6">

      <section className="neon-card max-w-4xl">
        <h2 className="mb-5 flex items-center gap-2 text-sm font-semibold text-white">
          <ShieldCheck className="h-4 w-4 text-brand-bright" /> Feature switches &amp; banner
        </h2>
        <UserEndControlsForm controls={controls} />
      </section>
    </div>
  );
}
