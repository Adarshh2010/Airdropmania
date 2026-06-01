import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Manrope } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { RateProvider } from "@/components/rate-provider";
import { ThemeProvider, type AppTheme } from "@/components/theme-provider";
import { ReferralCapture } from "@/components/referral-capture";
import Script from "next/script";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: new URL("https://amotcx.com"),

  title: "AMOTCX (Airdrop Mania) – USDT to INR OTC Settlements",

  description:
    "AMOTCX (Airdrop Mania) is a Web3 OTC infrastructure enabling seamless USDT to INR settlements for crypto traders. Our platform offers a secure, efficient, and user-friendly experience for P2P transactions, ensuring competitive rates and fast settlements. With AMOTCX, you can easily convert your USDT to INR without the hassle of traditional exchanges.",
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
    "crypto p2p",
    "Airdrop Mania",
    "inr to usdt",
    "crypto OTC",
    "Web3 OTC infrastructure",
    "stablecoin settlement",
    "crypto off-ramp",
    "OTC desk India",
    "p2p crypto",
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
      "Fast, secure and seamless USDT to INR OTC settlements.",
    url: "https://amotcx.com",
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
    description:
      "Fast INR ↔ stablecoin settlements and institutional-grade OTC platform.",
    images: ["/og-banner.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0E4F3B",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const savedTheme = cookieStore.get("amotcx-theme")?.value;
  const initialTheme: AppTheme = savedTheme === "light" ? "light" : "dark";

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${manrope.variable} ${initialTheme === "dark" ? "dark" : ""} bg-background`}
      style={{ colorScheme: initialTheme }}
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
          "https://t.me/amotcx",
        ],
      }),
    }}
  />
        <ThemeProvider initialTheme={initialTheme}>
          <RateProvider>
            <ReferralCapture />
            {children}
          </RateProvider>
        </ThemeProvider>

        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
