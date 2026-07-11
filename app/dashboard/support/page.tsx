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
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Link from "next/link";
import { SUPPORT_EMAIL, TELEGRAM_SUPPORT_URL, WHATSAPP_SUPPORT_URL } from "@/lib/support-links";
import { marketingUrl } from "@/lib/domain";
import { DashboardSuccessPanel } from "@/components/dashboard/premium-states";

const faqs = [
  {
    question: "Where can I track my withdrawal?",
    answer:
      "Use Transactions for live status, payout method, and review history.",
  },
  {
    question: "What if my deposit is not credited?",
    answer:
      "Send the TX hash and selected network. Support will check blockchain verification and wallet credit status.",
  },
  {
    question: "Can I change payout details after submitting?",
    answer:
      "Contact support before settlement starts. Include the order reference.",
  },
];

export default function SupportPage() {
  const prefersReducedMotion = useReducedMotion();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    subject: "",
    orderId: "",
    message: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: "93a51343-5fde-4390-8c58-412a89b40acb",
          subject: formData.subject,
          email: formData.email,
          order_id: formData.orderId,
          message: formData.message,
          from_name: "AMOTCX Support Portal",
        }),
      });

      if (response.ok) {
        setIsSubmitted(true);
      } else {
        console.error("Form submission failed");
      }
    } catch (error) {
      console.error("Error submitting form", error);
    } finally {
      setIsSubmitting(false);
    }
  };
  const reveal = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 14 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.24 },
      };

  return (
    <div className="dashboard-page">
      <div className="dashboard-page-inner">
        <motion.div {...reveal} className="dashboard-page-header">
          <div className="min-w-0">
            <h1 className="dashboard-page-title">Support</h1>
            <p className="dashboard-page-subtitle">
              Help for deposits, withdrawals, and account review.
            </p>
          </div>
        </motion.div>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        {/* Contact Options */}
        <div className="lg:col-span-1 space-y-4">
          <motion.div {...reveal}>
            <h2 className="dashboard-section-title mb-3 sm:mb-4">
              Contact
            </h2>

            <Link
              href={TELEGRAM_SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <div className="dashboard-card premium-row group rounded-[1.35rem] p-4 sm:p-5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center dark:bg-blue-500/10">
                    <MessageCircle className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sidebar-foreground">
                      Telegram
                    </p>
                    <p className="text-sm text-sidebar-foreground/60">
                      Best for active deposit or payout issues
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
              <div className="dashboard-card premium-row group rounded-[1.35rem] p-4 sm:p-5">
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
              <div className="dashboard-card premium-row group rounded-[1.35rem] p-4 sm:p-5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center dark:bg-emerald-500/10">
                    <Phone className="w-6 h-6 text-emerald-700" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sidebar-foreground">
                      WhatsApp
                    </p>
                    <p className="text-sm text-sidebar-foreground/60">
                      Deposit, withdrawal, and account help
                    </p>
                  </div>
                  <ExternalLink className="w-5 h-5 text-sidebar-foreground/40 group-hover:text-sidebar-primary transition-colors" />
                </div>
              </div>
            </Link>

            <div className="dashboard-card mt-4 rounded-[1.35rem] p-4 sm:p-5">
              <div className="flex items-center gap-3 text-sidebar-foreground/60">
                <Clock className="w-5 h-5" />
                <div>
                  <p className="text-sm">Response time</p>
                  <p className="text-sidebar-foreground font-medium">
                    Active deposits and withdrawals are prioritized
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
            <h2 className="dashboard-section-title mb-5 sm:mb-6">
              Send support request
            </h2>

            <AnimatePresence mode="wait">
              {isSubmitted ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <DashboardSuccessPanel
                  title="Request sent"
                  description="Support will review it and reply soon."
                  actionLabel="New request"
                  onAction={() => {
                    setIsSubmitted(false);
                    setFormData({ email: "", subject: "", orderId: "", message: "" });
                  }}
                />
              </motion.div>
            ) : (
              <motion.form
                key="form"
                onSubmit={handleSubmit}
                className="space-y-4"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <div>
                  <Label className="dashboard-label">Email address</Label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    placeholder="Where should we reply?"
                    className="dashboard-field mt-2"
                    required
                  />
                </div>

                <div>
                  <Label className="dashboard-label">Subject</Label>
                  <Input
                    value={formData.subject}
                    onChange={(e) =>
                      setFormData({ ...formData, subject: e.target.value })
                    }
                    placeholder="Deposit, withdrawal, wallet, or account"
                    className="dashboard-field mt-2"
                    required
                  />
                </div>

                <div>
                  <Label className="dashboard-label">
                    Order or TX reference (optional)
                  </Label>
                  <Input
                    value={formData.orderId}
                    onChange={(e) =>
                      setFormData({ ...formData, orderId: e.target.value })
                    }
                    placeholder="e.g., TXN-2024-001"
                    className="dashboard-field mt-2"
                  />
                </div>

                <div>
                  <Label className="dashboard-label">Message</Label>
                  <Textarea
                    value={formData.message}
                    onChange={(e) =>
                      setFormData({ ...formData, message: e.target.value })
                    }
                    placeholder="Share what happened and what you expected."
                    className="dashboard-field mt-2 resize-none"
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
                      Send request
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
            <h2 className="dashboard-section-title mb-5 sm:mb-6">
              <HelpCircle className="w-5 h-5" />
              Questions
            </h2>

            <div className="space-y-3 sm:space-y-4">
              {faqs.map((faq, index) => (
                <details
                  key={index}
                  className="group rounded-2xl border border-sidebar-border bg-sidebar-accent p-4"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-sidebar-foreground">
                    {faq.question}
                    <ChevronDown className="h-4 w-4 shrink-0 text-sidebar-foreground/45 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-sidebar-foreground/60">
                    {faq.answer}
                  </p>
                </details>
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
    </div>
  );
}
