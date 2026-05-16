/** Server component — scroll-driven Framer whileInView removed (was client-only + main-thread work). */
import { FileText, Send, Wallet, ShieldCheck, ArrowRight } from "lucide-react";

const steps = [
  {
    step: "01",
    title: "Create Sell Order",
    description:
      "Enter the USDT amount you want to sell, select your preferred blockchain network, and add your bank details.",
    icon: FileText,
  },
  {
    step: "02",
    title: "Intitate Transaction",
    description:
      "Transfer USDT to our designated wallet address. We support TRC20, BEP20, and ERC20 networks.",
    icon: Send,
  },
  {
    step: "03",
    title: "Receive INR",
    description:
      "After blockchain verification, INR is settled directly to your bank account within 30 minutes.",
    icon: Wallet,
  },
];

export function HowItWorks() {
  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8 fintech-surface">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-white/75 px-4 py-2 text-sm text-muted-foreground ring-1 ring-border/70 shadow-sm">
            <ShieldCheck className="h-4 w-4 text-accent" />
            Three verified steps from wallet to bank
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-foreground">
            How It Works
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            A simple, transparent process designed for your peace of mind
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {steps.map((step, index) => (
            <div key={step.step} className="relative">
              <div className="premium-card rounded-3xl p-7 lg:p-8 h-full transition-all duration-300 hover:-translate-y-1 group">
                <div className="flex items-start justify-between mb-6">
                  <span className="text-6xl font-serif font-bold text-border/80 group-hover:text-accent/30 transition-colors">
                    {step.step}
                  </span>
                  <div className="w-14 h-14 rounded-2xl bg-accent/10 flex items-center justify-center ring-1 ring-accent/15 group-hover:bg-accent/20 transition-colors">
                    <step.icon className="w-7 h-7 text-accent" />
                  </div>
                </div>

                <h3 className="text-xl font-semibold text-foreground mb-3">{step.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{step.description}</p>

                {index < steps.length - 1 && (
                  <div className="hidden md:flex absolute top-1/2 -right-4 z-10 size-8 -translate-y-1/2 items-center justify-center rounded-full bg-white border border-border shadow-sm">
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
