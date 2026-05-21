"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ArrowLeft, Shield, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signUpWithEmail } from "@/lib/auth";
import { resolvePostAuthRedirectClient } from "@/lib/auth/post-auth-redirect-client";
import { AuthLoadingOverlay } from "@/components/auth-loading-overlay";
import { BrandMark } from "@/components/brand-mark";

const features = [
  "Instant rate updates",
  "Manual verification",
  "24/7 Support",
  "Secure transactions",
];

const countryCodes = ["+91", "+971", "+1", "+44"];

export default function SignupPage() {
  const router = useRouter();
  const submitLockedRef = useRef(false);
  const [, startTransition] = useTransition();
  const [nextPath, setNextPath] = useState("/dashboard");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    countryCode: "+91",
    phone: "",
    password: "",
  });

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("next");
    if (next?.startsWith("/")) setNextPath(next);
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
      const { data, error } = await signUpWithEmail(
        formData.email,
        formData.password,
        {
          full_name: formData.name,
          phone: `${formData.countryCode} ${formData.phone.replace(/\D/g, "")}`,
        },
      );

      if (error) {
        submitLockedRef.current = false;
        setIsLoading(false);
        setAuthError(error.message);
        return;
      }

      if (data.session) {
        const destination = await resolvePostAuthRedirectClient(nextPath);
        router.prefetch(destination);
        startTransition(() => {
          router.replace(destination);
          router.refresh();
        });
        window.setTimeout(() => {
          if (window.location.pathname !== destination) {
            window.location.assign(destination);
          }
        }, 900);
        return;
      }

      submitLockedRef.current = false;
      setIsLoading(false);
      setRegistrationComplete(true);
    } catch (err) {
      submitLockedRef.current = false;
      setIsLoading(false);
      setAuthError(
        err instanceof Error
          ? err.message
          : "Registration could not complete. Please try again.",
      );
    }
  };

  return (
    <main className="min-h-screen flex">
      <AuthLoadingOverlay show={isLoading} />
      <div className="hidden lg:flex flex-1 bg-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-accent/30" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-accent/20 rounded-full blur-3xl" />

        <div className="relative z-10 flex flex-col justify-center items-center text-center px-12">
          <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center mb-8">
            <Shield className="w-10 h-10 text-white" />
          </div>
          <h2 className="font-serif text-4xl font-semibold text-white mb-4">
            Join Airdrop Mania
          </h2>
          <p className="text-white/80 max-w-sm leading-relaxed mb-8">
            Start converting your USDT to INR with India&apos;s most trusted OTC
            service.
          </p>

          <div className="space-y-4 text-left">
            {features.map((feature) => (
              <div key={feature} className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                  <Check className="w-4 h-4 text-white" />
                </div>
                <span className="text-white">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-md w-full mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </Link>

          <div className="mb-8">
            <Link href="/" className="flex items-center gap-2 mb-6">
              <BrandMark size="lg" />
              <span className="font-serif text-xl font-semibold text-foreground">
                Airdrop Mania
              </span>
            </Link>
            <h1 className="font-serif text-3xl font-semibold text-foreground">
              Create your account
            </h1>
            <p className="mt-2 text-muted-foreground">
              Get started with secure USDT to INR conversions
            </p>
          </div>

          {registrationComplete ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
                <Check className="w-7 h-7 text-emerald-700" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-semibold text-foreground">
                  Account created successfully
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your account is registered. Sign in with your email and password to
                  access your dashboard.
                </p>
              </div>
              <Button
                asChild
                size="lg"
                className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90"
              >
                <Link
                  href={`/login?registered=1&next=${encodeURIComponent(nextPath)}`}
                >
                  Continue to Sign in
                </Link>
              </Button>
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="John Doe"
                value={formData.name}
                disabled={isLoading}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="h-12 rounded-xl"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={formData.email}
                disabled={isLoading}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                className="h-12 rounded-xl"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <div className="flex gap-2">
                <select
                  value={formData.countryCode}
                  disabled={isLoading}
                  onChange={(e) =>
                    setFormData({ ...formData, countryCode: e.target.value })
                  }
                  className="h-12 rounded-xl border border-input bg-background px-3 text-sm"
                  aria-label="Country code"
                >
                  {countryCodes.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="92898 35833"
                  value={formData.phone}
                  disabled={isLoading}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                  className="h-12 rounded-xl"
                  required
                  minLength={8}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a strong password"
                  value={formData.password}
                  disabled={isLoading}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  className="h-12 rounded-xl pr-12"
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
                {authError}
              </p>
            )}

            <div className="pt-2">
              <Button
                type="submit"
                size="lg"
                className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    Creating...
                  </span>
                ) : (
                  "Create Account"
                )}
              </Button>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              By creating an account, you agree to our{" "}
              <Link href="/terms" className="text-accent hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-accent hover:underline">
                Privacy Policy
              </Link>
            </p>
          </form>
          )}

          {!registrationComplete && (
          <p className="mt-6 text-center text-muted-foreground">
            Already have an account?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(nextPath)}`}
              className="text-accent hover:underline"
            >
              Sign in
            </Link>
          </p>
          )}
        </div>
      </div>
    </main>
  );
}
