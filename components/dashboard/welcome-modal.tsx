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
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 380,
      damping: 28,
      staggerChildren: 0.05,
      delayChildren: 0.08,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: { duration: 0.16, ease: "easeIn" as const },
  },
};

const rowVariants = {
  hidden: { opacity: 0, x: -8 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 25 },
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
      colorClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-400/10 border-emerald-100 dark:border-emerald-400/15",
    },
    {
      icon: Zap,
      title: "Lightning Fast",
      description: "Fast deposits and quick settlement with real-time updates.",
      colorClass: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-400/10 border-blue-100 dark:border-blue-400/15",
    },
    {
      icon: Coins,
      title: "Earn Reward Points",
      description: "Earn AMOT Points on every completed order. Redeem them later for USDT.",
      colorClass: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-400/10 border-amber-100 dark:border-amber-400/15",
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
        className="relative w-full max-w-[340px] xs:max-w-[380px] sm:max-w-lg overflow-hidden rounded-[2rem] border border-neutral-100 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0c1219] sm:p-1"
      >
        {/* Dismiss Button */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Dismiss modal"
          className="absolute right-5 top-5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-neutral-50 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-600 dark:bg-white/[0.04] dark:text-white/40 dark:hover:bg-white/[0.08] dark:hover:text-white/85"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* Content Body */}
        <div className="px-6 pb-6 pt-10 text-center sm:px-8 sm:pb-8">
          {/* Breathing Lock SVG visual */}
          <div className="flex justify-center mb-6">
            <svg
              className="w-12 h-12 text-sidebar-primary dark:text-emerald-400"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <motion.g
                animate={{
                  y: [0, -3, 0],
                }}
                transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                {/* Vault body */}
                <rect
                  x="8"
                  y="14"
                  width="32"
                  height="26"
                  rx="6"
                  className="stroke-current"
                  strokeWidth="2.5"
                />
                <circle cx="24" cy="27" r="4" className="stroke-current" strokeWidth="2.5" />
                <path
                  d="M19 14V10C19 7.23858 21.2386 5 24 5C26.7614 5 29 7.23858 29 10V14"
                  className="stroke-current"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </motion.g>
            </svg>
          </div>

          <h2
            id="welcome-modal-title"
            className="text-xl font-bold tracking-tight text-sidebar-foreground dark:text-white sm:text-3xl"
          >
            welcome {name ? name : ""} to amotcx
          </h2>
          <p className="mt-2 text-sm text-sidebar-foreground/60 dark:text-white/60">
            Your secure USDT wallet is ready.
            <span className="block mt-0.5">
              Deposit funds to start selling USDT instantly with India&apos;s trusted OTC platform.
            </span>
          </p>

          {/* Onboarding Rows */}
          <div className="mt-8 text-left space-y-4">
            {features.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  variants={prefersReducedMotion ? undefined : rowVariants}
                  className="flex gap-4 p-3.5 rounded-2xl border border-neutral-50 bg-neutral-50/20 dark:border-white/[0.01] dark:bg-white/[0.005] transition-all hover:bg-neutral-50/40 dark:hover:bg-white/[0.015]"
                >
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${feature.colorClass}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-sidebar-foreground dark:text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-1 text-xs text-sidebar-foreground/50 dark:text-white/45 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="order-2 w-full min-h-[44px] rounded-xl px-5 text-sm font-semibold text-sidebar-foreground/55 transition-colors hover:text-sidebar-foreground dark:text-white/50 dark:hover:text-white sm:order-1 sm:w-auto"
            >
              Maybe Later
            </button>
            <Button
              ref={startButtonRef}
              type="button"
              onClick={onStartSelling}
              className="order-1 w-full min-h-[44px] rounded-xl bg-sidebar-primary text-white text-sm font-bold shadow-[0_12px_28px_-12px_rgba(114,190,154,0.48)] active:scale-[0.98] transition-transform sm:order-2 sm:w-auto"
            >
              Start Selling
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
