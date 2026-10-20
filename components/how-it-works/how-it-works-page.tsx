"use client";

import { motion } from "framer-motion";
import {
  ArrowDown,
  BadgeIndianRupee,
  Banknote,
  CheckCircle2,
  CircleDollarSign,
  CreditCard,
  Gift,
  Headphones,
  LayoutDashboard,
  LockKeyhole,
  RefreshCw,
  Repeat2,
  ShieldCheck,
  Smartphone,
  Timer,
  UserCheck,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandWordmark } from "@/components/brand-wordmark";

const EASE = [0.22, 1, 0.36, 1] as const;

type GuideSection = {
  id: string;
  eyebrow: string;
  title: string;
  intro: string;
};

const sections: GuideSection[] = [
  { id: "welcome", eyebrow: "Start here", title: "Welcome to AMOTCX", intro: "AMOTCX helps you move from USDT to INR through a clear wallet, withdrawal, and payout process." },
  { id: "dashboard", eyebrow: "Home base", title: "Dashboard", intro: "Your dashboard shows balance, recent activity, and fast actions so you always know what to do next." },
  { id: "wallet", eyebrow: "Add funds", title: "Wallet", intro: "Deposit supported stablecoins, wait for verification, and use your wallet balance for withdrawals or SWP." },
  { id: "withdraw", eyebrow: "Cash out", title: "Withdraw", intro: "Create a wallet-funded withdrawal and AMOTCX processes INR to your saved payout destination." },
  { id: "swp", eyebrow: "Automate", title: "SWP", intro: "Smart Withdrawal Plans create scheduled monthly withdrawal orders when wallet balance is sufficient." },
  { id: "transactions", eyebrow: "Track status", title: "Transactions", intro: "Every order has a status so you can understand where your money is in the process." },
  { id: "payment-methods", eyebrow: "Destinations", title: "Payment Methods", intro: "Save bank accounts and UPI IDs once, then reuse them safely for payouts." },
  { id: "referrals", eyebrow: "Invite", title: "Referrals", intro: "Invite trusted users, track joins, and claim eligible rewards to your AMOTCX wallet." },
  { id: "support", eyebrow: "Help", title: "Support", intro: "Use support for deposit, withdrawal, SWP, account, and payment method issues." },
  { id: "security", eyebrow: "Trust", title: "Security", intro: "AMOTCX uses verification, wallet records, and structured processing to keep transactions understandable." },
];

const flowItemClass =
  "rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-4 py-3 text-sm font-semibold text-sidebar-foreground shadow-sm";

export function HowItWorksPage() {
  return (
    <div className="editorial-shell min-h-screen px-4 pb-20 pt-5 text-sidebar-foreground sm:px-6 lg:px-8 lg:pt-8">
      <style>{`
        .hiw-card {
          border: 1px solid var(--dashboard-panel-border);
          background: var(--dashboard-card-surface);
          box-shadow: var(--dashboard-panel-shadow);
        }
        .hiw-chip {
          border: 1px solid var(--dashboard-panel-border);
          background: var(--dashboard-chip-bg);
        }
        .hiw-section {
          scroll-margin-top: 84px;
        }
        .hiw-link {
          transition: background 180ms cubic-bezier(0.22,1,0.36,1), transform 160ms cubic-bezier(0.22,1,0.36,1), color 160ms;
        }
        .hiw-link:active { transform: scale(0.985); }
        .hiw-details[open] .hiw-chevron { transform: rotate(180deg); }
      `}</style>

      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: EASE }}
        className="mx-auto max-w-6xl"
      >
        <div className="overflow-hidden border-y editorial-rule p-5 sm:p-7 lg:p-8">
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-3 py-1.5 text-xs font-semibold text-sidebar-foreground/55">
                <ShieldCheck className="h-3.5 w-3.5 text-sidebar-primary" />
                <span><BrandWordmark /> Learning Center</span>
              </div>
              <h1 className="max-w-3xl font-display text-3xl font-semibold tracking-[-0.045em] text-sidebar-foreground sm:text-5xl">
                Understand <BrandWordmark /> in less than five minutes.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-sidebar-foreground/58 sm:text-base sm:leading-7">
                A simple product guide for wallet deposits, INR withdrawals, Smart Withdrawal Plans, transactions, payout destinations, referrals, support, and security.
              </p>
            </div>
            <div className="border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
              <SimpleFlow items={["USDT / USDC", "AMOTCX", "INR", "Bank Account"]} />
            </div>
          </div>
        </div>
      </motion.header>

      <nav className="mx-auto mt-4 max-w-6xl overflow-x-auto pb-1">
        <div className="flex min-w-max gap-2">
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="hiw-link rounded-full border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-3.5 py-2 text-xs font-semibold text-sidebar-foreground/55 hover:text-sidebar-foreground"
            >
              {section.title}
            </a>
          ))}
        </div>
      </nav>

      <main className="mx-auto mt-6 max-w-6xl space-y-5 sm:space-y-6">
        <GuideBlock section={sections[0]} icon={<CircleDollarSign className="h-5 w-5" />}>
          <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
              <p className="text-sm leading-6 text-sidebar-foreground/62">
                Rahul earns stablecoins from a remote job. His landlord wants INR. AMOTCX helps Rahul deposit supported funds, create an INR withdrawal, and send money to his bank account using a structured process.
              </p>
            </div>
            <VisualRail
              items={[
                { icon: <Wallet className="h-4 w-4" />, label: "USDT / USDC" },
                { icon: <ShieldCheck className="h-4 w-4" />, label: "AMOTCX" },
                { icon: <BadgeIndianRupee className="h-4 w-4" />, label: "INR" },
                { icon: <Banknote className="h-4 w-4" />, label: "Bank Account" },
              ]}
            />
          </div>
        </GuideBlock>

        <GuideBlock section={sections[1]} icon={<LayoutDashboard className="h-5 w-5" />}>
          <div className="grid gap-3 sm:grid-cols-3">
            <FeatureCard icon={<Wallet className="h-4 w-4" />} title="Balance" text="See your available wallet balance first." />
            <FeatureCard icon={<Timer className="h-4 w-4" />} title="Recent activity" text="Review the latest deposits, orders, and status changes." />
            <FeatureCard icon={<RefreshCw className="h-4 w-4" />} title="Quick actions" text="Deposit, withdraw, or set SWP without searching." />
          </div>
        </GuideBlock>

        <GuideBlock section={sections[2]} icon={<Wallet className="h-5 w-5" />}>
          <Timeline
            items={[
              ["Choose Network", "Pick TRC20, BEP20, ERC20, Solana, or Base USDC where available."],
              ["Choose Method", "Use instant deposit when your connected wallet is ready, or manual deposit with transaction hash."],
              ["Deposit", "Send the supported asset to the shown address or complete the wallet transaction."],
              ["Verification", "AMOTCX checks the transaction on-chain."],
              ["Funds Added", "Verified funds become available in your wallet balance."],
            ]}
          />
        </GuideBlock>

        <GuideBlock section={sections[3]} icon={<BadgeIndianRupee className="h-5 w-5" />}>
          <Timeline
            items={[
              ["Wallet Balance", "Your withdrawal starts from verified wallet funds."],
              ["Create Withdrawal", "Enter INR amount and choose a payout destination."],
              ["Verification", "AMOTCX records a wallet-funded order."],
              ["Processing", "Admin sends INR to your saved destination."],
              ["Bank Transfer", "The order is completed after payout is confirmed."],
            ]}
          />
        </GuideBlock>

        <GuideBlock section={sections[4]} icon={<Repeat2 className="h-5 w-5" />}>
          <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/38">
                Example plan
              </p>
              <p className="mt-3 text-3xl font-bold tracking-[-0.04em] text-sidebar-foreground">₹50,000</p>
              <p className="mt-1 text-sm text-sidebar-foreground/55">5th of every month</p>
              <SimpleFlow className="mt-4" items={["Wallet", "AMOTCX", "Bank Account"]} />
            </div>
            <div className="grid gap-2">
              <StatusExplain status="Active" text="Plan is ready and will run on its date." tone="green" />
              <StatusExplain status="Paused" text="Plan is stopped temporarily. Resume anytime." tone="amber" />
              <StatusExplain status="Cancelled" text="Plan is deleted and no future orders are created." tone="red" />
              <StatusExplain status="Failed" text="Execution could not run, usually because balance was insufficient." tone="slate" />
              <p className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-4 py-3 text-xs leading-5 text-sidebar-foreground/55">
                SWP withdrawals only create orders when sufficient wallet balance exists.
              </p>
            </div>
          </div>
        </GuideBlock>

        <GuideBlock section={sections[5]} icon={<CheckCircle2 className="h-5 w-5" />}>
          <VisualRail
            items={[
              { icon: <Timer className="h-4 w-4" />, label: "Awaiting Verification" },
              { icon: <UserCheck className="h-4 w-4" />, label: "Verified" },
              { icon: <RefreshCw className="h-4 w-4" />, label: "Processing" },
              { icon: <CheckCircle2 className="h-4 w-4" />, label: "Completed" },
            ]}
          />
        </GuideBlock>

        <GuideBlock section={sections[6]} icon={<CreditCard className="h-5 w-5" />}>
          <div className="grid gap-3 sm:grid-cols-3">
            <FeatureCard icon={<Banknote className="h-4 w-4" />} title="Bank Accounts" text="Used for direct bank transfer payouts." />
            <FeatureCard icon={<Smartphone className="h-4 w-4" />} title="UPI IDs" text="Used for UPI payouts where supported." />
            <FeatureCard icon={<CreditCard className="h-4 w-4" />} title="Destinations" text="Saved methods are selected during Withdraw and SWP." />
          </div>
        </GuideBlock>

        <GuideBlock section={sections[7]} icon={<Gift className="h-5 w-5" />}>
          <VisualRail
            items={[
              { icon: <Gift className="h-4 w-4" />, label: "Invite" },
              { icon: <UserCheck className="h-4 w-4" />, label: "Referral Joins" },
              { icon: <Wallet className="h-4 w-4" />, label: "Reward Earned" },
            ]}
          />
        </GuideBlock>

        <GuideBlock section={sections[8]} icon={<Headphones className="h-5 w-5" />}>
          <div className="grid gap-3">
            {[
              ["Deposit issues", "Share network, amount, and transaction hash so support can verify quickly."],
              ["Withdrawal issues", "Share order reference and payout destination details."],
              ["SWP issues", "Share plan amount, date, and the execution shown in history."],
              ["Response time", "Most support conversations begin on Telegram or WhatsApp. Complex reviews may take longer."],
            ].map(([title, text]) => (
              <details key={title} className="hiw-details rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-sidebar-foreground">
                  {title}
                  <ArrowDown className="hiw-chevron h-4 w-4 shrink-0 text-sidebar-foreground/38 transition-transform duration-200" />
                </summary>
                <p className="mt-2 text-sm leading-6 text-sidebar-foreground/55">{text}</p>
              </details>
            ))}
          </div>
        </GuideBlock>

        <GuideBlock section={sections[9]} icon={<LockKeyhole className="h-5 w-5" />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <FeatureCard icon={<LockKeyhole className="h-4 w-4" />} title="Account protection" text="Keep your login, email, and wallet access private." />
            <FeatureCard icon={<UserCheck className="h-4 w-4" />} title="Verification systems" text="Deposits and payout actions are recorded before movement." />
            <FeatureCard icon={<ShieldCheck className="h-4 w-4" />} title="Fraud prevention" text="Suspicious or mismatched activity may be reviewed before processing." />
            <FeatureCard icon={<CheckCircle2 className="h-4 w-4" />} title="Safe practices" text="Confirm network, amount, destination, and order status before acting." />
          </div>
        </GuideBlock>
      </main>
    </div>
  );
}

function GuideBlock({
  section,
  icon,
  children,
}: {
  section: GuideSection;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      id={section.id}
      className="hiw-section border-t editorial-rule py-8 sm:py-10"
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.2, ease: EASE }}
    >
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] text-sidebar-primary">
          {icon}
        </span>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/38">{section.eyebrow}</p>
          <h2 className="mt-1 font-display text-xl font-semibold tracking-[-0.03em] text-sidebar-foreground sm:text-2xl">{section.title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-sidebar-foreground/56">{section.intro}</p>
        </div>
      </div>
      {children}
    </motion.section>
  );
}

function SimpleFlow({ items, className }: { items: string[]; className?: string }) {
  return (
    <div className={cn("grid gap-2", className)}>
      {items.map((item, index) => (
        <div key={item}>
          <div className={flowItemClass}>{item}</div>
          {index < items.length - 1 && (
            <div className="flex justify-center py-1 text-sidebar-foreground/35">
              <ArrowDown className="h-4 w-4" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function VisualRail({ items }: { items: Array<{ icon: React.ReactNode; label: string }> }) {
  return (
    <div
      className="grid gap-3 sm:grid-flow-col sm:auto-cols-fr"
    >
      {items.map((item, index) => (
        <div key={item.label} className="relative">
          <div className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
            <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary/10 text-sidebar-primary">
              {item.icon}
            </span>
            <p className="text-sm font-semibold text-sidebar-foreground">{item.label}</p>
          </div>
          {index < items.length - 1 && (
            <div className="hidden sm:block absolute left-[calc(100%-6px)] top-1/2 h-px w-3 bg-[var(--dashboard-panel-border)]" />
          )}
        </div>
      ))}
    </div>
  );
}

function Timeline({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="space-y-0">
      {items.map(([title, text], index) => (
        <div key={title} className="grid grid-cols-[24px_1fr] gap-3">
          <div className="relative flex justify-center">
            <span className="mt-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-sidebar-primary text-[10px] font-bold text-white dark:text-[#06120c]">
              {index + 1}
            </span>
            {index < items.length - 1 && <span className="absolute bottom-0 top-8 w-px bg-[var(--dashboard-panel-border)]" />}
          </div>
          <div className="pb-5">
            <p className="text-sm font-semibold text-sidebar-foreground">{title}</p>
            <p className="mt-1 text-sm leading-6 text-sidebar-foreground/55">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function FeatureCard({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-4">
      <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary/10 text-sidebar-primary">{icon}</span>
      <p className="text-sm font-semibold text-sidebar-foreground">{title}</p>
      <p className="mt-1 text-sm leading-6 text-sidebar-foreground/55">{text}</p>
    </div>
  );
}

function StatusExplain({
  status,
  text,
  tone,
}: {
  status: string;
  text: string;
  tone: "green" | "amber" | "red" | "slate";
}) {
  const toneClass = {
    green: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    amber: "bg-amber-500/10 text-amber-600 border-amber-500/20",
    red: "bg-red-500/10 text-red-600 border-red-500/20",
    slate: "bg-slate-500/10 text-slate-500 border-slate-500/20",
  }[tone];

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-chip-bg)] p-3">
      <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", toneClass)}>{status}</span>
      <p className="text-sm leading-6 text-sidebar-foreground/58">{text}</p>
    </div>
  );
}
