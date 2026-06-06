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
    <footer className="home-section home-section-depth home-section-divider py-16 px-4 sm:px-6 lg:px-8 border-t border-border">
      <div className="max-w-6xl mx-auto">
        <div className="grid md:grid-cols-4 gap-12">
          <div className="md:col-span-2">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <BrandMark size="lg" />
              <BrandWordmark className="font-serif text-xl font-semibold text-foreground" />
            </Link>
            <p className="text-muted-foreground leading-relaxed mb-6 max-w-sm">
              India&apos;s most trusted OTC desk for USDT to INR conversions. Secure, transparent,
              and reliable.
            </p>
            <div className="flex items-center gap-4">
              <Link
                href={TELEGRAM_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-secondary hover:bg-accent/20 flex items-center justify-center transition-colors"
              >
                <MessageCircle className="w-5 h-5 text-foreground" />
              </Link>
              <Link
                href={WHATSAPP_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-secondary hover:bg-accent/20 flex items-center justify-center transition-colors"
              >
                <Phone className="w-5 h-5 text-foreground" />
              </Link>
              <Link
                href="https://x.com/amotcx"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-secondary hover:bg-accent/20 flex items-center justify-center transition-colors"
              >
                <XIcon className="w-4 h-4 text-foreground" />
              </Link>
              <Link
                href={`mailto:${SUPPORT_EMAIL}`}
                className="w-10 h-10 rounded-full bg-secondary hover:bg-accent/20 flex items-center justify-center transition-colors"
              >
                <Mail className="w-5 h-5 text-foreground" />
              </Link>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-foreground mb-4">Quick Links</h4>
            <ul className="space-y-3">
              <li>
                <Link
                  href={APP_ROUTES.login}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  Login
                </Link>
              </li>
              <li>
                <Link
                  href={APP_ROUTES.register}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  Sign Up
                </Link>
              </li>
              <li>
                <Link
                  href="#sell-usdt"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  Rate Calculator
                </Link>
              </li>
              <li>
                <Link
                  href="#faq"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  FAQ
                </Link>
              </li>
              <li>
                <Link
                  href="/how-it-works"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  How It Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-foreground mb-4">Legal</h4>
            <ul className="space-y-3">
              <li>
                <Link
                  href="/terms"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  Email Support
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-12 pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            {"\u00A9"} {new Date().getFullYear()} <BrandWordmark className="text-muted-foreground" />. All rights reserved.
          </p>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="w-4 h-4 text-accent" />
            <span>Secured with blockchain verification</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
