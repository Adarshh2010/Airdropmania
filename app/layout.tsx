import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { RateProvider } from "@/components/rate-provider";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Airdrop Mania | Premium USDT to INR OTC Settlement",
  description:
    "India's most trusted OTC desk for USDT to INR conversions. Secure manual verification, fast settlements, and 24/7 support. Convert your crypto with confidence.",
  keywords: [
    "USDT to INR",
    "OTC crypto",
    "crypto settlement",
    "USDT conversion",
    "crypto to bank transfer",
  ],
  authors: [{ name: "Airdrop Mania" }],
  creator: "Airdrop Mania",
  openGraph: {
    title: "Airdrop Mania | Premium USDT to INR OTC Settlement",
    description:
      "India's most trusted OTC desk for USDT to INR conversions. Secure manual verification, fast settlements, and 24/7 support.",
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Airdrop Mania | Premium USDT to INR OTC Settlement",
    description:
      "India's most trusted OTC desk for USDT to INR conversions. Secure manual verification, fast settlements, and 24/7 support.",
  },
};

export const viewport: Viewport = {
  themeColor: "#f8f6f3",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${manrope.variable} bg-background`}>
      <body
  suppressHydrationWarning
  className="font-sans antialiased bg-background"
>
        <RateProvider>{children}</RateProvider>
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
