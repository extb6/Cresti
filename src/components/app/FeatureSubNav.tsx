import Link from "next/link";

export function FeatureSubNav({
  base,
  current,
}: {
  base: string;
  current: "overview" | "active" | "history";
}) {
  const tabs = [
    { id: "overview", label: "Overview", href: `${base}/overview` },
    { id: "active", label: "Active Plans", href: `${base}/active` },
    { id: "history", label: "History", href: `${base}/history` },
  ] as const;
  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
            current === t.id
              ? "border-brand/50 bg-brand/15 text-brand-bright"
              : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
          }`}
        >
          {t.label}
        </Link>
      ))}
      <Link
        href={base}
        className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-slate-400 transition hover:text-white"
      >
        Open feature
      </Link>
    </div>
  );
}
