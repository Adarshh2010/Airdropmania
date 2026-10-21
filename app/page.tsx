import { Geist } from "next/font/google";
import "@/components/home/home.css";
import { HomeNav } from "@/components/home/home-nav";
import {
  HomeAudience,
  HomeDestinations,
  HomeDevelopers,
  HomeFinalCta,
  HomeHero,
  HomeProof,
  HomeReviews,
  HomeSteps,
} from "@/components/home/sections";
import { HomeCalculator, HomeFaq, HomeSwp } from "@/components/home/interactive";
import { HomeFooter } from "@/components/home/home-footer";
import { ScrollReveal } from "@/components/home/motion";

// Self-hosted at build time by next/font: no runtime request to Google.
const sans = Geist({ subsets: ["latin"], variable: "--font-hp-sans", display: "swap" });

export default function HomePage() {
  return (
    <main className={`hp ${sans.variable} min-h-screen overflow-x-clip`}>
      <ScrollReveal />
      <HomeNav />
      <HomeHero />
      <HomeProof />
      <HomeSteps />
      <HomeDestinations />
      <HomeSwp />
      <HomeAudience />
      <HomeCalculator />
      <HomeReviews />
      <HomeDevelopers />
      <HomeFaq />
      <HomeFinalCta />
      <HomeFooter />
    </main>
  );
}
