"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import {
  signOutEverywhere,
  updateCurrentUserPassword,
} from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { MARKETING_BASE_URL } from "@/lib/domain";

const ease = [0.22, 1, 0.36, 1] as const;
const expiredResetLinkMessage =
  "This reset link has expired. Request a new password reset email.";

const sensitiveRecoveryParams = new Set([
  "access_token",
  "refresh_token",
  "token",
  "token_hash",
  "code",
]);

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
        <div className="h-[700px] w-[700px] rounded-full bg-[#5142f4]/22 blur-[120px] dark:bg-[#5142f4]/32" />
      </div>
      <div className="absolute -top-32 -left-32 h-[460px] w-[460px] rounded-full bg-emerald-400/12 blur-[90px]" />
      <div className="absolute -bottom-40 -right-36 h-[560px] w-[560px] rounded-full bg-[#5142f4]/14 blur-[96px]" />
    </div>
  );
}

function passwordChecks(password: string) {
  return [
    { label: "At least 8 characters", valid: password.length >= 8 },
    { label: "One uppercase letter", valid: /[A-Z]/.test(password) },
    { label: "One lowercase letter", valid: /[a-z]/.test(password) },
    { label: "One number", valid: /\d/.test(password) },
  ];
}

function friendlyRecoveryError(message?: string) {
  if (message === expiredResetLinkMessage) {
    return expiredResetLinkMessage;
  }

  const raw = message?.toLowerCase() ?? "";
  if (raw.includes("expired") || raw.includes("invalid") || raw.includes("otp")) {
    return "This reset link is invalid or has expired. Request a new password reset link.";
  }
  if (raw.includes("session")) {
    return "Your password reset session is missing. Open the latest reset link from your email.";
  }
  return "We could not verify this reset link. Request a new password reset link and try again.";
}

function redactRecoveryValue(key: string, value: string) {
  if (!sensitiveRecoveryParams.has(key)) return value;
  return value ? `[redacted:${value.length}]` : "";
}

function paramsToDebugObject(params: URLSearchParams) {
  return Array.from(params.entries()).reduce<Record<string, string>>(
    (debugParams, [key, value]) => {
      debugParams[key] = redactRecoveryValue(key, value);
      return debugParams;
    },
    {},
  );
}

function getRecoveryParam(
  queryParams: URLSearchParams,
  hashParams: URLSearchParams,
  key: string,
) {
  return queryParams.get(key) ?? hashParams.get(key);
}

function redactedRecoveryUrl() {
  const url = new URL(window.location.href);
  sensitiveRecoveryParams.forEach((key) => {
    if (url.searchParams.has(key)) {
      url.searchParams.set(key, "[redacted]");
    }
  });

  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
  let changedHash = false;
  sensitiveRecoveryParams.forEach((key) => {
    if (hashParams.has(key)) {
      hashParams.set(key, "[redacted]");
      changedHash = true;
    }
  });

  if (changedHash) {
    url.hash = hashParams.toString();
  }

  return url.toString();
}

function recoveryErrorFromUrl(params: URLSearchParams) {
  const error = params.get("error");
  const errorCode = params.get("error_code");

  if (error === "access_denied" && errorCode === "otp_expired") {
    return expiredResetLinkMessage;
  }

  if (error || errorCode) {
    return friendlyRecoveryError(`${error ?? ""} ${errorCode ?? ""}`);
  }

  return null;
}

async function waitForRecoverySession(supabase: ReturnType<typeof createClient>) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      console.info("[AMOTCX password recovery] fallback getSession error", {
        attempt,
        error: error.message,
      });
    }

    if (session) {
      return session;
    }

    await new Promise((resolve) => window.setTimeout(resolve, 150));
  }

  return null;
}

async function markClientRecoverySession() {
  const response = await fetch("/api/auth/recovery-session", {
    method: "POST",
    cache: "no-store",
  });
  return response.ok;
}

async function clearClientRecoverySession() {
  await fetch("/api/auth/recovery-session", {
    method: "DELETE",
    cache: "no-store",
  }).catch(() => null);
}

async function hasServerRecoverySession() {
  const response = await fetch("/api/auth/recovery-session", {
    cache: "no-store",
  });

  if (!response.ok) {
    return false;
  }

  const data = (await response.json()) as { recovery?: boolean };
  return data.recovery === true;
}

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const checks = useMemo(() => passwordChecks(password), [password]);
  const passwordValid = checks.every((check) => check.valid);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const canSubmit = sessionReady && passwordValid && passwordsMatch && !submitting && !success;

  useEffect(() => {
    let active = true;
    const initialSearch = window.location.search;
    const initialHash = window.location.hash;
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      console.info("[AMOTCX password recovery] auth event", {
        event,
        hasSession: Boolean(session),
        userId: session?.user.id ?? null,
      });

      if (!active) return;
      if (event === "PASSWORD_RECOVERY" && session) {
        void markClientRecoverySession();
      }
    });

    async function prepareRecoverySession(
      recoverySearch: string,
      recoveryHash: string,
    ) {
      setCheckingSession(true);
      setSessionError(null);
      let logGroupOpen = false;

      try {
        const params = new URLSearchParams(recoverySearch);
        const hashParams = new URLSearchParams(recoveryHash.replace(/^#/, ""));
        const urlError = recoveryErrorFromUrl(params);
        const code = getRecoveryParam(params, hashParams, "code");
        const tokenHash = getRecoveryParam(params, hashParams, "token_hash");
        const accessToken = getRecoveryParam(params, hashParams, "access_token");
        const refreshToken = getRecoveryParam(params, hashParams, "refresh_token");
        const recoveryType = getRecoveryParam(params, hashParams, "type");
        const isRecovery = recoveryType === "recovery";
        const detectedRecoveryType = urlError
          ? "url-error"
          : code
            ? "query-code"
            : tokenHash && isRecovery
              ? "token-hash"
              : accessToken && refreshToken
                ? "access-refresh-token"
                : isRecovery
                  ? "recovery-without-session-token"
                  : "missing";
        const hadRecoveryCredential = Boolean(
          code || tokenHash || accessToken || refreshToken || isRecovery,
        );

        console.groupCollapsed("[AMOTCX password recovery]");
        logGroupOpen = true;
        console.info("full URL", redactedRecoveryUrl());
        console.info("captured initial URL", {
          searchPresent: Boolean(recoverySearch),
          hashPresent: Boolean(recoveryHash),
        });
        console.info("query params", paramsToDebugObject(params));
        console.info("hash params", paramsToDebugObject(hashParams));
        console.info("detected recovery type", detectedRecoveryType);
        console.info("detected code", code ? `[redacted:${code.length}]` : null);

        if (urlError) {
          console.info("auth session result", {
            ok: false,
            error: urlError,
            hasSession: false,
          });
          throw new Error(urlError);
        }

        if (code) {
          const result = await supabase.auth.exchangeCodeForSession(code);
          console.info("exchangeCodeForSession result", {
            ok: !result.error,
            error: result.error?.message ?? null,
            hasSession: Boolean(result.data.session),
          });

          if (result.error) {
            const existingSession = await waitForRecoverySession(supabase);
            console.info("post-exchange fallback session result", {
              ok: Boolean(existingSession),
              hasSession: Boolean(existingSession),
              userId: existingSession?.user.id ?? null,
            });
            if (!existingSession) {
              throw result.error;
            }
          }
          await markClientRecoverySession();
        } else if (tokenHash && isRecovery) {
          const result = await supabase.auth.verifyOtp({
            type: "recovery",
            token_hash: tokenHash,
          });
          console.info("verifyOtp token_hash result", {
            ok: !result.error,
            error: result.error?.message ?? null,
            hasSession: Boolean(result.data.session),
          });

          if (result.error) {
            throw result.error;
          }
          await markClientRecoverySession();
        } else if (accessToken && refreshToken) {
          const result = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          console.info("setSession result", {
            ok: !result.error,
            error: result.error?.message ?? null,
            hasSession: Boolean(result.data.session),
          });

          if (result.error) {
            throw result.error;
          }
          await markClientRecoverySession();
        } else {
          const existingSession = await waitForRecoverySession(supabase);
          console.info("existing recovery session fallback result", {
            ok: Boolean(existingSession),
            hasSession: Boolean(existingSession),
            userId: existingSession?.user.id ?? null,
            hadRecoveryCredential,
          });
          if (!existingSession) {
            throw new Error("Password reset session missing.");
          }
        }

        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        console.info("auth session result", {
          ok: !error,
          error: error?.message ?? null,
          hasSession: Boolean(session),
          userId: session?.user.id ?? null,
        });

        if (error) throw error;
        if (!session) {
          throw new Error("Password reset session missing.");
        }

        const recoverySession = await hasServerRecoverySession();
        console.info("server recovery marker result", {
          ok: recoverySession,
        });

        if (!recoverySession) {
          throw new Error("Password reset session missing.");
        }

        window.history.replaceState(null, "", window.location.pathname);

        if (active) {
          setSessionReady(true);
          setSessionError(null);
        }
      } catch (error) {
        if (active) {
          setSessionReady(false);
          setSessionError(
            friendlyRecoveryError(error instanceof Error ? error.message : undefined),
          );
        }
      } finally {
        if (logGroupOpen) {
          console.groupEnd();
        }
        if (active) setCheckingSession(false);
      }
    }

    void prepareRecoverySession(initialSearch, initialHash);

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const { error } = await updateCurrentUserPassword(password);
      if (error) throw error;

      await clearClientRecoverySession();
      await signOutEverywhere().catch(() => null);
      setSuccess(true);
      window.setTimeout(() => {
        router.replace("/login");
      }, 2000);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setSubmitError(
        message.toLowerCase().includes("password")
          ? "Choose a stronger password and try again."
          : "We could not update your password. Check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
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
        className="w-full max-w-[450px]"
      >
        <div className="overflow-hidden rounded-3xl border border-white/60 bg-white/85 shadow-[0_32px_80px_-20px_rgba(81,66,244,0.25),0_0_0_1px_rgba(81,66,244,0.08)] backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#0f0e1a]/85 dark:shadow-[0_32px_80px_-20px_rgba(81,66,244,0.4),0_0_0_1px_rgba(81,66,244,0.15)]">
          <div className="h-[3px] w-full bg-gradient-to-r from-[#5142f4] via-[#7c6ff7] to-[#5142f4]" />

          <div className="px-7 pb-8 pt-8 sm:px-8">
            <div className="mb-8 flex items-center gap-2.5">
              <BrandMark size="lg" />
              <span className="font-serif text-lg font-semibold tracking-[-0.02em] text-foreground">
                AMOTCX
              </span>
            </div>

            <AnimatePresence mode="wait">
              {success ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease }}
                  className="text-center"
                >
                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h1 className="font-serif text-[1.85rem] font-extrabold leading-[1.1] tracking-[-0.045em] text-foreground">
                    Password Updated Successfully
                  </h1>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Your password has been changed.
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#5142f4] dark:text-[#8b7ff8]">
                    Redirecting to login...
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="form"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease }}
                >
                  <div className="mb-7">
                    <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25">
                      <KeyRound className="h-3.5 w-3.5" />
                      Protected reset session
                    </div>
                    <h1 className="font-serif text-[1.85rem] font-extrabold leading-[1.1] tracking-[-0.045em] text-foreground">
                      Create New Password
                    </h1>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      Choose a strong password to secure your AMOTCX account.
                    </p>
                  </div>

                  {checkingSession ? (
                    <div className="rounded-2xl border border-border bg-white/60 p-4 text-sm font-medium text-muted-foreground dark:bg-white/[0.05]">
                      Verifying secure reset session...
                    </div>
                  ) : sessionError ? (
                    <div className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950/40">
                      <div className="flex gap-3">
                        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                        <div>
                          <p className="text-sm font-semibold text-red-700 dark:text-red-300">Reset link unavailable</p>
                          <p className="mt-1 text-sm leading-6 text-red-600 dark:text-red-400">{sessionError}</p>
                        </div>
                      </div>
                      <Link
                        href="/forgot-password"
                        className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-[#5142f4] text-sm font-semibold text-white transition-all hover:bg-[#4435e8]"
                      >
                        Request a new link
                      </Link>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <PasswordInput
                        label="New Password"
                        value={password}
                        onChange={setPassword}
                        visible={showPassword}
                        setVisible={setShowPassword}
                      />

                      <PasswordInput
                        label="Confirm Password"
                        value={confirmPassword}
                        onChange={setConfirmPassword}
                        visible={showConfirm}
                        setVisible={setShowConfirm}
                      />

                      <div className="rounded-2xl border border-border/80 bg-white/55 p-4 dark:bg-white/[0.04]">
                        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          Password requirements
                        </p>
                        <div className="space-y-2">
                          {checks.map((check) => (
                            <Requirement key={check.label} valid={check.valid} label={check.label} />
                          ))}
                          <Requirement valid={passwordsMatch} label="Passwords match" />
                        </div>
                      </div>

                      {submitError && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600 dark:border-red-800 dark:bg-red-950/40 dark:text-red-400">
                          {submitError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={!canSubmit}
                        className="flex h-[3.25rem] w-full items-center justify-center gap-2 rounded-2xl bg-[#5142f4] text-sm font-semibold text-white shadow-[0_8px_32px_-8px_rgba(81,66,244,0.6)] transition-all hover:bg-[#4435e8] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {submitting ? "Updating..." : "Update Password"}
                        {!submitting && <ShieldCheck className="h-4 w-4" />}
                      </button>
                    </form>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </motion.main>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  visible,
  setVisible,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  setVisible: (visible: boolean) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-foreground">{label}</span>
      <span className="relative block">
        <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Minimum 8 characters"
          className="h-[3.25rem] w-full rounded-2xl bg-white/80 px-11 pr-12 text-sm font-medium text-foreground outline-none shadow-[0_0_0_1px_rgba(0,0,0,0.08)] transition-shadow focus:shadow-[0_0_0_2px_rgba(81,66,244,0.5)] dark:bg-white/[0.06] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.1)]"
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}

function Requirement({ valid, label }: { valid: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full ${
          valid
            ? "bg-emerald-500 text-white"
            : "bg-white text-muted-foreground ring-1 ring-border dark:bg-white/[0.05]"
        }`}
      >
        <Check className="h-3 w-3" />
      </span>
      <span className={valid ? "text-foreground" : "text-muted-foreground"}>{label}</span>
    </div>
  );
}
