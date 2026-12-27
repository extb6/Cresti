export function MethodIcon({ icon, name, size = "md" }: { icon: string; name: string; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-12 w-12 text-lg" : size === "sm" ? "h-8 w-8 text-sm" : "h-11 w-11 text-base";
  const isImage = icon.startsWith("/") || icon.startsWith("data:") || icon.startsWith("http");
  return (
    <span
      className={`flex ${box} shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-brand/25 bg-gradient-to-br from-brand/20 to-brand/5 font-bold text-brand-bright`}
    >
      {isImage ? (
        <img src={icon} alt={name} className="h-full w-full object-contain p-1.5" />
      ) : icon ? (
        <span aria-hidden>{icon}</span>
      ) : (
        <span aria-hidden>{name.slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  );
}
