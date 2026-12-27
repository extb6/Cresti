import { redirect } from "next/navigation";

export const metadata = { title: "Two-step authentication" };
export const dynamic = "force-dynamic";

/** Canonical short link to the two-step authentication settings section. */
export default function TwoFactorSettingsPage() {
  redirect("/app/settings?tab=two-factor");
}
