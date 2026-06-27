"use client";

import { useState } from "react";
import { ChevronDown, CircleHelp, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

const faqs = [
  {
    question: "How are rates calculated?",
    answer:
      "The current USDT/INR rate is shown before you create an order. You can see the exact INR value before confirming.",
  },
  {
    question: "How long do payouts take?",
    answer:
      "Most payouts complete after blockchain confirmation and AMOTCX review. Larger transfers may take longer for verification.",
  },
  {
    question: "What are the tax and freeze policies?",
    answer:
      "AMOTCX does not add extra taxes on trades. Users only need to handle their own income tax obligations, if applicable. Our CDM process is highly secure, and in the unlikely event of an account freeze related to our transaction, AMOTCX provides a 100% refund guarantee.",
  },
  {
    question: "Which networks are supported?",
    answer:
      "AMOTCX supports TRC20, BEP20, ERC20, Solana, and Base USDC where available. Use the network shown in the order flow.",
  },
  {
    question: "Is manual verification required?",
    answer:
      "Yes. AMOTCX checks confirmations before completing settlement so the payout process stays safer and traceable.",
  },
  {
    question: "How can I contact support?",
    answer:
      "Use Support from the app or the public contact links. The team helps with deposits, withdrawals, SWP, and account issues.",
  },
  {
    question: "How do referral rewards work?",
    answer:
      "Rewards are based on completed settlement activity. Eligible rewards can be claimed to your AMOTCX wallet.",
  },
  {
    question: "What is the minimum transaction size?",
    answer:
      "UPI orders start from ₹3,000. CDM and bank transfer orders start from ₹10,000. Larger orders may need extra verification.",
  },
];

const primaryFaqs = faqs.slice(0, 4);
const secondaryFaqs = faqs.slice(4);

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [showMore, setShowMore] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const visibleFaqs = showMore ? faqs : primaryFaqs;

  return (
    <section className="border-b editorial-rule bg-background px-4 py-16 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-sidebar-primary">
            <CircleHelp className="h-4 w-4 text-accent" />
            Quick answers
          </div>
          <h2 className="font-display text-3xl font-semibold tracking-[-0.035em] text-foreground sm:text-5xl">
            Questions, without the noise.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            The important details are short, direct, and easy to check before you move funds.
          </p>
        </div>

        <div className="space-y-3">
          {visibleFaqs.map((faq, index) => {
            const open = openIndex === index;
            return (
              <div
                key={faq.question}
                className="overflow-hidden border-t editorial-rule"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(open ? null : index)}
                  className="premium-tap flex w-full items-center justify-between gap-4 p-4 text-left sm:p-5"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent ring-1 ring-accent/15">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <span className="font-semibold leading-snug text-foreground">
                      {faq.question}
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-150 ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      key="content"
                      initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      animate={prefersReducedMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="px-4 pb-4 text-sm leading-6 text-muted-foreground sm:px-5 sm:pb-5">
                        {faq.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {secondaryFaqs.length > 0 ? (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setShowMore((value) => !value);
                setOpenIndex(null);
              }}
              className="premium-tap inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm"
            >
              {showMore ? "Show fewer" : "More questions"}
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                  showMore ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
