import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ArrowUpRight, Check, HelpCircle, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { SiteExtras } from "@/components/site/SiteExtras";
import { Reveal } from "@/components/site/Reveal";
import { getSessionUser } from "@/lib/auth";

export type NewFeatureContent = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  accent: string;
  icon: LucideIcon;
  badge: string;
  stats: { label: string; value: string }[];
  steps: { title: string; body: string }[];
  benefits: { title: string; body: string; icon: LucideIcon }[];
  faqs: { q: string; a: string }[];
  ctaLabel: string;
  ctaHref: string;
};

export async function NewFeaturePage({ content }: { content: NewFeatureContent }) {
  const user = await getSessionUser().catch(() => null);
  const Icon = content.icon;
  const loggedIn = Boolean(user);
  const ctaHref = loggedIn ? content.ctaHref : "/register";

  return (
    <div className="min-h-screen bg-ink-950">
      <Navbar loggedIn={loggedIn} isAdmin={user?.role === "admin"} />
      <main className="relative overflow-hidden">
        <div className="hero-glow" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -right-40 top-0 h-[460px] w-[460px] rounded-full opacity-[0.16] blur-[120px]"
          style={{ background: content.accent }}
          aria-hidden="true"
        />

        {/* Hero */}
        <section className="relative pb-14 pt-10 sm:pb-20 sm:pt-14">
          <div className="container-x relative">
            <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
              <div>
                <span
                  className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider"
                  style={{ borderColor: `${content.accent}40`, background: `${content.accent}14`, color: content.accent }}
                >
                  <Icon className="h-3.5 w-3.5" /> {content.badge}
                </span>
                <h1 className="mt-5 text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-white sm:text-[56px]">
                  {content.name}
                </h1>
                <p className="mt-3 text-lg font-medium text-slate-200 sm:text-xl">{content.tagline}</p>
                <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-400">{content.description}</p>

                <div className="mt-7 grid max-w-lg grid-cols-3 gap-3">
                  {content.stats.map((s) => (
                    <div key={s.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3 py-3">
                      <p className="num font-mono text-lg font-semibold text-white">{s.value}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">{s.label}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Link href={ctaHref} className="btn-primary h-12 px-6 text-[15px]">
                    {loggedIn ? content.ctaLabel : "Open free account"} <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link href="/app/plans" className="btn-secondary h-12 px-6 text-[15px]">
                    Explore plans
                  </Link>
                </div>
              </div>

              <div className="relative">
                <div
                  className="absolute -inset-3 rounded-[28px] opacity-20 blur-2xl"
                  style={{ background: `linear-gradient(135deg, ${content.accent}, transparent 70%)` }}
                  aria-hidden="true"
                />
                <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-ink-900/80 p-6 shadow-panel backdrop-blur-xl">
                  <span
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border"
                    style={{ borderColor: `${content.accent}40`, background: `${content.accent}16`, color: content.accent }}
                  >
                    <Icon className="h-7 w-7" />
                  </span>
                  <h2 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-white">Built into your dashboard</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    Everything works from the same account balance and dashboard as the rest of Recoverly — no extra
                    apps, no separate logins.
                  </p>
                  <ul className="mt-5 space-y-3">
                    {content.benefits.slice(0, 3).map((b) => (
                      <li key={b.title} className="flex items-start gap-2.5 text-[13px] text-slate-300">
                        <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: content.accent }} strokeWidth={3} />
                        <span>
                          <span className="font-medium text-white">{b.title}.</span> {b.body}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-[11px] leading-relaxed text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: content.accent }} />
                    Protected by signed sessions, KYC controls and admin oversight.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="border-y border-white/[0.06] bg-ink-900/30 py-16 sm:py-20">
          <div className="container-x">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: content.accent }}>
                How it works
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-white sm:text-[38px] sm:leading-[1.1]">
                Four simple steps.
              </h2>
            </div>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {content.steps.map((step, i) => (
                <Reveal key={step.title} delay={i * 70}>
                  <li className="h-full rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl font-mono text-xs font-bold"
                      style={{ background: `${content.accent}18`, color: content.accent }}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-4 text-[15px] font-semibold text-white">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{step.body}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* Benefits */}
        <section className="py-16 sm:py-20">
          <div className="container-x">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: content.accent }}>
                Benefits
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-white sm:text-[38px]">
                Why use {content.name.toLowerCase()}?
              </h2>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {content.benefits.map((b, i) => (
                <Reveal key={b.title} delay={i * 70}>
                  <div className="card card-hover h-full p-5">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl border"
                      style={{ borderColor: `${content.accent}30`, background: `${content.accent}12`, color: content.accent }}
                    >
                      <b.icon className="h-[18px] w-[18px]" />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-white">{b.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{b.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-y border-white/[0.06] bg-ink-900/30 py-16 sm:py-20">
          <div className="container-x grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <h2 className="text-3xl font-semibold tracking-[-0.035em] text-white sm:text-[36px]">
                {content.name} FAQ
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
                Still have questions? Our support team is available from your dashboard.
              </p>
            </div>
            <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
              {content.faqs.map((faq) => (
                <details key={faq.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-slate-100 [&::-webkit-details-marker]:hidden">
                    {faq.q}
                    <HelpCircle className="h-4 w-4 shrink-0 text-slate-600 transition group-open:text-brand-bright" />
                  </summary>
                  <p className="mt-3 pr-6 text-sm leading-relaxed text-slate-400">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-16 sm:py-20">
          <div className="container-x">
            <div className="relative overflow-hidden rounded-3xl border border-brand/20 bg-gradient-to-br from-brand/15 via-ink-900 to-ink-900 px-6 py-12 text-center sm:px-12">
              <h2 className="text-3xl font-semibold tracking-[-0.035em] text-white sm:text-4xl">
                Ready to try {content.name.toLowerCase()}?
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-400">
                Open an account, fund your balance and access this feature from the same dashboard as every other
                Recoverly product.
              </p>
              <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href={ctaHref} className="btn-primary h-12 px-7">
                  {loggedIn ? content.ctaLabel : "Open free account"} <ArrowUpRight className="h-4 w-4" />
                </Link>
                <Link href="/features" className="btn-secondary h-12 px-7">
                  Explore all features
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteExtras />
      <Footer />
    </div>
  );
}
