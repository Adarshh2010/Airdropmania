"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  MessageCircle,
  Mail,
  Phone,
  Send,
  Clock,
  HelpCircle,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Link from "next/link";
import { SUPPORT_EMAIL, TELEGRAM_SUPPORT_URL, WHATSAPP_SUPPORT_URL } from "@/lib/support-links";
import { marketingUrl } from "@/lib/domain";

const faqs = [
  {
    question: "How long do settlements take?",
    answer:
      "Most settle within 30 minutes after confirmation.",
  },
  {
    question: "What if my transaction is stuck?",
    answer:
      "Send your TX hash. We will check it.",
  },
  {
    question: "Can I cancel an order?",
    answer:
      "Yes, before USDT is sent.",
  },
];

export default function SupportPage() {
  const prefersReducedMotion = useReducedMotion();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    subject: "",
    orderId: "",
    message: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setIsSubmitting(false);
    setIsSubmitted(true);
  };
  const reveal = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.24 },
      };

  return (
    <div className="min-h-screen bg-[var(--dashboard-bg)] p-4 sm:p-6 lg:p-8">
      <motion.div {...reveal} className="dashboard-hero-panel mb-6 rounded-[1.75rem] p-5 sm:p-6">
        <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-sidebar-foreground">
          Support
        </h1>
        <p className="text-sidebar-foreground/60 mt-2 text-sm leading-6">
          Fast help for account and settlement issues.
        </p>
      </motion.div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Contact Options */}
        <div className="lg:col-span-1 space-y-4">
          <motion.div {...reveal}>
            <h2 className="text-lg font-semibold text-sidebar-foreground mb-4">
              Contact
            </h2>

            <Link
              href={TELEGRAM_SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <div className="dashboard-card premium-row rounded-[1.35rem] p-5 group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center dark:bg-blue-500/10">
                    <MessageCircle className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sidebar-foreground">
                      Telegram
                    </p>
                    <p className="text-sm text-sidebar-foreground/60">
                      Fastest
                    </p>
                  </div>
                  <ExternalLink className="w-5 h-5 text-sidebar-foreground/40 group-hover:text-sidebar-primary transition-colors" />
                </div>
              </div>
            </Link>

            <Link
              href={`mailto:${SUPPORT_EMAIL}`}
              className="block mt-4"
            >
              <div className="dashboard-card premium-row rounded-[1.35rem] p-5 group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center dark:bg-white/10">
                    <Mail className="w-6 h-6 text-sidebar-foreground/70" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sidebar-foreground">
                      Email
                    </p>
                    <p className="truncate text-sm text-sidebar-foreground/60">
                      {SUPPORT_EMAIL}
                    </p>
                  </div>
                  <ExternalLink className="w-5 h-5 text-sidebar-foreground/40 group-hover:text-sidebar-primary transition-colors" />
                </div>
              </div>
            </Link>

            <Link
              href={WHATSAPP_SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block mt-4"
            >
              <div className="dashboard-card premium-row rounded-[1.35rem] p-5 group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center dark:bg-emerald-500/10">
                    <Phone className="w-6 h-6 text-emerald-700" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sidebar-foreground">
                      WhatsApp
                    </p>
                    <p className="text-sm text-sidebar-foreground/60">
                      24/7
                    </p>
                  </div>
                  <ExternalLink className="w-5 h-5 text-sidebar-foreground/40 group-hover:text-sidebar-primary transition-colors" />
                </div>
              </div>
            </Link>

            <div className="dashboard-card rounded-[1.35rem] p-5 mt-4">
              <div className="flex items-center gap-3 text-sidebar-foreground/60">
                <Clock className="w-5 h-5" />
                <div>
                  <p className="text-sm">Response time</p>
                  <p className="text-sidebar-foreground font-medium">
                    {`< 5 mins`}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Contact Form & FAQ */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Form */}
          <motion.div
            {...reveal}
            className="dashboard-card rounded-[1.5rem] p-5 sm:p-6"
          >
            <h2 className="text-lg font-semibold text-sidebar-foreground mb-6">
              Submit ticket
            </h2>

            <AnimatePresence mode="wait">
              {isSubmitted ? (
              <motion.div
                key="success"
                className="text-center py-8"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                  <Send className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="text-lg font-semibold text-sidebar-foreground mb-2">
                  Ticket sent
                </h3>
                <p className="text-sidebar-foreground/60 mb-6">
                  We will reply soon.
                </p>
                <Button
                  onClick={() => {
                    setIsSubmitted(false);
                    setFormData({ subject: "", orderId: "", message: "" });
                  }}
                  variant="outline"
                  className="min-h-11 rounded-xl border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
                >
                  New ticket
                </Button>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                onSubmit={handleSubmit}
                className="space-y-4"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <div>
                  <Label className="text-sidebar-foreground">Subject</Label>
                  <Input
                    value={formData.subject}
                    onChange={(e) =>
                      setFormData({ ...formData, subject: e.target.value })
                    }
                    placeholder="What do you need help with?"
                    className="mt-2 bg-white border-sidebar-border text-sidebar-foreground"
                    required
                  />
                </div>

                <div>
                  <Label className="text-sidebar-foreground">
                    Order ID (Optional)
                  </Label>
                  <Input
                    value={formData.orderId}
                    onChange={(e) =>
                      setFormData({ ...formData, orderId: e.target.value })
                    }
                    placeholder="e.g., TXN-2024-001"
                    className="mt-2 bg-white border-sidebar-border text-sidebar-foreground"
                  />
                </div>

                <div>
                  <Label className="text-sidebar-foreground">Message</Label>
                  <Textarea
                    value={formData.message}
                    onChange={(e) =>
                      setFormData({ ...formData, message: e.target.value })
                    }
                    placeholder="Tell us what happened."
                    className="mt-2 bg-white border-sidebar-border text-sidebar-foreground resize-none"
                    rows={5}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-12 w-full rounded-xl bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 border-2 border-sidebar-primary-foreground/30 border-t-sidebar-primary-foreground rounded-full animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Send
                    </>
                  )}
                </Button>
              </motion.form>
            )}
            </AnimatePresence>
          </motion.div>

          {/* FAQ */}
          <motion.div
            {...reveal}
            className="dashboard-card rounded-[1.5rem] p-5 sm:p-6"
          >
            <h2 className="text-lg font-semibold text-sidebar-foreground mb-6 flex items-center gap-2">
              <HelpCircle className="w-5 h-5" />
              Questions
            </h2>

            <div className="space-y-4">
              {faqs.map((faq, index) => (
                <div
                  key={index}
                  className="premium-row p-4 rounded-2xl bg-sidebar-accent border border-sidebar-border"
                >
                  <p className="font-medium text-sidebar-foreground mb-2">
                    {faq.question}
                  </p>
                  <p className="text-sm text-sidebar-foreground/60">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>

            <Link href={marketingUrl("/#faq")}>
              <Button
                variant="outline"
                className="w-full mt-4 border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
              >
                View all
              </Button>
            </Link>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
