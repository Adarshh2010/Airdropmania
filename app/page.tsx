import { Geist } from "next/font/google";
import "@/components/home/home.css";
import { HomeNav } from "@/components/home/home-nav";
import { HomeFinalCta, HomeHero, HomeReviews } from "@/components/home/sections";
import { HomeCalculator, HomeFaq, HomeSwp } from "@/components/home/interactive";
import { HomeNetworks, HomeNumbers, HomeStory } from "@/components/home/story";
import { HomeFooter } from "@/components/home/home-footer";
import { ScrollReveal } from "@/components/home/motion";

// Self-hosted at build time by next/font: no runtime request to Google.
const sans = Geist({ subsets: ["latin"], variable: "--font-hp-sans", display: "swap" });

/**
 * The home page reads as one story: the promise (hero), where money can come
 * from (networks), how it becomes rupees (four chapters), proof, then tools
 * to try it (calculator, auto-withdraw), voices, answers and the ask.
 */
export default function HomePage() {
  return (
    <main className={`hp ${sans.variable} min-h-screen overflow-x-clip`}>
      <ScrollReveal />
      <HomeNav />
      <HomeHero />
      <HomeNetworks />
      <HomeStory />
      <HomeNumbers />
      <HomeCalculator />
      <HomeSwp />
      <HomeReviews />
      <HomeFaq />
      <HomeFinalCta />
      <HomeFooter />
    </main>
  );
}
