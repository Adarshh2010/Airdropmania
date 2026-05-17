"use client";

import { useState } from "react";
import {
  MessageCircle,
  Phone,
  Mail,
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

const faqs = [
  {
    question: "How long do settlements take?",
    answer:
      "Most settlements are completed within 30 minutes after blockchain confirmation.",
  },
  {
    question: "What if my transaction is stuck?",
    answer:
      "Contact support with your TX hash. We monitor all pending transactions and will assist you.",
  },
  {
    question: "Can I cancel an order?",
    answer:
      "Orders can be cancelled before USDT is sent. Once sent, the transaction will proceed.",
  },
];

export default function SupportPage() {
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

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-serif font-semibold text-sidebar-foreground">
          Support Center
        </h1>
        <p className="text-sidebar-foreground/60 mt-1">
          Get help with your account or transactions
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Contact Options */}
        <div className="lg:col-span-1 space-y-4">
          <div
          >
            <h2 className="text-lg font-semibold text-sidebar-foreground mb-4">
              Quick Contact
            </h2>

            <Link
              href="https://web.telegram.org/k/#@Hanuman_2010"
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <div className="dashboard-card rounded-2xl p-6 transition-all hover:-translate-y-0.5 group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center">
                    <MessageCircle className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sidebar-foreground">
                      Telegram
                    </p>
                    <p className="text-sm text-sidebar-foreground/60">
                      Fastest response
                    </p>
                  </div>
                  <ExternalLink className="w-5 h-5 text-sidebar-foreground/40 group-hover:text-sidebar-primary transition-colors" />
                </div>
              </div>
            </Link>

            <Link
              href="https://wa.me/9289835833"
              target="_blank"
              rel="noopener noreferrer"
              className="block mt-4"
            >
              <div className="dashboard-card rounded-2xl p-6 transition-all hover:-translate-y-0.5 group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center">
                    <Phone className="w-6 h-6 text-emerald-700" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sidebar-foreground">
                      WhatsApp
                    </p>
                    <p className="text-sm text-sidebar-foreground/60">
                      24/7 available
                    </p>
                  </div>
                  <ExternalLink className="w-5 h-5 text-sidebar-foreground/40 group-hover:text-sidebar-primary transition-colors" />
                </div>
              </div>
            </Link>

            <div className="dashboard-card rounded-2xl p-6 mt-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-sidebar-accent flex items-center justify-center">
                  <Mail className="w-6 h-6 text-sidebar-foreground/60" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-sidebar-foreground">Email</p>
                  <p className="text-sm text-sidebar-primary">
                    support@airdropmania.com
                  </p>
                </div>
              </div>
            </div>

            <div className="dashboard-card rounded-2xl p-6 mt-4">
              <div className="flex items-center gap-3 text-sidebar-foreground/60">
                <Clock className="w-5 h-5" />
                <div>
                  <p className="text-sm">Response Time</p>
                  <p className="text-sidebar-foreground font-medium">
                    {`< 5 mins`} during business hours
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form & FAQ */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Form */}
          <div
            className="dashboard-card rounded-2xl p-6"
          >
            <h2 className="text-lg font-semibold text-sidebar-foreground mb-6">
              Submit a Ticket
            </h2>

            {isSubmitted ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                  <Send className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="text-lg font-semibold text-sidebar-foreground mb-2">
                  Ticket Submitted!
                </h3>
                <p className="text-sidebar-foreground/60 mb-6">
                  We'll get back to you within 24 hours.
                </p>
                <Button
                  onClick={() => {
                    setIsSubmitted(false);
                    setFormData({ subject: "", orderId: "", message: "" });
                  }}
                  variant="outline"
                  className="border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
                >
                  Submit Another Ticket
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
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
                    placeholder="Describe your issue in detail..."
                    className="mt-2 bg-white border-sidebar-border text-sidebar-foreground resize-none"
                    rows={5}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 border-2 border-sidebar-primary-foreground/30 border-t-sidebar-primary-foreground rounded-full animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Submit Ticket
                    </>
                  )}
                </Button>
              </form>
            )}
          </div>

          {/* FAQ */}
          <div
            className="dashboard-card rounded-2xl p-6"
          >
            <h2 className="text-lg font-semibold text-sidebar-foreground mb-6 flex items-center gap-2">
              <HelpCircle className="w-5 h-5" />
              Common Questions
            </h2>

            <div className="space-y-4">
              {faqs.map((faq, index) => (
                <div
                  key={index}
                  className="p-4 rounded-xl bg-sidebar-accent border border-sidebar-border"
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

            <Link href="/#faq">
              <Button
                variant="outline"
                className="w-full mt-4 border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent"
              >
                View All FAQs
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
