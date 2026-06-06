import { BadgeCheck, Quote, Star } from "lucide-react";

const reviews = [
  {
    name: "Rajesh K.",
    location: "Mumbai",
    text: "Settlement is consistently on time, and the rate is clear before I send funds.",
    amount: "₹2.5L+ converted",
  },
  {
    name: "Priya S.",
    location: "Bangalore",
    text: "The process feels transparent. Manual verification makes large transfers feel safer.",
    amount: "₹1.8L+ converted",
  },
  {
    name: "Amit D.",
    location: "Delhi",
    text: "Quick and professional. Support resolved my issue without making the process stressful.",
    amount: "₹4L+ converted",
  },
  {
    name: "Sneha R.",
    location: "Hyderabad",
    text: "The calculator shows exactly what I receive before I transfer. No surprises.",
    amount: "₹75K+ converted",
  },
];

export function Reviews() {
  return (
    <section className="home-section home-section-soft home-section-divider bg-secondary/25 px-4 py-14 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-8 max-w-2xl text-center sm:mb-10">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/75 px-3.5 py-2 text-xs font-semibold text-muted-foreground ring-1 ring-border/70 shadow-sm dark:bg-white/[0.06]">
            <BadgeCheck className="h-4 w-4 text-accent" />
            Verified customer experience
          </div>
          <h2 className="font-serif text-3xl font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
            Trusted by repeat clients.
          </h2>
        </div>

        <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:gap-5">
          {reviews.map((review) => (
            <article
              key={review.name}
              className="premium-card premium-tap flex h-full flex-col rounded-[1.5rem] p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-background text-sm font-bold text-accent ring-1 ring-border/70">
                    {review.name.charAt(0)}
                    <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-accent text-white ring-2 ring-card">
                      <BadgeCheck className="h-3 w-3" />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-foreground">
                      {review.name}
                    </h3>
                    <p className="text-sm text-muted-foreground">{review.location}</p>
                  </div>
                </div>
                <Quote className="h-5 w-5 shrink-0 text-accent/40" />
              </div>

              <div className="mt-5 flex gap-1">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star
                    key={index}
                    className="h-3.5 w-3.5 fill-accent/80 text-accent/80"
                  />
                ))}
              </div>

              <p className="mt-4 flex-1 text-sm leading-6 text-muted-foreground sm:text-[0.95rem]">
                {review.text}
              </p>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/70 pt-4 text-xs font-semibold">
                <span className="text-accent">{review.amount}</span>
                <span className="text-muted-foreground">OTC client</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
