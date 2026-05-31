/** Server component — dropped Framer Motion staggered viewport reveals. */
import { Star, Quote, BadgeCheck } from "lucide-react";

const reviews = [
  {
    name: "Rajesh K.",
    location: "Mumbai",
    tone: "from-emerald-200 via-slate-100 to-emerald-900/45",
    rating: 5,
    text: "Been using Airdrop Mania for 6 months now. Settlement is always on time, usually within 20 minutes. The rates are competitive and support is very responsive on Telegram.",
    amount: "\u20B92.5L+ converted",
  },
  {
    name: "Priya S.",
    location: "Bangalore",
    tone: "from-emerald-100 via-white to-emerald-800/45",
    rating: 5,
    text: "Finally found a reliable OTC service. No hidden fees, transparent process. I appreciate that they verify everything manually - makes me feel secure about my funds.",
    amount: "\u20B91.8L+ converted",
  },
  {
    name: "Amit D.",
    location: "Delhi",
    tone: "from-amber-100 via-slate-50 to-emerald-800/45",
    rating: 5,
    text: "Quick and professional. Support team resolved issues within an hour. Now I'm a regular customer.",
    amount: "\u20B94L+ converted",
  },
  {
    name: "Sneha R.",
    location: "Hyderabad",
    tone: "from-sky-100 via-white to-emerald-900/45",
    rating: 5,
    text: "The calculator feature is great - I know exactly what I receive before sending USDT. No surprises. Highly recommend for anyone looking for a trustworthy service.",
    amount: "\u20B975K+ converted",
  },
];

export function Reviews() {
  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8 fintech-surface">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full bg-white/75 px-4 py-2 text-sm text-muted-foreground ring-1 ring-border/70 shadow-sm">
            <BadgeCheck className="h-4 w-4 text-accent" />
            Verified customer experience
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-foreground">
            What Our Clients Say
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Trusted by hundreds of clients across India
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {reviews.map((review) => (
            <div
              key={review.name}
              className="premium-card rounded-2xl p-6 lg:p-8 transition-all duration-300 hover:-translate-y-1"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="relative grid h-14 w-14 place-items-center rounded-full bg-white/85 p-1 shadow-[0_16px_36px_rgba(0,0,0,0.16)] ring-1 ring-white/70 dark:bg-white/10 dark:ring-white/15">
                    <div className={`absolute inset-1 rounded-full bg-gradient-to-br ${review.tone}`} />
                    <div className="absolute inset-1 rounded-full bg-[radial-gradient(circle_at_32%_24%,rgba(255,255,255,0.95),rgba(255,255,255,0.22)_38%,rgba(255,255,255,0)_62%)]" />
                    <span className="relative text-base font-semibold text-accent drop-shadow-sm">
                      {review.name.charAt(0)}
                    </span>
                    <span className="absolute -bottom-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full bg-accent shadow-sm ring-2 ring-background">
                      <BadgeCheck className="h-2.5 w-2.5 text-white" />
                    </span>
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground">{review.name}</h4>
                    <p className="text-sm text-muted-foreground">{review.location}</p>
                  </div>
                </div>
                <div className="rounded-full bg-accent/10 p-2">
                  <Quote className="w-6 h-6 text-accent/45" />
                </div>
              </div>

              <div className="flex gap-1 mb-4">
                {Array.from({ length: review.rating }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-accent text-accent" />
                ))}
              </div>

              <p className="text-muted-foreground leading-relaxed mb-4">{review.text}</p>

              <div className="pt-4 border-t border-border/70 flex items-center justify-between">
                <span className="text-sm font-medium text-accent">{review.amount}</span>
                <span className="text-xs text-muted-foreground">OTC client</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
