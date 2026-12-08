"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Lock, Zap, Coins, X } from "lucide-react";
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
      icon: Lock,
      title: "Safe & Secure",
      description: "Institutional-grade P2P and secure wallet management.",
    },
    {
      icon: Zap,
      title: "Lightning Fast",
      description: "Fast deposits and quick settlement with real-time updates.",
    },
    {
      icon: Coins,
      title: "Earn Reward Points",
      description: "Earn AMOT Points on every completed order. Redeem them later for USDT.",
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
        className="relative w-[calc(100%-2.5rem)] max-w-[340px] sm:max-w-[420px] max-h-[85vh] overflow-y-auto rounded-2xl sm:rounded-[32px] border border-[var(--dashboard-panel-border)] bg-[var(--dashboard-panel-bg)]/95 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] backdrop-blur-2xl dark:border-white/10 dark:bg-[var(--dashboard-shell-soft)] dark:shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] p-1 sm:p-2"
      >
        {/* Dismiss Button */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Dismiss modal"
          className="absolute right-4 top-4 z-10 flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:text-white/40 dark:hover:bg-white/[0.05] dark:hover:text-white/80 transition-colors duration-150"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Content Body */}
        <div className="px-5 pb-5 pt-7 sm:px-8 sm:pb-8 sm:pt-9 text-center">
          <h2
            id="welcome-modal-title"
            className="font-display text-xl font-extrabold tracking-tight text-sidebar-foreground dark:text-white sm:text-[26px] leading-tight uppercase"
          >
            HI <span className="bg-gradient-to-r from-sidebar-primary to-[#3B82F6] bg-clip-text text-transparent pr-1 pb-1">{name ? name.toUpperCase() : "THERE"}</span>,<br />
            WELCOME TO AMOTCX
          </h2>
          <p className="mt-3 text-[13px] text-sidebar-foreground/60 dark:text-white/60 sm:text-[14px] leading-relaxed max-w-[260px] sm:max-w-[320px] mx-auto">
            Trusted by users across India. Your secure USDT wallet is active. Deposit funds to start selling USDT instantly.
          </p>

          {/* Minimalist Apple/Coinbase-style Feature Row */}
          <div className="mt-6 flex flex-wrap justify-center gap-x-3 gap-y-2 sm:gap-x-5">
             <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-sidebar-foreground/75 dark:text-white/70">
                <Lock className="h-3.5 w-3.5 text-sidebar-primary dark:text-emerald-400" /> Safe & Secure
             </div>
             <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-sidebar-foreground/75 dark:text-white/70">
                <Zap className="h-3.5 w-3.5 text-sidebar-primary dark:text-emerald-400" /> Instant Settlement
             </div>
             <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-sidebar-foreground/75 dark:text-white/70">
                <Coins className="h-3.5 w-3.5 text-sidebar-primary dark:text-emerald-400" /> AMOT Rewards
             </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-center">
            <button
              type="button"
              onClick={onClose}
              className="order-2 w-full min-h-[46px] rounded-xl px-5 text-[13px] sm:text-sm font-semibold text-sidebar-foreground/55 transition-colors hover:text-sidebar-foreground hover:bg-neutral-50 dark:hover:bg-white/5 dark:text-white/50 dark:hover:text-white sm:order-1 sm:w-auto"
            >
              Maybe Later
            </button>
            <motion.button
              ref={startButtonRef}
              whileHover={{ scale: 1.015, y: -0.5 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={onStartSelling}
              className="order-1 w-full min-h-[46px] rounded-xl bg-sidebar-primary text-white text-[13px] sm:text-sm font-bold shadow-[0_8px_20px_-8px_rgba(114,190,154,0.45)] hover:shadow-[0_12px_24px_-8px_rgba(114,190,154,0.55)] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-primary/50 sm:order-2 sm:w-auto sm:px-8"
            >
              Deposit Funds
            </motion.button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
