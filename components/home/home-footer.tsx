import Link from "next/link";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { SUPPORT_EMAIL, TELEGRAM_SUPPORT_URL, WHATSAPP_SUPPORT_URL } from "@/lib/support-links";
import { APP_ROUTES } from "@/lib/domain";

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M13.9 10.5 21.3 2h-1.8l-6.4 7.4L8 2H2l7.8 11.4L2 22h1.8l6.8-7.8 5.4 7.8h6l-8.1-11.5Zm-2.4 2.8-.8-1.1L4.4 3.4h2.8l5 7.1.8 1.1 6.6 9.2h-2.8l-5.3-7.5Z" />
    </svg>
  );
}

const columns = [
  {
    title: "Product",
    links: [
      { label: "Rate calculator", href: "/#sell-usdt" },
      { label: "How it works", href: "/how-it-works" },
      { label: "Smart Withdrawal Plan", href: "/#swp" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Log in", href: APP_ROUTES.login },
      { label: "Sign up", href: APP_ROUTES.register },
      { label: "Support ticket", href: "/support" },
      { label: "Documentation", href: "/developers/docs" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of Service", href: "/terms" },
      { label: "Privacy Policy", href: "/privacy" },
    ],
  },
];

const socials = [
  { label: "Telegram support", href: TELEGRAM_SUPPORT_URL, Icon: MessageCircle, external: true },
  { label: "WhatsApp support", href: WHATSAPP_SUPPORT_URL, Icon: Phone, external: true },
  { label: "AMOTCX on X", href: "https://x.com/amotcx", Icon: XIcon, external: true },
  { label: "Email support", href: `mailto:${SUPPORT_EMAIL}`, Icon: Mail, external: false },
];

export function HomeFooter() {
  return (
    <footer id="contact" className="bg-[var(--hp-dark)] pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-16 text-white sm:pt-20">
      <div className="hp-container">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5">
              <BrandMark size="md" glow={false} />
              <span className="text-[18px] font-semibold tracking-[-0.03em]">AMOTCX</span>
            </Link>
            <p className="mt-5 max-w-sm text-[15px] leading-[1.65] text-white/60">
              India&apos;s most trusted OTC desk for USDT to INR conversions. Secure, transparent, and reliable.
            </p>
            <ul className="mt-6 flex gap-2.5">
              {socials.map(({ label, href, Icon, external }) => (
                <li key={label}>
                  <Link
                    href={href}
                    aria-label={label}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-white/80 transition-colors hover:border-white/25 hover:text-white"
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {columns.map((column) => (
              <div key={column.title}>
                <p className="text-[13px] font-medium text-white/45">{column.title}</p>
                <ul className="mt-4 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link href={link.href} className="text-[15px] text-white/80 transition-colors hover:text-white">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-3 border-t border-white/10 pt-6 text-[13px] text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} AMOTCX. All rights reserved.</p>
          <p>On-chain settlement verification</p>
        </div>
      </div>
    </footer>
  );
}
