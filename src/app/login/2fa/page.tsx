import { redirect } from "next/navigation";
import { LockKeyhole, ShieldCheck, Smartphone } from "lucide-react";
import { privatePageMetadata } from "@/lib/seo";
import { getSessionUser, getTwoFactorChallenge } from "@/lib/auth";
import { TwoFactorLoginForm } from "@/components/auth/TwoFactorLoginForm";
import { Logo } from "@/components/site/Logo";

export const metadata = privatePageMetadata("Two-Step Verification", "Confirm your sign-in with your authenticator app.");
export const dynamic = "force-dynamic";

function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return email;
  return `${name.slice(0, 2)}${"•".repeat(Math.max(2, Math.min(6, name.length - 2)))}@${domain}`;
}

export default async function TwoFactorLoginPage() {
  const user = await getSessionUser().catch(() => null);
  if (user) redirect(user.role === "admin" ? "/admin" : "/app");
  const challenge = await getTwoFactorChallenge();
  if (!challenge) redirect("/login");

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-10">
      <div className="grid-bg radial-fade absolute inset-0 opacity-60" />
      <div className="absolute -left-32 top-10 h-96 w-96 rounded-full bg-neon-violet/25 blur-[130px]" />
      <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-neon-cyan/20 blur-[130px]" />

      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-ink-900/80 shadow-[0_0_100px_-30px_rgba(59,140,255,0.6)] backdrop-blur-xl lg:grid-cols-2">
        <div className="relative hidden flex-col justify-between border-r border-white/5 bg-gradient-to-br from-neon-violet/20 via-transparent to-neon-cyan/10 p-8 lg:flex">
          <Logo />
          <div>
            <h2 className="mt-3 text-3xl font-bold leading-tight text-white">
              One more step to <span className="neon-text">confirm</span> it&apos;s you.
            </h2>
            <ul className="mt-6 space-y-3 text-sm text-slate-300">
              {[
                [LockKeyhole, "Your password was accepted"],
                [Smartphone, "Enter the code from your authenticator app"],
                [ShieldCheck, "Recovery codes work if you lose your device"],
              ].map(([Icon, text], i) => {
                const I = Icon as typeof LockKeyhole;
                return (
                  <li key={i} className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-neon-cyan">
                      <I className="h-4 w-4" />
                    </span>
                    {text as string}
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="font-mono text-[11px] text-slate-500">Protected by TOTP · 30 second codes</p>
        </div>

        <div className="p-7 sm:p-9">
          <h1 className="text-2xl font-bold text-white">Two-step verification</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Enter the code from your authenticator app to finish signing in.
          </p>
          <div className="mt-7">
            <TwoFactorLoginForm email={maskEmail(challenge.email)} />
          </div>
        </div>
      </div>
    </main>
  );
}
