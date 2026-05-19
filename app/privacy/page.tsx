import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Privacy Policy | Airdrop Mania",
  description:
    "Privacy Policy for Airdrop Mania's USDT to INR OTC settlement platform.",
};

const sections = [
  {
    title: "1. Information We Collect",
    body: [
      "We collect the information needed to create your account, verify your identity, process settlements, prevent fraud, and provide support. This may include your name, email address, phone number, profile details, account status, support messages, and platform activity.",
      "We only ask for information that has a clear operational, security, verification, or compliance purpose.",
    ],
  },
  {
    title: "2. KYC and Verification Information",
    body: [
      "For higher limits or risk-sensitive transactions, we may collect KYC documents such as government ID proofs, submitted images or PDFs, document metadata, review status, and verification history.",
      "KYC information is handled with restricted internal access and secure storage practices. It is used to verify identity, prevent misuse, support compliance, and protect the integrity of settlements.",
    ],
  },
  {
    title: "3. Transaction Information",
    body: [
      "We collect transaction details such as selected network, USDT amount, INR amount, exchange rate, payout method, wallet address, transaction hash, order status, screenshots, timestamps, and settlement history.",
      "This information helps us match blockchain payments, process INR payouts, maintain records, resolve disputes, and detect unusual activity.",
    ],
  },
  {
    title: "4. Device, Browser, and Session Data",
    body: [
      "We may collect technical information such as device type, browser type, IP address, session identifiers, approximate location signals, page interactions, authentication state, and security logs.",
      "This data helps us keep accounts secure, improve mobile performance, detect suspicious behavior, and maintain a reliable platform experience.",
    ],
  },
  {
    title: "5. Cookies and Local Storage",
    body: [
      "We use cookies, session storage, and local storage where necessary for authentication, rate display, performance, preferences, fraud prevention, and a smoother product experience.",
      "Some local data may help the platform feel faster, such as remembering recent rate settings or session context. You can control cookies through your browser settings, but disabling them may affect login and platform functionality.",
    ],
  },
  {
    title: "6. How We Use Information",
    body: [
      "We use information to operate the platform, verify users, process transactions, provide support, protect accounts, prevent fraud, improve reliability, comply with legal requirements, and communicate important service updates.",
      "We do not use your personal information for unrelated advertising profiles, and we do not sell user data.",
    ],
  },
  {
    title: "7. Security and Encryption",
    body: [
      "Airdrop Mania uses privacy-focused infrastructure, secure handling practices, access controls, and industry-standard protection systems to reduce risk and protect user information.",
      "Sensitive data is encrypted in transit, and secure storage practices are applied where appropriate. End-to-end encrypted handling may be used where supported by the relevant channel or provider. No system can be guaranteed perfect, but we design our processes to be careful, limited, and accountable.",
    ],
  },
  {
    title: "8. Restricted Internal Access",
    body: [
      "Access to user information is limited to authorized team members who need it for verification, support, settlement, security, or compliance work.",
      "We review access needs carefully and aim to keep internal visibility narrow, purposeful, and operationally justified.",
    ],
  },
  {
    title: "9. Fraud Prevention",
    body: [
      "We may review identity information, transaction patterns, device signals, payment details, blockchain references, and account activity to detect fraud, scams, unauthorized access, or policy violations.",
      "When risk is detected, we may pause a transaction, request additional verification, restrict an account, or preserve records as required for safety and compliance.",
    ],
  },
  {
    title: "10. Third-Party Integrations",
    body: [
      "We may use trusted service providers for infrastructure, authentication, storage, analytics, communication, payments, security, and operational tooling. These providers only receive information needed to perform their role.",
      "We expect partners and vendors to follow appropriate confidentiality, security, and data protection obligations.",
    ],
  },
  {
    title: "11. Legal Compliance",
    body: [
      "We may process, retain, or disclose information when required to comply with law, regulation, court order, law enforcement request, compliance review, fraud investigation, or to protect the rights and safety of users, the platform, and our partners.",
      "We aim to respond to legal requests carefully and only share information where there is a valid basis.",
    ],
  },
  {
    title: "12. Data Retention",
    body: [
      "We retain information for as long as needed to operate the service, maintain transaction records, meet legal or compliance obligations, resolve disputes, prevent fraud, and protect platform integrity.",
      "When information is no longer required, we may delete, anonymize, or securely archive it according to operational and legal requirements.",
    ],
  },
  {
    title: "13. Your Rights",
    body: [
      "Depending on applicable law, you may request access to your personal information, correction of inaccurate details, deletion of eligible data, or clarification about how your information is handled.",
      "Some information may need to be retained for compliance, fraud prevention, dispute resolution, or transaction recordkeeping even after an account deletion request.",
    ],
  },
  {
    title: "14. Account Deletion Requests",
    body: [
      "You may request account deletion through platform support. To protect users, we may verify your identity before processing the request.",
      "After review, we will delete or restrict eligible account data while retaining records that are necessary for legal, security, compliance, settlement, or fraud-prevention purposes.",
    ],
  },
  {
    title: "15. Changes to This Policy",
    body: [
      "We may update this Privacy Policy as our platform, technology, operations, or legal obligations evolve. The latest version will be posted on this page with the effective date.",
      "If changes materially affect how we handle your information, we will take reasonable steps to make the update clear.",
    ],
  },
  {
    title: "16. Contact",
    body: [
      "For privacy questions, account deletion requests, or data-related support, contact Airdrop Mania through the support options available on the platform.",
      "Please include your registered email and a clear description of your request so our team can review it efficiently.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background">
      <Navbar />
      <section className="px-4 pb-16 pt-28 sm:px-6 lg:px-8 lg:pt-32">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-[2rem] border border-border bg-white/80 p-6 shadow-sm sm:p-8 lg:p-10">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">
              Privacy Policy
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-[-0.04em] text-foreground sm:text-5xl">
              Privacy, security, and trust by design.
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-muted-foreground sm:text-lg">
              Airdrop Mania handles sensitive settlement information with care. This policy explains what we collect, why we collect it, and how we protect it.
            </p>
            <p className="mt-4 text-sm font-medium text-muted-foreground">
              Effective date: May 19, 2026
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              "We never sell user data.",
              "Sensitive data is handled with secure storage practices.",
              "Internal access is restricted and purpose-driven.",
            ].map((item) => (
              <div
                key={item}
                className="rounded-3xl border border-border bg-[#fbfaf7] p-5 text-sm font-medium leading-6 text-muted-foreground shadow-sm"
              >
                {item}
              </div>
            ))}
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
