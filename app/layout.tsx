import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { RateProvider } from "@/components/rate-provider";
import { ThemeProvider, type AppTheme } from "@/components/theme-provider";
import { ReferralCapture } from "@/components/referral-capture";
import { ClientDeploymentReloader } from "@/components/client-deployment-reloader";
import Script from "next/script";
import { Geist } from "next/font/google";
import "./globals.css";

// One typeface across the app, self-hosted at build time.
const appFont = Geist({ subsets: ["latin"], variable: "--font-app", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://amotcx.com"),

  title: "AMOTCX – USDT to INR Settlements",

  description:
    "AMOTCX is a secure settlement platform for fast USDT to INR conversions with clear rates, reliable verification, and responsive support.",
  category: "finance",
  robots: {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
  },
},
  verification: {
    google: "lfEhUyPeK3Hjx594K1rz_sNLp63KTBBzfU3hj1OSUb0",
  },

  keywords: [
    "AMOTCX",
    "Airdrop Mania Otc",
    "Airdrop Mania OTC",
    "USDT to INR",
    "p2p",
    "usdt p2p",
    "usdt to inr p2p",
    "usdt to inr otc",
    "usdt to inr convert",
    "digital asset settlement",
    "Airdrop Mania",
    "inr to usdt",
    "OTC settlement",
    "OTC settlement platform",
    "stablecoin settlement",
    "crypto off-ramp",
    "OTC desk India",
    "verified settlement",
    "INR settlement",
  ],

  authors: [{ name: "AMOTCX" }],
  creator: "AMOTCX",
  applicationName: "AMOTCX",

  alternates: {
    canonical: "/",
  },

  icons: {
    icon: [
      { url: "/brand-logo.png", sizes: "512x512", type: "image/png" },
      { url: "/icon-dark-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      {
        url: "/apple-icon.png",
        sizes: "472x472",
        type: "image/png",
      },
    ],
    shortcut: ["/icon-dark-32x32.png"],
  },

  manifest: "/manifest.webmanifest",

  openGraph: {
    title: "AMOTCX (Airdrop Mania)",
    description:
      "Fast, secure, and reliable USDT to INR settlements.",
    url: "https://amotcx.com",
    siteName: "AMOTCX",

    images: [
      {
        url: "/og-banner.webp",
        width: 1200,
        height: 630,
        alt: "AMOTCX settlement platform",
      },
    ],

    type: "website",
    locale: "en_IN",
  },

  twitter: {
    card: "summary_large_image",
    title: "AMOTCX – USDT to INR Settlements",
    description:
      "Fast INR ↔ stablecoin settlements and institutional-grade OTC platform.",
    images: ["/og-banner.webp"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0f14",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const savedTheme = cookieStore.get("amotcx-theme")?.value;
  const initialTheme: AppTheme = savedTheme === "dark" ? "dark" : "light";

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${initialTheme === "dark" ? "dark" : ""} ${appFont.variable} bg-background`}
      style={{ colorScheme: initialTheme }}
      data-scroll-behavior="smooth"
    >
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-background"
      >
  <Script
  id="organization-schema"
  type="application/ld+json"
    dangerouslySetInnerHTML={{
      __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Organization",
        "@id": "https://amotcx.com/#organization",
        name: "AMOTCX",
        alternateName: "Airdrop Mania OTC",
        url: "https://amotcx.com",
        logo: "https://amotcx.com/brand-logo.png",
        description:
          "Web3 OTC platform enabling seamless USDT to INR conversions.",
        foundingDate: "2023",
        sameAs: [
          "https://x.com/amotcx",
          "https://linkedin.com/company/amotcx",
          "https://github.com/amotcx",
          "https://t.me/amotcxCS",
        ],
      }),
    }}
  />
        <ThemeProvider initialTheme={initialTheme}>
          <RateProvider>
            <ClientDeploymentReloader />
            <ReferralCapture />
            {children}
          </RateProvider>
        </ThemeProvider>

        {process.env.NODE_ENV === "production" && <Analytics />}
        {process.env.NODE_ENV === "production" && <SpeedInsights />}
      </body>
    </html>
  );
}
