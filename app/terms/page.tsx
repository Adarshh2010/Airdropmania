import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Terms of Service | Airdrop Mania",
  description:
    "Terms of Service for Airdrop Mania's USDT to INR OTC settlement platform.",
};

const sections = [
  {
    title: "1. Eligibility",
    body: [
      "You must be at least 18 years old and legally capable of entering into a binding agreement to use Airdrop Mania. By creating an account or initiating a transaction, you confirm that the information you provide is accurate, current, and belongs to you.",
      "Our services are intended for users who can lawfully buy, sell, hold, or transfer digital assets in their jurisdiction. You are responsible for understanding and complying with the laws that apply to you.",
    ],
  },
  {
    title: "2. Account Verification and KYC",
    body: [
      "We may require identity verification, contact verification, payment method checks, and additional documents before enabling higher limits or processing certain transactions. KYC review helps protect users, prevent fraud, and keep settlements compliant.",
      "You agree to provide clear, authentic, and complete information. We may delay, reject, or limit access if verification is incomplete, inconsistent, or indicates elevated risk.",
    ],
  },
  {
    title: "3. Transaction Policies",
    body: [
      "A transaction begins when you submit an order through the platform. You must send the exact USDT amount to the wallet address and network shown for that order. Sending funds on the wrong network, sending a different token, or using an incorrect address may result in delay or permanent loss.",
      "Rates, limits, and settlement availability may change based on market conditions, liquidity, operational capacity, risk checks, and compliance requirements. The rate displayed at checkout is intended to give clear settlement expectations before you proceed.",
    ],
  },
  {
    title: "4. Settlement Processing",
    body: [
      "INR settlement is processed after the blockchain transfer is reviewed and matched with your order details. Processing time can vary based on network confirmations, bank rails, payout method, queue volume, and manual review requirements.",
      "We aim to keep settlements fast, transparent, and well-supported. If additional review is required, our team may contact you through your registered contact details or support channel.",
    ],
  },
  {
    title: "5. User Responsibilities",
    body: [
      "You are responsible for entering correct wallet, bank, UPI, transaction hash, and contact details. You must keep your account secure and notify us immediately if you suspect unauthorized access.",
      "You agree not to use the platform for unlawful activity, third-party laundering, mule accounts, impersonation, forged documents, sanctioned activity, or any transaction that hides the true source or ownership of funds.",
    ],
  },
  {
    title: "6. Restricted Activities",
    body: [
      "You may not attempt to bypass verification, manipulate rates, submit false information, abuse referral or rewards systems, interfere with platform security, scrape private data, or use automated systems in a way that harms reliability.",
      "Transactions connected to fraud, scams, stolen assets, prohibited goods, sanctions exposure, or suspicious activity may be paused, rejected, reported, or held for review where legally required.",
    ],
  },
  {
    title: "7. Fraud Prevention and Review",
    body: [
      "Airdrop Mania may review transactions, payment methods, documents, device signals, and account activity to detect fraud and protect users. This may include manual review by authorized team members.",
      "We may request additional information before completing a settlement. Failure to provide requested information may result in delays, limits, cancellation, or account restrictions.",
    ],
  },
  {
    title: "8. Platform Rights",
    body: [
      "We may update, pause, limit, or discontinue parts of the service when needed for security, compliance, operational reliability, liquidity management, or product improvements.",
      "We may refuse or cancel a transaction if it creates operational, legal, financial, security, or reputational risk. Where possible, we will communicate clearly and fairly.",
    ],
  },
  {
    title: "9. Service Availability",
    body: [
      "We work to keep the platform reliable, but no financial technology service is available at all times. Maintenance, banking delays, blockchain congestion, third-party outages, or security events may affect access or settlement timelines.",
      "Airdrop Mania is not responsible for delays caused by banks, blockchain networks, wallet providers, internet providers, infrastructure partners, or incorrect information submitted by the user.",
    ],
  },
  {
    title: "10. Risk Disclosure",
    body: [
      "Digital assets carry risk. Blockchain transfers are usually irreversible, and market prices may move quickly. You should only transact after reviewing the network, address, rate, amount, and payout details carefully.",
      "Airdrop Mania does not provide investment, tax, legal, or financial advice. Our service is focused on OTC settlement operations, not investment recommendations.",
    ],
  },
  {
    title: "11. Crypto Volatility Notice",
    body: [
      "USDT and INR settlement values may be affected by market liquidity, live USD/INR rates, spreads, banking conditions, and operational costs. The platform may use live market references and administrative controls to maintain reliable settlement pricing.",
      "If market conditions change sharply, we may pause new transactions, request confirmation, or adjust available rates before an order is accepted.",
    ],
  },
  {
    title: "12. Account Suspension",
    body: [
      "We may suspend, limit, or terminate access if we detect policy violations, suspicious activity, fraudulent documents, abuse, repeated failed verification, or legal/compliance concerns.",
      "Suspension does not remove your responsibility for completed or pending transactions, support requests, chargebacks, investigations, or obligations created before suspension.",
    ],
  },
  {
    title: "13. Limitation of Liability",
    body: [
      "To the maximum extent permitted by law, Airdrop Mania is not liable for indirect, incidental, special, consequential, or punitive damages, including lost profits, lost opportunities, market movement, banking delay, network delay, or user error.",
      "Our total liability for a specific transaction will not exceed the direct service amount connected to that transaction, except where applicable law requires otherwise.",
    ],
  },
  {
    title: "14. Compliance",
    body: [
      "We may maintain records, conduct checks, and cooperate with lawful requests from competent authorities. We may also update controls as regulations, banking expectations, and risk standards evolve.",
      "You agree not to use Airdrop Mania in any way that would cause us, our banking partners, infrastructure providers, or other users to breach applicable law or compliance obligations.",
    ],
  },
  {
    title: "15. Updates to These Terms",
    body: [
      "We may update these Terms from time to time to reflect product changes, legal requirements, or operational improvements. The updated version will be posted on this page with the latest effective date.",
      "Continuing to use the platform after updates means you accept the revised Terms.",
    ],
  },
  {
    title: "16. Contact and Support",
    body: [
      "For transaction questions, verification issues, or support requests, contact the Airdrop Mania support team through the support options available on the platform.",
      "We recommend including your registered email, order reference, transaction hash, and relevant screenshots so the team can review your request quickly.",
    ],
  },
];

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-background">
      <Navbar />
      <section className="px-4 pb-16 pt-28 sm:px-6 lg:px-8 lg:pt-32">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-[2rem] border border-border bg-white/80 p-6 shadow-sm sm:p-8 lg:p-10">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">
              Terms of Service
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-[-0.04em] text-foreground sm:text-5xl">
              Clear rules for secure USDT to INR settlement.
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-muted-foreground sm:text-lg">
              These Terms explain how Airdrop Mania works, what we expect from users, and how we protect the reliability of every settlement.
            </p>
            <p className="mt-4 text-sm font-medium text-muted-foreground">
              Effective date: May 19, 2026
            </p>
          </div>

          <div className="mt-8 rounded-[2rem] border border-border bg-[#fbfaf7] p-6 shadow-sm sm:p-8 lg:p-10">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">
              Our Story
            </p>
            <h2 className="mt-4 max-w-3xl text-3xl font-semibold tracking-[-0.035em] text-foreground">
              Built from trust, shaped by real customers.
            </h2>
            <div className="mt-5 space-y-5 text-base leading-8 text-muted-foreground">
              <p>
                Three years ago, Airdrop Mania began as a small Telegram channel serving people who needed a dependable way to settle USDT into INR. At that time, we did not imagine it would grow into a dedicated OTC infrastructure platform. The early days were simple: answer every message, verify every payment carefully, keep rates fair, and make sure no customer felt alone during settlement.
              </p>
              <p>
                What helped us grow was not noise or hype. It was customer trust, consistent support, transparent rates, and the discipline to treat every transaction with care. Users kept coming back because they wanted reliability, speed, and a team that stayed available when money was moving.
              </p>
              <p>
                Today, Airdrop Mania is trusted by 800+ clients across India and is known for secure settlements, responsive support, and transparent operations. We are proud that, to date, we have maintained a clean record with no unresolved payment issue. That standard matters to us because this business is built on confidence.
              </p>
              <p>
                Our goal is to build a seamless USDT to INR ecosystem for India, where fiat settlement feels easier, safer, and more professional for everyone. The platform exists because our users kept motivating us to build something stronger than a chat-based service: a reliable fintech experience with human support behind it.
              </p>
            </div>
          </div>

          <div className="mt-8 space-y-5">
            {sections.map((section) => (
              <section
                key={section.title}
                className="rounded-3xl border border-border bg-white/75 p-6 shadow-sm sm:p-8"
              >
                <h2 className="text-xl font-semibold tracking-[-0.02em] text-foreground">
                  {section.title}
                </h2>
                <div className="mt-4 space-y-4 text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
                  {section.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
