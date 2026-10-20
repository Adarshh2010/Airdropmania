"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  useSpring,
} from "framer-motion";
import type { Variants } from "framer-motion";
import {
  Eye, EyeOff, ArrowLeft, ArrowRight,
  BadgeCheck, Check, Sparkles, User, Mail,
  Phone, Lock, ChevronRight, Gift,
} from "lucide-react";
import { describeAuthError, signInWithGoogle, signUpWithEmail } from "@/lib/auth";
import { resolvePostAuthRedirectClient } from "@/lib/auth/post-auth-redirect-client";
import { activateCurrentAuthSession } from "@/lib/auth/session-lock-client";
import { attachReferralCodeForCurrentUser } from "@/lib/db/referrals";
import { AuthLoadingOverlay } from "@/components/auth-loading-overlay";
import { BrandMark } from "@/components/brand-mark";
import { BrandWordmark } from "@/components/brand-wordmark";
import {
  REFERRAL_STORAGE_KEY,
  normalizeReferralCode,
  readReferralCookie,
  prepareReferralForOAuth,
  writeReferralCookie,
} from "@/lib/referrals/config";
import { MARKETING_BASE_URL, marketingUrl } from "@/lib/domain";
import { AuthMethodDivider, GoogleAuthButton } from "@/components/google-auth-button";

/* ─────────────────────────────────────────────────────────────
   DESIGN TOKENS 
───────────────────────────────────────────────────────────── */

const ease = [0.22, 1, 0.36, 1] as const;

const pageIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.6, ease } },
};

const cardIn = {
  hidden: { opacity: 0, y: 32, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease } },
};

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } },
};

const itemUp = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.36, ease } },
};

const shake: Variants = {
  shake: {
    opacity: 1,
    x: [0, -8, 8, -6, 6, -3, 3, 0],
    transition: { duration: 0.45, ease },
  },
};

const slideDown = {
  hidden: { opacity: 0, height: 0, marginTop: 0 },
  visible: { opacity: 1, height: "auto", marginTop: 12, transition: { duration: 0.28, ease } },
  exit:   { opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.2 } },
};

/* ─────────────────────────────────────────────────────────────
   BACKGROUND (exact copy from login)
───────────────────────────────────────────────────────────── */

function Background() {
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
        <div className="w-[700px] h-[700px] bg-[#5142f4]/18 dark:bg-[#5142f4]/28 rounded-full blur-[120px]" />
      </div>
      <div
        className="absolute -top-32 -left-32 w-[500px] h-[500px] bg-accent/15 rounded-full blur-[80px] pointer-events-none"
        style={{ animation: "orb-a 14s ease-in-out infinite" }}
      />
      <div
        className="absolute -bottom-32 -right-32 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[90px] pointer-events-none"
        style={{ animation: "orb-b 18s ease-in-out infinite" }}
      />
      {[
        { top: "15%", left: "8%",  size: 3, delay: "0s",   dur: "6s"  },
        { top: "70%", left: "5%",  size: 2, delay: "1.5s", dur: "8s"  },
        { top: "35%", left: "92%", size: 3, delay: "0.8s", dur: "7s"  },
        { top: "80%", left: "88%", size: 2, delay: "2s",   dur: "9s"  },
        { top: "52%", left: "50%", size: 2, delay: "3s",   dur: "11s" },
        { top: "10%", left: "60%", size: 2, delay: "4s",   dur: "7s"  },
      ].map((d, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-[#5142f4]/40 dark:bg-[#5142f4]/60 pointer-events-none"
          style={{
            top: d.top, left: d.left,
            width: d.size, height: d.size,
            animation: `dot-float ${d.dur} ease-in-out ${d.delay} infinite`,
          }}
        />
      ))}
      <style>{`
        @keyframes orb-a{0%,100%{transform:translate(0,0) scale(1)}40%{transform:translate(30px,-25px) scale(1.05)}70%{transform:translate(-20px,30px) scale(0.96)}}
        @keyframes orb-b{0%,100%{transform:translate(0,0) scale(1)}35%{transform:translate(-28px,20px) scale(1.04)}65%{transform:translate(22px,-28px) scale(0.97)}}
        @keyframes dot-float{0%,100%{transform:translateY(0) scale(1);opacity:.4}50%{transform:translateY(-18px) scale(1.3);opacity:.8}}
        @keyframes btn-shimmer{0%{transform:translateX(-150%) skewX(-12deg)}40%,100%{transform:translateX(250%) skewX(-12deg)}}
        @keyframes progress-pulse{0%,100%{opacity:1}50%{opacity:.6}}
        @keyframes success-ring{0%{transform:scale(0.6);opacity:0}60%{transform:scale(1.1)}100%{transform:scale(1);opacity:1}}
        @keyframes check-draw{0%{stroke-dashoffset:40}100%{stroke-dashoffset:0}}
      `}</style>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   TILT CARD (exact copy from login)
───────────────────────────────────────────────────────────── */

function TiltCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(useTransform(rx, [-1, 1], [2, -2]), { stiffness: 200, damping: 30 });
  const rotateY = useSpring(useTransform(ry, [-1, 1], [-2, 2]), { stiffness: 200, damping: 30 });
  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    rx.set(((e.clientY - r.top) / r.height - 0.5) * 2);
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 2);
  };
  const onLeave = () => { rx.set(0); ry.set(0); };
  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ─────────────────────────────────────────────────────────────
   FLOATING LABEL INPUT (exact copy from login + minLength)
───────────────────────────────────────────────────────────── */

function FloatingInput({
  id, label, type, placeholder, value, disabled, onChange,
  required, minLength, suffix, prefix, readOnly,
}: {
  id: string; label: string; type: string; placeholder: string;
  value: string; disabled: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean; minLength?: number;
  suffix?: React.ReactNode; prefix?: React.ReactNode;
  readOnly?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;
  return (
    <motion.div variants={itemUp} className="relative py-[3px]">
      <div
        className={`relative rounded-2xl transition-all duration-200 ${
          focused
            ? "shadow-[0_0_0_2px_rgba(143,131,255,0.85),0_12px_28px_-20px_rgba(81,66,244,0.55)] dark:shadow-[0_0_0_2px_rgba(139,127,248,0.78),0_12px_30px_-20px_rgba(139,127,248,0.65)]"
            : "shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_12px_26px_-22px_rgba(0,0,0,0.35)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.10),0_12px_28px_-22px_rgba(0,0,0,0.75)]"
        }`}
      >
        <motion.label
          htmlFor={id}
          animate={active ? { y: -10, scale: 0.78, x: prefix ? 30 : 2 } : { y: 0, scale: 1, x: prefix ? 36 : 0 }}
          transition={{ duration: 0.2, ease }}
          className={`absolute left-4 top-[1.1rem] origin-left pointer-events-none font-medium z-10 transition-colors duration-200 text-sm ${
            active ? "text-[#5142f4] dark:text-[#8b7ff8]" : "text-muted-foreground"
          }`}
        >
          {label}
        </motion.label>
        {prefix && (
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground z-10 pointer-events-none">
            {prefix}
          </div>
        )}
        <input
          id={id} type={type}
          placeholder={active ? placeholder : ""}
          value={value} disabled={disabled} readOnly={readOnly}
          onChange={onChange} required={required} minLength={minLength}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className={`w-full h-[3.75rem] rounded-2xl bg-white/80 dark:bg-white/[0.06] backdrop-blur-sm
            ${prefix ? "pl-10" : "px-4"} ${suffix ? "pr-12" : "pr-4"} pt-5 pb-2
            text-foreground text-sm font-medium outline-none disabled:opacity-50 transition-colors duration-200`}
        />
        {suffix && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2">{suffix}</div>
        )}
      </div>
    </motion.div>
  );
}

/* ─────────────────────────────────────────────────────────────
   COUNTRY CODE SELECT (styled to match FloatingInput)
───────────────────────────────────────────────────────────── */

const COUNTRY_CODES = ["+91", "+971", "+1", "+44"];

function PhoneField({
  countryCode, phone, disabled, onCountryChange, onPhoneChange,
}: {
  countryCode: string; phone: string; disabled: boolean;
  onCountryChange: (v: string) => void;
  onPhoneChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const [focused, setFocused] = useState(false);
  const active = focused || phone.length > 0;

  return (
    <motion.div variants={itemUp} className="relative">
      <div
        className={`relative rounded-2xl transition-all duration-200 ${
          focused
            ? "shadow-[0_0_0_2px_rgba(81,66,244,0.5)] dark:shadow-[0_0_0_2px_rgba(81,66,244,0.7)]"
            : "shadow-[0_0_0_1px_rgba(0,0,0,0.08)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.1)]"
        }`}
      >
        {/* Floating label */}
        <motion.label
          htmlFor="phone"
          animate={active ? { y: -10, scale: 0.78, x: 2 } : { y: 0, scale: 1, x: 0 }}
          transition={{ duration: 0.2, ease }}
          className={`absolute left-4 top-[1.1rem] origin-left pointer-events-none font-medium z-10 transition-colors duration-200 text-sm ${
            active ? "text-[#5142f4] dark:text-[#8b7ff8]" : "text-muted-foreground"
          }`}
        >
          Phone number
        </motion.label>

        <div className="flex h-[3.75rem] rounded-2xl overflow-hidden bg-white/80 dark:bg-white/[0.06] backdrop-blur-sm">
          {/* Country code pill */}
          <div className="flex items-end pb-2 pt-5 pl-4 pr-1 shrink-0">
            <select
              value={countryCode}
              disabled={disabled}
              onChange={(e) => onCountryChange(e.target.value)}
              aria-label="Country code"
              className="bg-transparent text-sm font-semibold text-foreground outline-none cursor-pointer appearance-none pr-1 disabled:opacity-50"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c} value={c} className="bg-background text-foreground">{c}</option>
              ))}
            </select>
            <span className="text-border text-lg ml-1 mb-0.5 select-none">|</span>
          </div>
          {/* Number input */}
          <input
            id="phone" type="tel" inputMode="tel"
            placeholder={active ? "98765 43210" : ""}
            value={phone} disabled={disabled}
            onChange={onPhoneChange} required minLength={8}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="flex-1 h-full bg-transparent pl-2 pr-4 pt-5 pb-2 text-sm font-medium text-foreground outline-none disabled:opacity-50"
          />
        </div>
      </div>
    </motion.div>
  );
}

/* ─────────────────────────────────────────────────────────────
   SUBMIT BUTTON (exact DNA from login)
───────────────────────────────────────────────────────────── */

function PrimaryButton({
  type = "submit", disabled, loading, onClick, children,
}: {
  type?: "submit" | "button";
  disabled?: boolean; loading?: boolean;
  onClick?: () => void; children: React.ReactNode;
}) {
  return (
    <motion.button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      whileHover={{ scale: loading || disabled ? 1 : 1.015, y: loading || disabled ? 0 : -1 }}
      whileTap={{ scale: loading || disabled ? 1 : 0.972 }}
      transition={{ duration: 0.15 }}
      className="relative w-full h-[3.25rem] rounded-2xl bg-[#5142f4] hover:bg-[#4435e8] text-white font-semibold text-sm overflow-hidden
        shadow-[0_8px_32px_-8px_rgba(81,66,244,0.6)] hover:shadow-[0_12px_36px_-8px_rgba(81,66,244,0.75)]
        disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-200"
    >
      {!loading && (
        <div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -skew-x-12 pointer-events-none"
          style={{ animation: "btn-shimmer 3.5s ease-in-out infinite" }}
        />
      )}
      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.span
            key="loading"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="flex items-center justify-center gap-2.5"
          >
            <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.25" />
              <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            Creating your account…
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="flex items-center justify-center gap-2"
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP INDICATOR
───────────────────────────────────────────────────────────── */

function StepDots({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {[1, 2].map((s) => (
        <motion.div
          key={s}
          animate={{
            width: step === s ? 20 : 6,
            backgroundColor: step >= s ? "#5142f4" : "rgba(81,66,244,0.2)",
          }}
          transition={{ duration: 0.3, ease }}
          className="h-1.5 rounded-full"
        />
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   SUCCESS SCREEN
───────────────────────────────────────────────────────────── */

function SuccessScreen({ nextPath }: { nextPath: string }) {
  return (
    <motion.div
      key="success"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease }}
      className="flex flex-col items-center text-center py-4"
    >
      {/* Animated ring + check */}
      <div className="relative mb-6">
        {/* Outer pulse ring */}
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="w-24 h-24 rounded-full bg-emerald-500/10 dark:bg-emerald-500/15 flex items-center justify-center"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
            className="w-16 h-16 rounded-full bg-emerald-500/20 dark:bg-emerald-500/25 flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.2, type: "spring", stiffness: 260, damping: 18 }}
              className="w-12 h-12 rounded-full bg-emerald-500 flex items-center justify-center shadow-[0_8px_24px_-4px_rgba(16,185,129,0.5)]"
            >
              <Check className="w-6 h-6 text-white" strokeWidth={3} />
            </motion.div>
          </motion.div>
        </motion.div>

        {/* Confetti dots */}
        {[0, 60, 120, 180, 240, 300].map((deg, i) => (
          <motion.div
            key={i}
            initial={{ scale: 0, x: 0, y: 0, opacity: 1 }}
            animate={{
              scale: [0, 1, 0],
              x: Math.cos((deg * Math.PI) / 180) * 44,
              y: Math.sin((deg * Math.PI) / 180) * 44,
              opacity: [1, 1, 0],
            }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.25 + i * 0.04 }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full"
            style={{ backgroundColor: i % 2 === 0 ? "#5142f4" : "#10b981" }}
          />
        ))}
      </div>

      <motion.h2
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.35, ease }}
        className="font-serif text-2xl font-extrabold text-foreground tracking-[-0.04em]"
      >
        You're in! 🎉
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.48, duration: 0.35, ease }}
        className="mt-2 text-sm text-muted-foreground max-w-[260px] leading-relaxed"
      >
        Account created. Sign in with your email and password to start trading.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.56, duration: 0.35, ease }}
        className="mt-7 w-full"
      >
        <Link
          href={`/login?registered=1&next=${encodeURIComponent(nextPath)}`}
          className="relative flex items-center justify-center gap-2 w-full h-[3.25rem] rounded-2xl bg-[#5142f4] hover:bg-[#4435e8] text-white font-semibold text-sm overflow-hidden
            shadow-[0_8px_32px_-8px_rgba(81,66,244,0.6)] hover:shadow-[0_12px_36px_-8px_rgba(81,66,244,0.75)]
            transition-all duration-200 hover:-translate-y-px"
        >
          <div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -skew-x-12 pointer-events-none"
            style={{ animation: "btn-shimmer 3.5s ease-in-out infinite" }}
          />
          Continue to Sign In
          <ArrowRight className="w-4 h-4" />
        </Link>
      </motion.div>
    </motion.div>
  );
}

function RegisterInlineLoading() {
  return (
    <motion.div
      key="register-loading"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24, ease }}
      className="rounded-2xl border border-[#5142f4]/20 bg-white/70 p-5 text-center shadow-[0_16px_45px_-28px_rgba(81,66,244,0.55)] dark:border-[#8b7ff8]/20 dark:bg-white/[0.06]"
    >
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5142f4]/10 text-[#5142f4] dark:bg-[#8b7ff8]/12 dark:text-[#8b7ff8]">
        <span className="h-6 w-6 rounded-full border-2 border-current/20 border-t-current animate-spin" />
      </div>
      <p className="text-sm font-semibold text-foreground">
        Creating your account
      </p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Securing your session and preparing your dashboard.
      </p>
    </motion.div>
  );
}

/* ─────────────────────────────────────────────────────────────
   PAGE
───────────────────────────────────────────────────────────── */

export default function SignupPage() {
  const router = useRouter();
  const submitLockedRef = useRef(false);
  const [, startTransition] = useTransition();
  const [nextPath, setNextPath] = useState("/dashboard");
  const [referralCode, setReferralCode] = useState("");
  const [referralLocked, setReferralLocked] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [shakeKey, setShakeKey] = useState(0);
  const [formData, setFormData] = useState({
    name: "", email: "", countryCode: "+91", phone: "", password: "",
  });

  const formatReferralInput = (value: string) =>
    value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    const urlReferral = normalizeReferralCode(params.get("ref"));
    const storedReferral = normalizeReferralCode(
      window.localStorage.getItem(REFERRAL_STORAGE_KEY),
    );
    const cookieReferral = readReferralCookie();
    if (next?.startsWith("/")) setNextPath(next);
    if (urlReferral || storedReferral || cookieReferral) {
      const code = urlReferral || storedReferral || cookieReferral;
      setReferralCode(code);
      setReferralLocked(true);
      window.localStorage.setItem(REFERRAL_STORAGE_KEY, code);
      writeReferralCookie(code);
    }
  }, []);

  useEffect(() => {
    router.prefetch(nextPath);
    router.prefetch("/dashboard");
  }, [nextPath, router]);

  /* ── step 1 validation → advance ── */
  const handleStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) return;
    setAuthError(null);
    setStep(2);
  };

  /* ── step 2 → submit (original logic, untouched) ── */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockedRef.current) return;
    submitLockedRef.current = true;
    setIsLoading(true);
    setAuthError(null);

    try {
      const normalizedReferral = normalizeReferralCode(referralCode);
      if (normalizedReferral) {
        window.localStorage.setItem(REFERRAL_STORAGE_KEY, normalizedReferral);
        writeReferralCookie(normalizedReferral);
      }

      const { data, error } = await signUpWithEmail(
        formData.email,
        formData.password,
        {
          full_name: formData.name,
          phone: `${formData.countryCode} ${formData.phone.replace(/\D/g, "")}`,
          referral_code: normalizedReferral || undefined,
        },
      );

      if (error) {
        submitLockedRef.current = false;
        setIsLoading(false);
        setAuthError(describeAuthError(error));
        setShakeKey((k) => k + 1);
        return;
      }

      if (data.user) {
        if (normalizedReferral) {
          await attachReferralCodeForCurrentUser(normalizedReferral).catch(() => null);
        }

        const fallbackDestination = nextPath.startsWith("/") ? nextPath : "/dashboard";
        if (data.session) {
          await activateCurrentAuthSession(data.session.access_token);
        }
        void fetch("/api/notifications/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "welcome" }),
        }).catch(() => null);
        const destination = data.session
          ? await Promise.race([
              resolvePostAuthRedirectClient(nextPath),
              new Promise<string>((resolve) => {
                window.setTimeout(() => resolve(fallbackDestination), 350);
              }),
            ])
          : fallbackDestination;
        const safeDestination =
          destination === "/login" || destination.startsWith("/login?")
            ? "/dashboard"
            : destination;

        router.prefetch(safeDestination);
        document.cookie = "amotcx_show_welcome=1; path=/; max-age=10; SameSite=Lax";
        startTransition(() => {
          router.replace(safeDestination);
          router.refresh();
        });
        return;
      }

      submitLockedRef.current = false;
      setIsLoading(false);
      void fetch("/api/notifications/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "welcome" }),
      }).catch(() => null);
      setRegistrationComplete(true);
    } catch (err) {
      submitLockedRef.current = false;
      setIsLoading(false);
      setAuthError(
        err instanceof Error ? err.message : "Registration could not complete. Please try again.",
      );
      setShakeKey((k) => k + 1);
    }
  };

  const handleGoogleSignUp = async () => {
    if (isLoading || isGoogleLoading) return;

    setIsGoogleLoading(true);
    setAuthError(null);

    try {
      const referralCode = prepareReferralForOAuth();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", nextPath);
      if (referralCode) callbackUrl.searchParams.set("ref", referralCode);

      const { error } = await signInWithGoogle(callbackUrl.toString());
      if (error) throw error;
    } catch (error) {
      setIsGoogleLoading(false);
      setAuthError(describeAuthError(error));
      setShakeKey((key) => key + 1);
    }
  };

  /* ── slide direction ── */
  const slideVariants: Variants = {
    enter: (dir: number) => ({ x: dir * 40, opacity: 0 }),
    center: { x: 0, opacity: 1, transition: { duration: 0.38, ease } },
    exit:  (dir: number) => ({ x: dir * -40, opacity: 0, transition: { duration: 0.25, ease } }),
  };

  return (
    <motion.main
      variants={pageIn}
      initial="hidden"
      animate="visible"
      className="min-h-screen flex items-center justify-center px-4 py-8 relative"
    >
      <AuthLoadingOverlay show={isLoading || isGoogleLoading} />
      <Background />

      {/* Back link */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.35, ease }}
        className="fixed top-5 left-5 z-20"
      >
        <Link
          href={MARKETING_BASE_URL}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors bg-white/70 dark:bg-white/10 backdrop-blur-md px-3 py-2 rounded-full ring-1 ring-border/50 shadow-sm"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </Link>
      </motion.div>

      {/* Card */}
      <motion.div variants={cardIn} initial="hidden" animate="visible" className="w-full max-w-[420px]">
        <TiltCard>
          <div className="relative rounded-3xl overflow-hidden
            bg-white/85 dark:bg-[#0f0e1a]/85
            backdrop-blur-2xl
            border border-white/60 dark:border-white/[0.08]
            shadow-[0_32px_80px_-20px_rgba(81,66,244,0.25),0_0_0_1px_rgba(81,66,244,0.08)]
            dark:shadow-[0_32px_80px_-20px_rgba(81,66,244,0.4),0_0_0_1px_rgba(81,66,244,0.15)]
          ">

            {/* Progress bar */}
            <div className="h-[3px] w-full bg-border/40 overflow-hidden">
              <motion.div
                animate={{ width: registrationComplete ? "100%" : step === 1 ? "50%" : "100%" }}
                transition={{ duration: 0.5, ease }}
                className="h-full bg-gradient-to-r from-[#5142f4] via-[#7c6ff7] to-[#5142f4] bg-[length:200%_100%]"
                style={{ animation: "btn-shimmer 3s linear infinite" }}
              />
            </div>

            <div className="px-7 pt-7 pb-8 sm:px-8">

              {registrationComplete ? (
                <SuccessScreen nextPath={nextPath} />
              ) : (
                <>
                  {/* Brand + step */}
                  <motion.div variants={stagger} initial="hidden" animate="visible">
                    <motion.div variants={itemUp} className="flex items-center gap-2.5 mb-7">
                      <BrandMark size="lg" />
                      <BrandWordmark className="font-serif text-lg font-semibold text-foreground tracking-[-0.02em]" />
                      
                    </motion.div>

                    <motion.div variants={itemUp} className="flex items-start justify-between mb-6">
                      <div>
                        <h1 className="font-serif text-[1.75rem] font-extrabold text-foreground tracking-[-0.045em] leading-[1.1]">
                          {step === 1 ? "Create account" : "Almost done"}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {step === 1
                            ? "Start selling USDT in under a minute"
                            : "Just your phone and a secure password"}
                        </p>
                      </div>
                      <StepDots step={step} />
                    </motion.div>
                  </motion.div>

                  {step === 1 && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, ease }}
                    >
                      <GoogleAuthButton
                        loading={isGoogleLoading}
                        disabled={isLoading}
                        onClick={handleGoogleSignUp}
                      />
                      <AuthMethodDivider />
                    </motion.div>
                  )}

                  {/* Step content — slides horizontally */}
                  <div className="overflow-hidden">
                    <AnimatePresence mode="wait" custom={step === 1 ? -1 : 1}>
                      {isLoading ? (
                        <RegisterInlineLoading />
                      ) : step === 1 ? (
                        <motion.form
                          key="step1"
                          custom={-1}
                          variants={slideVariants}
                          initial="enter"
                          animate="center"
                          exit="exit"
                          onSubmit={handleStep1}
                          className="space-y-4"
                        >
                          <FloatingInput
                            id="name" label="Full name" type="text" placeholder="Rahul Sharma"
                            value={formData.name} disabled={isLoading}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            required
                            prefix={<User className="w-4 h-4" />}
                          />
                          <FloatingInput
                            id="email" label="Email address" type="email" placeholder="you@example.com"
                            value={formData.email} disabled={isLoading}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            required
                            prefix={<Mail className="w-4 h-4" />}
                          />

                          <motion.div variants={itemUp} className="pt-1">
                            <PrimaryButton type="submit">
                              Continue
                              <ChevronRight className="w-4 h-4" />
                            </PrimaryButton>
                          </motion.div>
                        </motion.form>
                      ) : (
                        <motion.form
                          key={`step2-${shakeKey}`}
                          custom={1}
                          variants={shakeKey > 0 ? { ...slideVariants, shake: shake.shake } : slideVariants}
                          animate={shakeKey > 0 ? "shake" : "center"}
                          initial="enter"
                          exit="exit"
                          onSubmit={handleSubmit}
                          className="space-y-4"
                        >
                          <PhoneField
                            countryCode={formData.countryCode}
                            phone={formData.phone}
                            disabled={isLoading}
                            onCountryChange={(v) => setFormData({ ...formData, countryCode: v })}
                            onPhoneChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          />

                          <FloatingInput
                            id="password" label="Password" type={showPassword ? "text" : "password"}
                            placeholder="Min 8 characters"
                            value={formData.password} disabled={isLoading}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            required minLength={8}
                            prefix={<Lock className="w-4 h-4" />}
                            suffix={
                              <motion.button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                disabled={isLoading}
                                whileTap={{ scale: 0.82 }}
                                className="text-muted-foreground hover:text-foreground transition-colors"
                              >
                                <AnimatePresence mode="wait" initial={false}>
                                  <motion.span
                                    key={showPassword ? "off" : "on"}
                                    initial={{ opacity: 0, scale: 0.7, rotate: -15 }}
                                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                                    exit={{ opacity: 0, scale: 0.7, rotate: 15 }}
                                    transition={{ duration: 0.14 }}
                                    className="block"
                                  >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                  </motion.span>
                                </AnimatePresence>
                              </motion.button>
                            }
                          />

                          <div>
                            <FloatingInput
                              id="referral"
                              label="Referral code"
                              type="text"
                              placeholder="AMX05EC"
                              value={referralCode}
                              disabled={isLoading}
                              readOnly={referralLocked}
                              onChange={(e) => setReferralCode(formatReferralInput(e.target.value))}
                              prefix={<Gift className="w-4 h-4" />}
                            />
                            <p className="mt-2 px-1 text-[11px] leading-relaxed text-muted-foreground">
                              {referralLocked
                                ? "Referral code applied from your invite link."
                                : "Optional. Add a code only if someone invited you."}
                            </p>
                          </div>

                          {/* Error */}
                          <AnimatePresence>
                            {authError && (
                              <motion.div
                                key="err"
                                variants={slideDown}
                                initial="hidden" animate="visible" exit="exit"
                                className="overflow-hidden"
                              >
                                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-600 dark:text-red-400 font-medium">
                                  {authError}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Terms */}
                          <p className="text-[11px] text-muted-foreground text-center leading-relaxed px-2">
                            By signing up you agree to our{" "}
                            <Link href={marketingUrl("/terms")} className="text-[#5142f4] dark:text-[#8b7ff8] hover:underline">Terms</Link>
                            {" "}and{" "}
                            <Link href={marketingUrl("/privacy")} className="text-[#5142f4] dark:text-[#8b7ff8] hover:underline">Privacy Policy</Link>
                          </p>

                          <div className="flex gap-2.5 pt-1">
                            {/* Back to step 1 */}
                            <motion.button
                              type="button"
                              onClick={() => { setStep(1); setAuthError(null); }}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.96 }}
                              className="flex items-center justify-center h-[3.25rem] w-12 shrink-0 rounded-2xl border-2 border-border dark:border-white/[0.1] hover:border-[#5142f4]/50 bg-transparent text-muted-foreground hover:text-foreground transition-all duration-200"
                            >
                              <ArrowLeft className="w-4 h-4" />
                            </motion.button>

                            <PrimaryButton loading={isLoading}>
                              Create account
                              <ArrowRight className="w-4 h-4" />
                            </PrimaryButton>
                          </div>
                        </motion.form>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Divider + login link */}
                  <div className="flex items-center gap-3 mt-6 mb-4">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-xs text-muted-foreground font-medium">Have an account?</span>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                  <Link
                    href={`/login?next=${encodeURIComponent(nextPath)}`}
                    className="flex items-center justify-center w-full h-12 rounded-2xl border-2 border-border dark:border-white/[0.1] bg-transparent hover:bg-white/60 dark:hover:bg-white/[0.05] text-foreground font-semibold text-sm transition-all duration-200 hover:border-[#5142f4]/40"
                  >
                    Sign in instead
                  </Link>
                </>
              )}
            </div>
          </div>
        </TiltCard>

        {/* Trust strip */}
        {!registrationComplete && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65, duration: 0.4, ease }}
            className="mt-5 flex items-center justify-center gap-4 flex-wrap"
          >
            {[
              { icon: BadgeCheck, text: "800+ clients" },
              { icon: BadgeCheck, text: "₹4cr+ settled" },
              { icon: BadgeCheck, text: "0 platform fee" },
            ].map(({ icon: Icon, text }) => (
              <span key={text} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                <Icon className="w-3.5 h-3.5 text-[#5142f4] dark:text-[#8b7ff8]" />
                {text}
              </span>
            ))}
          </motion.div>
        )}
      </motion.div>
    </motion.main>
  );
}
