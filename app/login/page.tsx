"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useMotionValue, useTransform, useSpring } from "framer-motion";
import type { Variants } from "framer-motion";
import { Eye, EyeOff, ArrowLeft, ArrowRight, BadgeCheck, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeAuthError, signInWithEmail, signInWithGoogle } from "@/lib/auth";
import { resolvePostAuthRedirectClient } from "@/lib/auth/post-auth-redirect-client";
import { activateCurrentAuthSession } from "@/lib/auth/session-lock-client";
import { AuthLoadingOverlay } from "@/components/auth-loading-overlay";
import { BrandMark } from "@/components/brand-mark";
import { BrandWordmark } from "@/components/brand-wordmark";
import { MARKETING_BASE_URL } from "@/lib/domain";
import {
  prepareReferralForOAuth,
  normalizeReferralCode,
  readReferralCookie,
  REFERRAL_STORAGE_KEY,
  writeReferralCookie,
} from "@/lib/referrals/config";
import { attachReferralCodeForCurrentUser } from "@/lib/db/referrals";
import { AuthMethodDivider, GoogleAuthButton } from "@/components/google-auth-button";

/* ─── variants ──────────────────────────────────────────────── */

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
  visible: { transition: { staggerChildren: 0.075, delayChildren: 0.15 } },
};

const itemUp = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.38, ease } },
};

const shake: Variants = {
  shake: {
    x: [0, -8, 8, -6, 6, -3, 3, 0],
    transition: { duration: 0.45, ease },
  },
};

const slideDown = {
  hidden: { opacity: 0, height: 0, marginTop: 0 },
  visible: { opacity: 1, height: "auto", marginTop: 12, transition: { duration: 0.28, ease } },
  exit: { opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.2 } },
};

/* ─── floating orb bg ───────────────────────────────────────── */

function Background() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden">
      {/* Base: dark mesh matching site */}
      <div className="absolute inset-0 mesh-bg" />

      {/* Grid texture — same as hero, slightly more visible */}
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

      {/* Radial glow centred behind form */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-[700px] h-[700px] bg-[#5142f4]/18 dark:bg-[#5142f4]/28 rounded-full blur-[120px]" />
      </div>

      {/* Corner accent orbs */}
      <div
        className="absolute -top-32 -left-32 w-[500px] h-[500px] bg-accent/15 rounded-full blur-[80px] pointer-events-none"
        style={{ animation: "orb-a 14s ease-in-out infinite" }}
      />
      <div
        className="absolute -bottom-32 -right-32 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[90px] pointer-events-none"
        style={{ animation: "orb-b 18s ease-in-out infinite" }}
      />

      {/* Floating dots — pure CSS, GPU safe */}
      {[
        { top: "15%", left: "8%", size: 3, delay: "0s", dur: "6s" },
        { top: "70%", left: "5%", size: 2, delay: "1.5s", dur: "8s" },
        { top: "35%", left: "92%", size: 3, delay: "0.8s", dur: "7s" },
        { top: "80%", left: "88%", size: 2, delay: "2s", dur: "9s" },
        { top: "52%", left: "50%", size: 2, delay: "3s", dur: "11s" },
        { top: "10%", left: "60%", size: 2, delay: "4s", dur: "7s" },
      ].map((d, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-[#5142f4]/40 dark:bg-[#5142f4]/60 pointer-events-none"
          style={{
            top: d.top,
            left: d.left,
            width: d.size,
            height: d.size,
            animation: `dot-float ${d.dur} ease-in-out ${d.delay} infinite`,
          }}
        />
      ))}

      <style>{`
        @keyframes orb-a {
          0%,100%{transform:translate(0,0) scale(1)}
          40%{transform:translate(30px,-25px) scale(1.05)}
          70%{transform:translate(-20px,30px) scale(0.96)}
        }
        @keyframes orb-b {
          0%,100%{transform:translate(0,0) scale(1)}
          35%{transform:translate(-28px,20px) scale(1.04)}
          65%{transform:translate(22px,-28px) scale(0.97)}
        }
        @keyframes dot-float {
          0%,100%{transform:translateY(0) scale(1);opacity:.4}
          50%{transform:translateY(-18px) scale(1.3);opacity:.8}
        }
      `}</style>
    </div>
  );
}

/* ─── tilt card wrapper ─────────────────────────────────────── */

function TiltCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(useTransform(rx, [-1, 1], [2, -2]), { stiffness: 200, damping: 30 });
  const rotateY = useSpring(useTransform(ry, [-1, 1], [-2, 2]), { stiffness: 200, damping: 30 });

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    rx.set(((e.clientY - rect.top) / rect.height - 0.5) * 2);
    ry.set(((e.clientX - rect.left) / rect.width - 0.5) * 2);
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

/* ─── animated input ────────────────────────────────────────── */

function FloatingInput({
  id,
  label,
  type,
  placeholder,
  value,
  disabled,
  onChange,
  required,
  suffix,
}: {
  id: string;
  label: string;
  type: string;
  placeholder: string;
  value: string;
  disabled: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  suffix?: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;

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
          htmlFor={id}
          animate={active ? { y: -10, scale: 0.78, x: 2 } : { y: 0, scale: 1, x: 0 }}
          transition={{ duration: 0.2, ease }}
          className={`absolute left-4 top-[1.1rem] origin-left pointer-events-none font-medium z-10 transition-colors duration-200 ${
            active
              ? "text-[#5142f4] dark:text-[#8b7ff8]"
              : "text-muted-foreground"
          } text-sm`}
        >
          {label}
        </motion.label>

        <input
          id={id}
          type={type}
          placeholder={active ? placeholder : ""}
          value={value}
          disabled={disabled}
          onChange={onChange}
          required={required}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className={`w-full h-[3.75rem] rounded-2xl bg-white/80 dark:bg-white/[0.06] backdrop-blur-sm px-4 pt-5 pb-2 text-foreground text-sm font-medium outline-none disabled:opacity-50 transition-colors duration-200 ${suffix ? "pr-12" : ""}`}
        />

        {suffix && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2">{suffix}</div>
        )}
      </div>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE
═══════════════════════════════════════════════════════════════ */

export default function LoginPage() {
  const router = useRouter();
  const submitLockedRef = useRef(false);
  const [, startTransition] = useTransition();
  const [nextPath, setNextPath] = useState("/dashboard");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [registeredBanner, setRegisteredBanner] = useState(false);
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [shakeKey, setShakeKey] = useState(0);
  const [referralCode, setReferralCode] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    if (next?.startsWith("/")) setNextPath(next);
    if (params.get("registered") === "1") setRegisteredBanner(true);
    if (params.get("oauth_error") === "1") {
      setAuthError("Google sign-in could not be completed. Please try again.");
    }
    
    const urlReferral = normalizeReferralCode(params.get("ref"));
    const storedReferral = normalizeReferralCode(
      window.localStorage.getItem(REFERRAL_STORAGE_KEY)
    );
    const cookieReferral = readReferralCookie();
    if (urlReferral || storedReferral || cookieReferral) {
      const code = urlReferral || storedReferral || cookieReferral;
      setReferralCode(code || "");
      if (code) {
        window.localStorage.setItem(REFERRAL_STORAGE_KEY, code);
        writeReferralCookie(code);
      }
    }
  }, []);

  useEffect(() => {
    router.prefetch(nextPath);
    router.prefetch("/dashboard");
  }, [nextPath, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockedRef.current) return;
    submitLockedRef.current = true;
    setIsLoading(true);
    setAuthError(null);

    try {
      const { data, error } = await signInWithEmail(formData.email, formData.password);

      if (error) {
        submitLockedRef.current = false;
        setIsLoading(false);
        setAuthError(describeAuthError(error));
        setShakeKey((k) => k + 1); // trigger shake
        return;
      }

      if (!data.session || !data.user) {
        submitLockedRef.current = false;
        setIsLoading(false);
        setAuthError("Session could not be started. Please try again.");
        setShakeKey((k) => k + 1);
        return;
      }

      const normalizedReferral = normalizeReferralCode(referralCode);
      if (normalizedReferral) {
        await attachReferralCodeForCurrentUser(normalizedReferral).catch(() => null);
      }

      await activateCurrentAuthSession(data.session.access_token);

      const fallbackDestination = nextPath.startsWith("/") ? nextPath : "/dashboard";
      const destination = await Promise.race([
        resolvePostAuthRedirectClient(nextPath),
        new Promise<string>((resolve) => {
          window.setTimeout(() => resolve(fallbackDestination), 350);
        }),
      ]);

      if (destination === "/login" || destination.startsWith("/login?")) {
        submitLockedRef.current = false;
        setIsLoading(false);
        setAuthError("Session could not be verified. Please try again.");
        setShakeKey((k) => k + 1);
        return;
      }

      router.prefetch(destination);
      document.cookie = "amotcx_show_welcome=1; path=/; max-age=10; SameSite=Lax";
      startTransition(() => {
        router.replace(destination);
        router.refresh();
      });
    } catch (err) {
      submitLockedRef.current = false;
      setIsLoading(false);
      setAuthError(
        err instanceof Error ? err.message : "Sign in could not complete. Please try again.",
      );
      setShakeKey((k) => k + 1);
    }
  };

  const handleGoogleSignIn = async () => {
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

  return (
    <motion.main
      variants={pageIn}
      initial="hidden"
      animate="visible"
      className="min-h-screen flex items-center justify-center px-4 py-8 relative"
    >
      <AuthLoadingOverlay show={isLoading || isGoogleLoading} />
      <Background />

      {/* Back to home — floats above card */}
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

      {/* Glass card */}
      <motion.div variants={cardIn} initial="hidden" animate="visible" className="w-full max-w-[420px]">
        <TiltCard className="relative">
          {/* Card shell */}
          <div className="relative rounded-3xl overflow-hidden
            bg-white/85 dark:bg-[#0f0e1a]/85
            backdrop-blur-2xl
            border border-white/60 dark:border-white/[0.08]
            shadow-[0_32px_80px_-20px_rgba(81,66,244,0.25),0_0_0_1px_rgba(81,66,244,0.08)]
            dark:shadow-[0_32px_80px_-20px_rgba(81,66,244,0.4),0_0_0_1px_rgba(81,66,244,0.15)]
          ">

            {/* Top accent bar */}
            <div className="h-[3px] w-full bg-gradient-to-r from-[#5142f4] via-[#7c6ff7] to-[#5142f4] bg-[length:200%_100%]"
              style={{ animation: "shimmer 3s linear infinite" }}
            />

            <div className="px-7 pt-8 pb-9 sm:px-8">
              <motion.div variants={stagger} initial="hidden" animate="visible">

                {/* Brand */}
                <motion.div variants={itemUp} className="flex items-center gap-2.5 mb-8">
                  <BrandMark size="lg" />
                  <BrandWordmark className="font-serif text-lg font-semibold text-foreground tracking-[-0.02em]" />
                  
                </motion.div>

                {/* Heading */}
                <motion.div variants={itemUp} className="mb-7">
                  <h1 className="font-serif text-[1.85rem] font-extrabold text-foreground tracking-[-0.045em] leading-[1.1]">
                    Welcome back
                  </h1>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Sign in to access your dashboard
                  </p>
                </motion.div>

                <motion.div variants={itemUp}>
                  <GoogleAuthButton
                    loading={isGoogleLoading}
                    disabled={isLoading}
                    onClick={handleGoogleSignIn}
                  />
                  <AuthMethodDivider />
                </motion.div>

                {/* Registered banner */}
                <AnimatePresence>
                  {registeredBanner && (
                    <motion.div
                      key="reg"
                      initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                      animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                      transition={{ duration: 0.3, ease }}
                      className="overflow-hidden"
                    >
                      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex gap-3">
                        <motion.div
                          initial={{ scale: 0, rotate: -20 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ delay: 0.2, type: "spring", stiffness: 350 }}
                          className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center"
                        >
                          <Check className="w-3 h-3 text-white" />
                        </motion.div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">Account created!</p>
                          <p className="text-xs text-muted-foreground mt-0.5">Sign in with your new credentials below.</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Form */}
                <motion.form
                  key={shakeKey}
                  variants={shakeKey > 0 ? shake : undefined}
                  animate={shakeKey > 0 ? "shake" : undefined}
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  <FloatingInput
                    id="email"
                    label="Email address"
                    type="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    disabled={isLoading}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />

                  <FloatingInput
                    id="password"
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={formData.password}
                    disabled={isLoading}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required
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

                  {/* Forgot password */}
                  <motion.div variants={itemUp} className="flex justify-end -mt-1">
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-[#5142f4] dark:text-[#8b7ff8] hover:underline"
                    >
                      Forgot Password?
                    </Link>
                  </motion.div>

                  {/* Error */}
                  <AnimatePresence>
                    {authError && (
                      <motion.div
                        key="err"
                        variants={slideDown}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        className="overflow-hidden"
                      >
                        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-600 dark:text-red-400 font-medium">
                          {authError}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Submit */}
                  <motion.div variants={itemUp} className="pt-1">
                    <motion.button
                      type="submit"
                      disabled={isLoading}
                      whileHover={{ scale: isLoading ? 1 : 1.015, y: isLoading ? 0 : -1 }}
                      whileTap={{ scale: isLoading ? 1 : 0.972 }}
                      transition={{ duration: 0.15 }}
                      className="relative w-full h-[3.25rem] rounded-2xl bg-[#5142f4] hover:bg-[#4435e8] text-white font-semibold text-sm overflow-hidden
                        shadow-[0_8px_32px_-8px_rgba(81,66,244,0.6)] hover:shadow-[0_12px_36px_-8px_rgba(81,66,244,0.75)]
                        disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-200"
                    >
                      {/* Shimmer overlay */}
                      {!isLoading && (
                        <div
                          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -skew-x-12 pointer-events-none"
                          style={{ animation: "btn-shimmer 3.5s ease-in-out infinite" }}
                        />
                      )}

                      <AnimatePresence mode="wait" initial={false}>
                        {isLoading ? (
                          <motion.span
                            key="loading"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.2 }}
                            className="flex items-center justify-center gap-2.5"
                          >
                            <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.25" />
                              <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                            </svg>
                            Signing in…
                          </motion.span>
                        ) : (
                          <motion.span
                            key="idle"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.2 }}
                            className="flex items-center justify-center gap-2"
                          >
                            Sign In
                            <ArrowRight className="w-4 h-4" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  </motion.div>
                </motion.form>

                {/* Divider */}
                <motion.div variants={itemUp} className="flex items-center gap-3 my-6">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-xs text-muted-foreground font-medium">new here?</span>
                  <div className="flex-1 h-px bg-border" />
                </motion.div>

                {/* Sign up CTA */}
                <motion.div variants={itemUp}>
                  <Link
                    href={`/register?next=${encodeURIComponent(nextPath)}`}
                    className="flex items-center justify-center gap-2 w-full h-12 rounded-2xl border-2 border-border dark:border-white/[0.1] bg-transparent hover:bg-white/60 dark:hover:bg-white/[0.05] text-foreground font-semibold text-sm transition-all duration-200 hover:border-[#5142f4]/40"
                  >
                    Create an account
                  </Link>
                </motion.div>

              </motion.div>
            </div>
          </div>
        </TiltCard>

        {/* Trust strip below card */}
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
      </motion.div>

      {/* Global keyframes */}
      <style>{`
        @keyframes shimmer {
          0%{background-position:200% 0}
          100%{background-position:-200% 0}
        }
        @keyframes btn-shimmer {
          0%{transform:translateX(-150%) skewX(-12deg)}
          40%,100%{transform:translateX(250%) skewX(-12deg)}
        }
        @keyframes orb-a {
          0%,100%{transform:translate(0,0) scale(1)}
          40%{transform:translate(30px,-25px) scale(1.05)}
          70%{transform:translate(-20px,30px) scale(0.96)}
        }
        @keyframes orb-b {
          0%,100%{transform:translate(0,0) scale(1)}
          35%{transform:translate(-28px,20px) scale(1.04)}
          65%{transform:translate(22px,-28px) scale(0.97)}
        }
        @keyframes dot-float {
          0%,100%{transform:translateY(0) scale(1);opacity:.4}
          50%{transform:translateY(-18px) scale(1.3);opacity:.8}
        }
      `}</style>
    </motion.main>
  );
}
