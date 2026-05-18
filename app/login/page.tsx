"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ArrowLeft, Shield, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInWithEmail } from "@/lib/auth";
import { resolvePostAuthRedirectClient } from "@/lib/auth/post-auth-redirect-client";
import { AuthLoadingOverlay } from "@/components/auth-loading-overlay";

export default function LoginPage() {
  const router = useRouter();
  const submitLockedRef = useRef(false);
  const [, startTransition] = useTransition();
  const [nextPath, setNextPath] = useState("/dashboard");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [registeredBanner, setRegisteredBanner] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    if (next?.startsWith("/")) setNextPath(next);
    if (params.get("registered") === "1") setRegisteredBanner(true);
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
      const { error } = await signInWithEmail(formData.email, formData.password);

      if (error) {
        submitLockedRef.current = false;
        setIsLoading(false);
        setAuthError(error.message);
        return;
      }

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
    } catch (err) {
      submitLockedRef.current = false;
      setIsLoading(false);
      setAuthError(
        err instanceof Error
          ? err.message
          : "Sign in could not complete. Please try again.",
      );
    }
  };

  return (
    <main className="min-h-screen flex">
      <AuthLoadingOverlay show={isLoading} />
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
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-lg">
                  A
                </span>
              </div>
              <span className="font-serif text-xl font-semibold text-foreground">
                Airdrop Mania
              </span>
            </Link>
            <h1 className="font-serif text-3xl font-semibold text-foreground">
              Welcome back
            </h1>
            <p className="mt-2 text-muted-foreground">
              Sign in to access your dashboard
            </p>
          </div>

          {registeredBanner && (
            <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex gap-3">
              <Check className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  Registration successful
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Sign in below with the email and password you just created.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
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
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-sm text-accent hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={formData.password}
                  disabled={isLoading}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  className="h-12 rounded-xl pr-12"
                  required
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

            <Button
              type="submit"
              size="lg"
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Signing in...
                </span>
              ) : (
                "Sign In"
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link
              href={`/signup?next=${encodeURIComponent(nextPath)}`}
              className="text-accent hover:underline"
            >
              Sign up
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden lg:flex flex-1 bg-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-accent/30" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-accent/20 rounded-full blur-3xl" />

        <div className="relative z-10 flex flex-col justify-center items-center text-center px-12">
          <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center mb-8">
            <Shield className="w-10 h-10 text-white" />
          </div>
          <h2 className="font-serif text-4xl font-semibold text-white mb-4">
            Secure OTC Trading
          </h2>
          <p className="text-white/80 max-w-sm leading-relaxed">
            Your funds are protected with manual verification and blockchain
            confirmation on every transaction.
          </p>

          <div className="mt-12 grid grid-cols-3 gap-8">
            <div className="text-center">
              <div className="text-3xl font-bold text-white">500+</div>
              <div className="text-sm text-white/60">Happy Clients</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-white">{"\u20B9"}70L+</div>
              <div className="text-sm text-white/60">Volume Traded</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-white">2+</div>
              <div className="text-sm text-white/60">Years Active</div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
