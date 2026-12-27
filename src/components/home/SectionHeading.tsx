import type { ReactNode } from "react";

export const gradientText = "bg-gradient-to-r from-vx-primary to-vx-accent bg-clip-text text-transparent";

export function SectionHeading({
  title,
  subtitle,
  align = "center",
  className = "",
}: {
  title: ReactNode;
  subtitle?: string;
  align?: "center" | "left";
  className?: string;
}) {
  const centered = align === "center";
  return (
    <div className={`${centered ? "mx-auto max-w-3xl text-center" : "max-w-2xl"} ${className}`}>
      <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl md:text-[2.75rem] md:leading-tight">
        {title}
      </h2>
      {subtitle && (
        <p className={`mt-4 text-sm leading-relaxed text-vx-mutedfg sm:text-base ${centered ? "mx-auto" : ""}`}>
          {subtitle}
        </p>
      )}
    </div>
  );
}
