"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, Mail, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { BrandWordmark } from "@/components/brand-wordmark";
import { sendPasswordResetEmail } from "@/lib/auth";
import { MARKETING_BASE_URL } from "@/lib/domain";

const ease = [0.22, 1, 0.36, 1] as const;
const successMessage =
  "If an account exists, a password reset link has been sent to the provided email address.";

function AuthBackground() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 mesh-bg" />
      <div
        className="absolute inset-0 opacity-[0.04] dark:opacity-[0.06]"
        style={{
          backgroundImage: `
            linear-gradient(oklch(0.35 0.05 60) 1px, transparent 1px),
            linear-gradient(90deg, oklch(0.35 0.05 60) 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="h-[680px] w-[680px] rounded-full bg-[#5142f4]/20 blur-[120px] dark:bg-[#5142f4]/30" />
      </div>
      <div className="absolute -top-32 -left-32 h-[460px] w-[460px] rounded-full bg-emerald-400/12 blur-[90px]" />
      <div className="absolute -bottom-40 -right-36 h-[560px] w-[560px] rounded-full bg-[#5142f4]/14 blur-[96px]" />
    </div>
  );
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      await sendPasswordResetEmail(email.trim());
    } finally {
      setSubmitted(true);
      setLoading(false);
    }
  };

  return (
    <motion.main
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45, ease }}
      className="relative flex min-h-screen items-center justify-center px-4 py-8"
    >
      <AuthBackground />

      <Link
        href={MARKETING_BASE_URL}
        className="fixed left-5 top-5 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-2 text-xs font-semibold text-muted-foreground shadow-sm ring-1 ring-border/50 backdrop-blur-md transition-colors hover:text-foreground dark:bg-white/10"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease }}
        className="w-full max-w-[430px]"
      >
        <div className="overflow-hidden rounded-3xl border border-white/60 bg-white/85 shadow-[0_32px_80px_-20px_rgba(81,66,244,0.25),0_0_0_1px_rgba(81,66,244,0.08)] backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#0f0e1a]/85 dark:shadow-[0_32px_80px_-20px_rgba(81,66,244,0.4),0_0_0_1px_rgba(81,66,244,0.15)]">
          <div className="h-[3px] w-full bg-gradient-to-r from-[#5142f4] via-[#7c6ff7] to-[#5142f4]" />

          <div className="px-7 pb-8 pt-8 sm:px-8">
            <div className="mb-8 flex items-center gap-2.5">
              <BrandMark size="lg" />
              <BrandWordmark className="font-serif text-lg font-semibold tracking-[-0.02em] text-foreground" />
            </div>

            <div className="mb-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                <ShieldCheck className="h-3.5 w-3.5" />
                Secure account recovery
              </div>
              <h1 className="font-serif text-[1.85rem] font-extrabold leading-[1.1] tracking-[-0.045em] text-foreground">
                Reset your password
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Enter your email address and we will send you a secure password reset link.
              </p>
            </div>

            <AnimatePresence mode="wait">
              {submitted ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease }}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/40"
                >
                  <div className="flex gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">Check your inbox</p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">{successMessage}</p>
                    </div>
                  </div>
                  <Link
                    href="/login"
                    className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-2xl border-2 border-border bg-transparent text-sm font-semibold text-foreground transition-all hover:border-[#5142f4]/40 hover:bg-white/60 dark:border-white/[0.1] dark:hover:bg-white/[0.05]"
                  >
                    Back to login
                  </Link>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease }}
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-foreground">Email address</span>
                    <span className="relative block">
                      <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        disabled={loading}
                        placeholder="you@example.com"
                        className="h-[3.25rem] w-full rounded-2xl bg-white/80 px-11 text-sm font-medium text-foreground outline-none shadow-[0_0_0_1px_rgba(0,0,0,0.08)] transition-shadow focus:shadow-[0_0_0_2px_rgba(81,66,244,0.5)] disabled:opacity-60 dark:bg-white/[0.06] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.1)]"
                      />
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="relative flex h-[3.25rem] w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-[#5142f4] text-sm font-semibold text-white shadow-[0_8px_32px_-8px_rgba(81,66,244,0.6)] transition-all hover:bg-[#4435e8] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {loading ? "Sending..." : "Send Reset Link"}
                    {!loading && <ArrowRight className="h-4 w-4" />}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
          {["Encrypted reset link", "No account disclosure", "Reset password"].map((text) => (
            <span key={text} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <BadgeCheck className="h-3.5 w-3.5 text-[#5142f4] dark:text-[#8b7ff8]" />
              {text}
            </span>
          ))}
        </div>
      </motion.div>
    </motion.main>
  );
}
