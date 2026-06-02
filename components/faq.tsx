"use client";

/**
 * FAQ stays client-side for accordion state only.
 * Removed Framer Motion height animations — layout thrashing from animating height:auto is expensive;
 * simple conditional render + CSS max-height transition on answer keeps the interaction lightweight.
 */
import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    question: "How are rates calculated?",
    answer:
      "The app uses the current global USD/INR market rate and adds a fixed ₹1 spread. For example, if live USD/INR is ₹90.40, your USDT to INR rate is ₹91.40."
  },
  {
    question: "How long do payouts take?",
    answer:
      "Most payouts are completed within 30 minutes after blockchain confirmation. For larger amounts (above 5L INR), processing may take up to 2 hours due to additional verification.",
  },
  {
    question: "Which networks are supported?",
    answer:
      "We support TRC20 (Tron), BEP20 (Binance Smart Chain), ERC20 (Ethereum), and SOL (Solana) networks. There is no transaction fee from our side; only use round figures for a smoother settlement experience.",
  },
  {
    question: "Is manual verification required?",
    answer:
      "Yes, every transaction is manually verified by our team after blockchain confirmation. This ensures security and protects both parties from fraudulent transactions.",
  },
  {
    question: "What happens after sending USDT?",
    answer:
      "After sending USDT, upload your transaction hash and screenshot. Our team verifies the blockchain transaction, and once confirmed, INR is transferred to your bank account.",
  },
  {
    question: "How can I contact support?",
    answer:
      "You can reach our support team 24/7 via Telegram or WhatsApp. We typically respond within 5 minutes during business hours and within 30 minutes during off-hours.",
  },
  {
    question: "How do referral rewards work?",
    answer:
      "Referral rewards are based on successful settlement volume. Once your available rewards reach $22 equivalent, you can claim them directly into your AMOTCX wallet as USDT balance and use that balance for future sell orders.",
  },
  {
    question: "What is the minimum transaction size?",
    answer:
      "UPI orders start from ₹3,000. CDM cash deposit and bank transfer orders require a minimum of ₹10,000. There is no maximum limit, but transactions above 10L INR may require additional KYC verification.",
  },
  {
    question: "What if blockchain confirmation is delayed?",
    answer:
      "Network congestion can sometimes cause delays. If your transaction is pending for more than 30 minutes, please contact support with your TX hash. We monitor all pending transactions.",
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8 bg-secondary/30">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-foreground">
            Frequently Asked Questions
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Everything you need to know about our service
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, index) => {
            const open = openIndex === index;
            return (
              <div
                key={index}
                className="glass rounded-2xl border border-border/50 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(open ? null : index)}
                  className="w-full flex items-center justify-between p-6 text-left hover:bg-secondary/50 transition-colors"
                >
                  <span className="font-medium text-foreground pr-4">{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-muted-foreground flex-shrink-0 transition-transform duration-200 ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                    open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden min-h-0">
                    <div className="px-6 pb-6 text-muted-foreground leading-relaxed">
                      {faq.answer}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
