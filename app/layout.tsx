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
  metadataBase: new URL("https://amotcx.com"),
  title: "Airdrop Mania – USDT to INR OTC Infrastructure",
  verification: {
  google: "lfEhUyPeK3Hjx594K1rz_sNLp63KTBBzfU3hj1OSUb0",
},
  description: "AMOTCX (Airdrop Mania) is a Web3 OTC infrastructure enabling seamless USDT to INR settlements for crypto traders. Our platform offers a secure, efficient, and user-friendly experience for p transactions, ensuring competitive rates and fast settlements. With AMOTCX, you can easily convert your USDT to INR without the hassle of traditional exchanges.",
  icons: {
  icon: "/favicon.ico",
  keywords: [
    "crypto OTC",
      "AMOTCX",
  "Airdrop Mania",
  "USDT to INR",
  "stablecoin settlement",
  "usdt to inr convertion",
  "p2p usdt to inr",
  "crypto to inr",
  "stablecoin to inr",
  "p2p india",
  "Web3 OTC infrastructure",
  "crypto off-ramp",
  "INR settlement",
  "OTC desk India",
  "usdt to inr OTC",
  "p2p crypto",
  "liquidity infrastructure",
    "USDT INR",
    "liquidity",
    "usdt to inr",
    "p2p",
  ],
  authors: [{ name: "AMOTCX" }],
  creator: "AMOTCX",
  applicationName: "AMOTCX",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/apple-icon.png", sizes: "472x472", type: "image/png" },
      { url: "/icon-dark-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "472x472", type: "image/png" }],
    shortcut: ["/icon-dark-32x32.png"],
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Airdrop Mania — Usdt to INR transactions",
    description: "Fast, secure and seamless USDT to INR OTC settlements.",
    siteName: "AMOTCX",
    images: [
      {
        url: "/og-banner.png",
        width: 1200,
        height: 630,
        alt: "AMOTCX Web3 OTC Infrastructure",
      },
    ],
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "AMOTCX – Web3 OTC Infrastructure",
    description: "Fast INR ↔ stablecoin settlements and institutional-grade OTC platform.",
    images: ["/og-banner.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0E4F3B",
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
