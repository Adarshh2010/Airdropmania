/** Server component — removed Framer Motion per-card viewport animations. */
import { Smartphone, Building, Zap, Clock, Banknote, BadgeIndianRupee } from "lucide-react";

const paymentMethods = [
  {
    name: "CDM Cash Deposit",
    description: "Bank Name · Account Name · Account Number · IFSC",
    icon: Banknote,
    speed: "Recommended",
    recommended: true,
  },
  {
    name: "UPI",
    description: "Instant payments via any UPI app",
    icon: Smartphone,
    speed: "Instant",
  },
  {
    name: "Bank Transfer",
    description: "Direct transfer to your bank account",
    icon: Building,
    speed: "15-30 mins",
  },
  {
    name: "NEFT",
    description: "National Electronic Funds Transfer",
    icon: Zap,
    speed: "Within 2 hours",
  },
  {
    name: "IMPS",
    description: "Immediate Payment Service",
    icon: Clock,
    speed: "Instant",
  },
];

export function PaymentMethods() {
  return (
    <section className="mobile-scroll-reveal py-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-white/75 px-4 py-2 text-sm text-muted-foreground ring-1 ring-border/70 shadow-sm">
            <BadgeIndianRupee className="h-4 w-4 text-accent" />
            Flexible INR rails
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-foreground">
            Payment Methods
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Multiple options to receive your INR
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {paymentMethods.map((method) => (
            <div
              key={method.name}
              className={`premium-card rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1 text-center group ${
                method.recommended ? "ring-2 ring-accent/25" : ""
              }`}
            >
              {method.recommended && (
                <span className="mb-3 inline-flex rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent ring-1 ring-accent/15">
                  Recommended
                </span>
              )}
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-accent/10 flex items-center justify-center ring-1 ring-accent/15 group-hover:bg-accent/20 transition-colors">
                <method.icon className="w-7 h-7 text-accent" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">{method.name}</h3>
              <p className="text-sm text-muted-foreground mb-3">{method.description}</p>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-medium ring-1 ring-accent/15">
                {method.speed}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
