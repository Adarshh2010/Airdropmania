"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ShieldCheck, Zap, Coins, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type WelcomeModalProps = {
  name?: string;
  onClose: () => void;
  onStartSelling: () => void;
};

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.22, ease: "easeOut" as const } },
  exit: { opacity: 0, transition: { duration: 0.18, ease: "easeIn" as const } },
};

const modalVariants = {
  hidden: { opacity: 0, scale: 0.95, y: 16 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 400,
      damping: 30,
      staggerChildren: 0.04,
      delayChildren: 0.06,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 12,
    transition: { duration: 0.16, ease: "easeIn" as const },
  },
};

const rowVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 350, damping: 25 },
  },
};

export function WelcomeModal({ name, onClose, onStartSelling }: WelcomeModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const modalRef = useRef<HTMLDivElement>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Focus trap and accessibility helpers
  useEffect(() => {
    // Focus start button immediately
    startButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const modal = modalRef.current;
        if (!modal) return;
        const focusable = modal.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex="0"]'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            last.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === last) {
            first.focus();
            e.preventDefault();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const features = [
    {
      icon: ShieldCheck,
      title: "Safe & Secure",
      description: "Institutional-grade P2P and secure wallet management.",
      colorClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-400/10 border-emerald-100/70 dark:border-emerald-400/15",
    },
    {
      icon: Zap,
      title: "Lightning Fast",
      description: "Fast deposits and quick settlement with real-time updates.",
      colorClass: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-400/10 border-blue-100/70 dark:border-blue-400/15",
    },
    {
      icon: Coins,
      title: "Earn Reward Points",
      description: "Earn AMOT Points on every completed order. Redeem them later for USDT.",
      colorClass: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-400/10 border-amber-100/70 dark:border-amber-400/15",
    },
  ];

  return (
    <motion.div
      variants={overlayVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-md sm:p-6"
    >
      <motion.div
        ref={modalRef}
        variants={prefersReducedMotion ? undefined : modalVariants}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-modal-title"
        className="relative w-full max-w-[335px] xs:max-w-[365px] sm:max-w-lg max-h-[calc(100vh-2rem)] overflow-y-auto rounded-[2rem] border border-neutral-100 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0c1219] sm:p-1"
      >
        {/* Dismiss Button */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Dismiss modal"
          className="absolute right-4.5 top-4.5 z-10 flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:text-white/40 dark:hover:bg-white/[0.05] dark:hover:text-white/80 transition-colors duration-150"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* Content Body */}
        <div className="px-5 pb-5 pt-8 sm:px-8 sm:pb-8 sm:pt-10 text-center">
          {/* Animated Premium Shield Hero Badge */}
          <div className="flex justify-center mb-5">
            <motion.div
              animate={{
                scale: [1, 1.03, 1],
              }}
              transition={{
                duration: 2.8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="relative flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 ring-4 ring-emerald-500/5 dark:bg-emerald-400/5 dark:ring-emerald-400/5"
            >
              {/* Pulse check */}
              <span className="absolute inset-0 rounded-full bg-emerald-500/5 dark:bg-emerald-400/5 animate-ping opacity-35" />
              <svg
                className="w-7 h-7 text-sidebar-primary dark:text-emerald-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 11 2 2 4-4" strokeWidth="2.5" />
              </svg>
            </motion.div>
          </div>

          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-primary dark:text-emerald-400 mb-1.5">
            Welcome to AMOTCX
          </p>
          <h2
            id="welcome-modal-title"
            className="font-display text-2xl font-bold tracking-tight text-sidebar-foreground dark:text-white sm:text-3xl leading-tight"
          >
            {name ? `Welcome, ${name}.` : "Your secure wallet is ready."}
          </h2>
          <p className="mt-2.5 text-xs text-sidebar-foreground/60 dark:text-white/60 sm:text-sm leading-relaxed max-w-sm mx-auto">
            {name
              ? "Your secure USDT wallet is active. Deposit funds to start selling USDT instantly with India's trusted OTC platform."
              : "Your secure USDT wallet is active and ready. Start selling USDT instantly with India's trusted OTC platform."}
          </p>

          {/* Onboarding Rows */}
          <div className="mt-7 text-left space-y-3 sm:space-y-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  variants={prefersReducedMotion ? undefined : rowVariants}
                  className="flex gap-4.5 p-3 sm:p-3.5 rounded-2xl border border-neutral-100/50 bg-neutral-50/30 dark:border-white/[0.02] dark:bg-white/[0.005] hover:bg-neutral-50 dark:hover:bg-white/[0.015] hover:shadow-xs transition-all duration-200"
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${feature.colorClass}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs sm:text-sm font-semibold text-sidebar-foreground dark:text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] sm:text-xs text-sidebar-foreground/50 dark:text-white/45 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Action Buttons */}
          <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="order-2 w-full min-h-[46px] rounded-xl px-5 text-xs sm:text-sm font-semibold text-sidebar-foreground/55 transition-colors hover:text-sidebar-foreground dark:text-white/50 dark:hover:text-white sm:order-1 sm:w-auto"
            >
              Maybe Later
            </button>
            <motion.button
              ref={startButtonRef}
              whileHover={{ scale: 1.015, y: -0.5 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={onStartSelling}
              className="order-1 w-full min-h-[46px] rounded-xl bg-sidebar-primary text-white text-xs sm:text-sm font-bold shadow-[0_10px_20px_-10px_rgba(114,190,154,0.45)] hover:shadow-[0_12px_24px_-8px_rgba(114,190,154,0.55)] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-primary/50 sm:order-2 sm:w-auto sm:px-6"
            >
              Start Selling
            </motion.button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
