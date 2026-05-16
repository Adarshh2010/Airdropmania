/** Server component — dropped Framer Motion staggered viewport reveals. */
import { Star, Quote, BadgeCheck } from "lucide-react";

const reviews = [
  {
    name: "Rajesh K.",
    location: "Mumbai",
    rating: 5,
    text: "Been using Airdrop Mania for 6 months now. Settlement is always on time, usually within 20 minutes. The rates are competitive and support is very responsive on Telegram.",
    amount: "\u20B92.5L+ converted",
  },
  {
    name: "Priya S.",
    location: "Bangalore",
    rating: 5,
    text: "Finally found a reliable OTC service. No hidden fees, transparent process. I appreciate that they verify everything manually - makes me feel secure about my funds.",
    amount: "\u20B91.8L+ converted",
  },
  {
    name: "Amit D.",
    location: "Delhi",
    rating: 5,
    text: "Quick and professional. Had an issue with my first transaction and their support team resolved it within an hour. Now I&apos;m a regular customer.",
    amount: "\u20B94L+ converted",
  },
  {
    name: "Sneha R.",
    location: "Hyderabad",
    rating: 5,
    text: "The calculator feature is great - I know exactly what I&apos;ll receive before sending USDT. No surprises. Highly recommend for anyone looking for a trustworthy service.",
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
                  <div className="relative w-12 h-12 rounded-full bg-gradient-to-br from-accent/20 to-blue-100 flex items-center justify-center ring-4 ring-white shadow-sm">
                    <span className="font-semibold text-accent">{review.name.charAt(0)}</span>
                    <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-accent ring-2 ring-white">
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
