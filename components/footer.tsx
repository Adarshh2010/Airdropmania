/** Server component — removed unnecessary "use client" (no hooks). */
import Link from "next/link";
import { Mail, MessageCircle, Phone, Shield } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { BrandWordmark } from "@/components/brand-wordmark";
import { SUPPORT_EMAIL, TELEGRAM_SUPPORT_URL, WHATSAPP_SUPPORT_URL } from "@/lib/support-links";
import { APP_ROUTES } from "@/lib/domain";

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M13.9 10.5 21.3 2h-1.8l-6.4 7.4L8 2H2l7.8 11.4L2 22h1.8l6.8-7.8 5.4 7.8h6l-8.1-11.5Zm-2.4 2.8-.8-1.1L4.4 3.4h2.8l5 7.1.8 1.1 6.6 9.2h-2.8l-5.3-7.5Z" />
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-neutral-200/80 bg-[#090d14] px-4 py-16 text-white opacity-100 shadow-none dark:border-white/10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <BrandMark size="lg" />
              <BrandWordmark className="font-display text-xl font-semibold text-white" />
            </Link>
            <p className="mb-6 max-w-sm leading-relaxed text-white/70">
              India&apos;s most trusted OTC desk for USDT to INR conversions. Secure, transparent,
              and reliable.
            </p>
            <div className="flex items-center gap-4">
              <Link
                href={TELEGRAM_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-white/20"
              >
                <MessageCircle className="h-5 w-5 text-white" />
              </Link>
              <Link
                href={WHATSAPP_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-white/20"
              >
                <Phone className="h-5 w-5 text-white" />
              </Link>
              <Link
                href="https://x.com/amotcx"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-white/20"
              >
                <XIcon className="h-4 w-4 text-white" />
              </Link>
              <Link
                href={`mailto:${SUPPORT_EMAIL}`}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-white/20"
              >
                <Mail className="h-5 w-5 text-white" />
              </Link>
            </div>
          </div>

          <div>
            <h4 className="mb-4 font-semibold text-white">Quick Links</h4>
            <ul className="space-y-3">
              <li>
                <Link
                  href={APP_ROUTES.login}
                  className="text-white/70 transition-colors hover:text-white"
                >
                  Login
                </Link>
              </li>
              <li>
                <Link
                  href={APP_ROUTES.register}
                  className="text-white/70 transition-colors hover:text-white"
                >
                  Sign Up
                </Link>
              </li>
              <li>
                <Link
                  href="#sell-usdt"
                  className="text-white/70 transition-colors hover:text-white"
                >
                  Rate Calculator
                </Link>
              </li>
              <li>
                <Link
                  href="#faq"
                  className="text-white/70 transition-colors hover:text-white"
                >
                  FAQ
                </Link>
              </li>
              <li>
                <Link
                  href="/developers/docs"
                  className="text-white/70 transition-colors hover:text-white"
                >
                  Documentation
                </Link>
              </li>
              <li>
                <Link
                  href="/how-it-works"
                  className="text-white/70 transition-colors hover:text-white"
                >
                  How It Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 font-semibold text-white">Legal</h4>
            <ul className="space-y-3">
              <li>
                <Link
                  href="/terms"
                  className="text-white/70 transition-colors hover:text-white"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="text-white/70 transition-colors hover:text-white"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/support"
                  className="text-white/70 transition-colors hover:text-white"
                >
                  Support Ticket
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/15 pt-8 sm:flex-row">
          <p className="text-sm text-white/60">
            {"\u00A9"} {new Date().getFullYear()} <BrandWordmark className="text-white/70" />. All rights reserved.
          </p>
          <div className="flex items-center gap-2 text-sm text-white/60">
            <Shield className="w-4 h-4 text-accent" />
            <span>On-chain settlement verification</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
