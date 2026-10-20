import { BadgeCheck, Building2, ShieldCheck, Zap } from "lucide-react";

const items = [
  { label: "OTC liquidity desk", icon: Building2 },
  { label: "Multi-network settlement", icon: ShieldCheck },
  { label: "Fast OTC execution", icon: Zap },
  { label: "High-volume review supported", icon: BadgeCheck },
];

export function LiquidityConfidence({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="list"
      className={`grid gap-2 ${
        compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"
      }`}
    >
      {items.map((item) => (
        <div
          key={item.label}
          role="listitem"
          className="flex min-w-0 items-center gap-2 rounded-2xl border border-emerald-950/10 bg-white/75 px-3 py-2 text-xs font-semibold text-sidebar-foreground/65 shadow-sm"
        >
          <item.icon className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span className="min-w-0 truncate">{item.label}</span>
        </div>
      ))}
    </div>
  );
}
