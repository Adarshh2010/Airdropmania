/**
 * Hero is a Server Component (no "use client"):
 * - Removed Framer Motion: no layout animation thread or extra client bundle for above-the-fold content.
 * - Removed setInterval-driven "live" rate/settlement cycling: idle timers were waking React and heating CPUs on laptops.
 * - Kept the same structure, copy, glass cards, and fintech look; decorative floats are CSS-disabled in globals.css.
 */
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Headphones,
  CheckCircle,
  BadgeCheck,
  Building2,
  Smartphone,
  BadgeIndianRupee,
  Wallet,
} from "lucide-react";
import { LiveSettlements } from "@/components/live-settlements";
import { LiveRatePreview, LiveRateText } from "@/components/live-rate-text";
import { WHATSAPP_SUPPORT_URL } from "@/lib/support-links";

const Button = ({
  children,
  className = "",
  ...props
}: ComponentProps<"button">) => (
  <button
    type="button"
    className={`inline-flex items-center justify-center px-6 py-3 rounded-xl font-medium transition-all ${className}`}
    {...props}
  >
    {children}
  </button>
);

const trustStats = [
  { value: "3 yrs", label: "Dealing Experience" },
  { value: "₹4cr+", label: "Volume Settled" },
  { value: "0 fee", label: "Platform Charge" },
  { value: "100%", label: "Safety Guarantee" },
];

const qrCells = Array.from({ length: 121 }, (_, index) => {
  const row = Math.floor(index / 11);
  const col = index % 11;
  const finder =
    (row < 3 && col < 3) ||
    (row < 3 && col > 7) ||
    (row > 7 && col < 3);
  return finder || (row * 7 + col * 5 + row * col) % 4 === 0;
});

function QrPattern() {
  return (
    <div className="grid size-20 grid-cols-11 gap-0.5 rounded-2xl bg-white p-2.5 shadow-inner ring-1 ring-border/70 sm:size-28 sm:gap-1 sm:p-3">
      {qrCells.map((active, index) => (
        <span
          key={index}
          className={`rounded-[3px] ${active ? "bg-foreground" : "bg-transparent"}`}
        />
      ))}
    </div>
  );
}

function RailBadge({
  className,
  icon,
  label,
  sublabel,
}: {
  className: string;
  icon: ReactNode;
  label: string;
  sublabel: string;
}) {
  return (
    <div className={`absolute z-20 rounded-2xl border-2 border-foreground/80 bg-white px-5 py-3 shadow-[8px_8px_0_rgba(81,66,244,0.35)] ${className}`}>
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-[#f2f0ff] text-[#5142f4]">
          {icon}
        </span>
        <div>
          <p className="text-lg font-extrabold tracking-[-0.03em] text-foreground">{label}</p>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">{sublabel}</p>
        </div>
      </div>
    </div>
  );
}

function DashboardMockup() {
  return (
    <div className="relative mx-auto flex min-h-[220px] w-full max-w-xl items-center justify-center sm:min-h-[500px]">
      <div className="absolute inset-x-10 top-8 h-40 rounded-full bg-[#5142f4]/12 blur-3xl sm:top-20 sm:h-80" />
      <div className="absolute h-[190px] w-[190px] rounded-full border-2 border-[#5142f4]/45 sm:h-[360px] sm:w-[360px]" />
      <div className="absolute h-[140px] w-[140px] rounded-full border border-dashed border-[#5142f4]/35 sm:h-[270px] sm:w-[270px]" />

      <RailBadge
        className="left-0 top-28 hidden sm:block -rotate-6"
        icon={<Building2 className="h-5 w-5" />}
        label="IMPS"
        sublabel="Bank"
      />
      <RailBadge
        className="right-2 top-20 hidden sm:block rotate-3"
        icon={<Smartphone className="h-5 w-5" />}
        label="UPI"
        sublabel="Instant"
      />
      <RailBadge
        className="bottom-20 right-8 hidden sm:block -rotate-3"
        icon={<BadgeIndianRupee className="h-5 w-5" />}
        label="INR"
        sublabel="Payout"
      />

      <div className="relative z-10 w-[142px] rotate-[5deg] rounded-[1.75rem] border-[7px] border-neutral-950 bg-neutral-950 shadow-[0_35px_80px_-35px_rgba(19,16,48,0.65)] sm:w-[230px] sm:rounded-[2.4rem] sm:border-[10px]">
        <div className="rounded-[1.3rem] bg-white p-2.5 sm:rounded-[1.8rem] sm:p-4">
          <div className="mx-auto mb-2 h-3.5 w-14 rounded-full bg-neutral-950 sm:mb-4 sm:h-5 sm:w-20" />
          <div className="text-center">
            <p className="text-sm font-extrabold tracking-[-0.03em] text-foreground sm:text-lg">Scan & Sell</p>
            <p className="mt-1 text-[10px] font-semibold text-muted-foreground sm:text-xs">USDT to INR settlement</p>
          </div>

          <div className="mt-3 flex justify-center sm:mt-5">
            <QrPattern />
          </div>

          <div className="mx-auto mt-2 w-fit rounded-full border border-[#5142f4]/25 px-2 py-0.5 text-[9px] font-extrabold text-[#5142f4] sm:mt-4 sm:px-3 sm:py-1 sm:text-xs">
            Upload TX hash
          </div>

          <div className="mt-3 hidden space-y-1.5 rounded-2xl bg-secondary/70 p-2.5 sm:mt-6 sm:block sm:space-y-3 sm:p-4">
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <span className="font-semibold text-muted-foreground">You sell</span>
              <span className="font-extrabold text-foreground">1,000 USDT</span>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <span className="font-semibold text-muted-foreground">Rate</span>
              <LiveRateText className="font-extrabold text-foreground" />
            </div>
            <div className="h-px bg-border" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">You receive</span>
              <LiveRatePreview className="text-sm font-extrabold text-accent sm:text-lg" />
            </div>
          </div>

          <div className="mt-3 flex h-8 items-center justify-center rounded-xl bg-[#5142f4] text-[11px] font-extrabold text-white shadow-lg shadow-[#5142f4]/20 sm:mt-4 sm:h-11 sm:text-sm">
            Confirm payout
          </div>
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="relative min-h-[100svh] flex items-center justify-center overflow-hidden pt-16 pb-8 sm:pt-24 sm:pb-10">
      <div className="absolute inset-0 mesh-bg" />

      <div
        className="absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage: `
            linear-gradient(oklch(0.35 0.05 60) 1px, transparent 1px),
            linear-gradient(90deg, oklch(0.35 0.05 60) 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
        }}
      />

      {/* Static gradient orbs — no infinite scale/opacity animation (was Framer + repeat: Infinity) */}
      <div className="absolute top-1/4 -left-40 w-[500px] h-[500px] bg-accent/20 rounded-full blur-[48px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-40 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[56px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-accent/10 rounded-full blur-[56px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-7 lg:gap-14 items-center">
          <div className="text-center lg:text-left">
            <div className="inline-flex max-w-full items-center justify-center gap-2.5 rounded-full bg-white/90 px-4 py-2.5 shadow-[0_16px_45px_-30px_rgba(20,35,45,0.45)] ring-1 ring-border/70 mb-5 sm:mb-6">
              <BadgeCheck className="w-4 h-4 shrink-0 text-accent" />
              <span className="text-sm text-muted-foreground font-semibold leading-snug">
                Trusted OTC settlement for <strong className="text-foreground">800+</strong> Indian clients
              </span>
            </div>

            <h1 className="font-serif text-[2.8rem] sm:text-5xl lg:text-6xl xl:text-[4.6rem] font-extrabold text-foreground leading-[0.98] tracking-[-0.055em]">
              Sell USDT
              <br />
              <span className="gradient-text">to INR</span> with
              <br />
              trusted payouts
            </h1>

            <p className="mt-5 hidden text-lg text-muted-foreground max-w-xl mx-auto leading-[1.65] sm:block lg:mx-0">
              OTC settlement so clean it feels like a product, not a chat thread. Three years of dealing experience, zero transaction fees, and fast INR payouts through CDM, UPI, IMPS, and bank rails.
            </p>
            <p className="mx-auto mt-5 max-w-sm text-[1.02rem] leading-[1.6] text-muted-foreground sm:hidden">
              Three years of dealing experience, zero fees, safe INR payouts, and refund support if anything goes wrong.
            </p>

            <div className="mt-5 hidden flex-wrap justify-center gap-2.5 sm:flex lg:justify-start">
              {[
                "100% safe payment process",
                "No bank-freeze worries",
                "Highest rates always",
                "Gas fee covered by us",
              ].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5 text-sm text-muted-foreground ring-1 ring-border/70 shadow-sm">
                  <CheckCircle className="w-3.5 h-3.5 text-accent" />
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-3 lg:hidden">
              <DashboardMockup />
            </div>

            <div className="mt-4 flex flex-col sm:flex-row items-center justify-center lg:mt-7 lg:justify-start gap-3.5">
              <Link href="/login?next=%2Fdashboard%2Fcreate-order" className="w-full sm:w-auto">
                <Button className="w-full bg-[#5142f4] hover:bg-[#4435e8] text-white px-8 py-6 text-base rounded-2xl shadow-xl shadow-[#5142f4]/20 transition-all duration-200 group hover:-translate-y-0.5 sm:w-auto">
                  Start Selling USDT
                  <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
              <Link href={WHATSAPP_SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
                <Button className="w-full px-8 py-6 text-base rounded-2xl border border-border bg-white/90 hover:bg-white transition-all duration-200 group shadow-sm sm:w-auto">
                  <Headphones className="mr-2 w-5 h-5" />
                  Talk to Support
                </Button>
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:hidden">
              {[
                "100% safe payments",
                "No bank-freeze worries",
                "Highest rates always",
                "Gas fee covered",
              ].map((item) => (
                <div key={item} className="rounded-2xl bg-white/92 p-3 text-left shadow-[0_14px_36px_-28px_rgba(20,35,45,0.55)] ring-1 ring-border/70">
                  <CheckCircle className="mb-2 h-4 w-4 text-accent" />
                  <p className="text-sm font-bold leading-snug text-foreground">{item}</p>
                </div>
              ))}
            </div>

            <div className="mt-7 grid grid-cols-2 sm:mt-9 sm:grid-cols-4 gap-3 sm:gap-4">
              {trustStats.map((stat) => (
                <div
                  key={stat.label}
                  className="premium-card rounded-2xl p-4 text-center lg:text-left hover-lift"
                >
                  <p className="text-xl lg:text-2xl font-extrabold text-foreground font-serif tracking-[-0.03em]">
                    {stat.value}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative hidden flex-col items-center gap-4 lg:flex">
            <DashboardMockup />

            <LiveSettlements />

            <div className="w-full max-w-md premium-card rounded-2xl p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                <Wallet className="w-4 h-4 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">CDM recommended for primary settlement</p>
                <p className="text-xs text-muted-foreground">UPI, IMPS, and bank rails remain available</p>
              </div>
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 opacity-90" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
