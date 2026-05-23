/**
 * Server-rendered ticker: removed Framer Motion wrappers (motion added no value — CSS marquee already animates).
 * One less client component on the home page critical path.
 */
import {
  TrendingUp,
  Clock,
  Shield,
  Users,
  CheckCircle,
  Headphones,
  BadgeIndianRupee,
} from "lucide-react";

const trustItems = [
  { icon: TrendingUp, text: "3 years of OTC dealing experience", metric: "Experience" },
  { icon: Shield, text: "100% safe payment process", metric: "Safety" },
  { icon: CheckCircle, text: "No bank-freeze worries", metric: "Trust" },
  { icon: BadgeIndianRupee, text: "Zero transaction fee from our side", metric: "Fees" },
  { icon: Clock, text: "Gas fee covered by us", metric: "Benefit" },
  { icon: Users, text: "Full refund support if inconvenience occurs", metric: "Refund" },
  { icon: Headphones, text: "Human support on every order", metric: "Support" },
];

export function TrustTicker() {
  const row = [...trustItems, ...trustItems];
  return (
    <section className="mobile-scroll-reveal py-8 overflow-hidden bg-[linear-gradient(90deg,oklch(0.28_0.055_155),oklch(0.42_0.11_152),oklch(0.34_0.055_210))]">
      <div className="relative flex before:absolute before:left-0 before:top-0 before:z-10 before:h-full before:w-24 before:bg-gradient-to-r before:from-primary before:to-transparent after:absolute after:right-0 after:top-0 after:z-10 after:h-full after:w-24 after:bg-gradient-to-l after:from-primary after:to-transparent">
        <div className="flex gap-4 animate-marquee pr-4" style={{ minWidth: "fit-content" }}>
          {row.map((item, index) => (
            <div
              key={`a-${index}`}
              className="flex items-center gap-3 text-primary-foreground whitespace-nowrap rounded-2xl border border-white/15 bg-white/10 px-5 py-3 shadow-sm"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/15">
                <item.icon className="w-5 h-5" />
              </span>
              <span className="text-xs uppercase tracking-[0.18em] text-white/60">{item.metric}</span>
              <span className="font-medium">{item.text}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-4 animate-marquee pr-4" style={{ minWidth: "fit-content" }}>
          {row.map((item, index) => (
            <div
              key={`b-${index}`}
              className="flex items-center gap-3 text-primary-foreground whitespace-nowrap rounded-2xl border border-white/15 bg-white/10 px-5 py-3 shadow-sm"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/15">
                <item.icon className="w-5 h-5" />
              </span>
              <span className="text-xs uppercase tracking-[0.18em] text-white/60">{item.metric}</span>
              <span className="font-medium">{item.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
