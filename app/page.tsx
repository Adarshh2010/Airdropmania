import { Navbar } from "@/components/navbar";
import { Hero } from "@/components/hero";
import { TrustTicker } from "@/components/trust-ticker";
import { HowItWorks } from "@/components/how-it-works";
import { Calculator } from "@/components/calculator";
import { Reviews } from "@/components/reviews";
import { PaymentMethods } from "@/components/payment-methods";
import { FAQ } from "@/components/faq";
import { Footer } from "@/components/footer";

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <Navbar />

      <section id="home" className="scroll-mt-24">
        <Hero />
      </section>

      <TrustTicker />

      <section id="features" className="mobile-scroll-reveal scroll-mt-24">
        <HowItWorks />
      </section>

      <section id="sell-usdt" className="mobile-scroll-reveal scroll-mt-24">
        <Calculator />
      </section>

      <section id="support" className="mobile-scroll-reveal scroll-mt-24">
        <Reviews />
      </section>

      <PaymentMethods />

      <section id="faq" className="mobile-scroll-reveal scroll-mt-24">
        <FAQ />
      </section>

      <section id="contact" className="mobile-scroll-reveal scroll-mt-24">
        <Footer />
      </section>
    </main>
  );
}
