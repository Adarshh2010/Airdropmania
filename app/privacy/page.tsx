import type { Metadata } from "next";
import { LegalDocument } from "@/components/public/legal-document";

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
      "Airdrop Mania uses privacy-focused systems, secure handling practices, access controls, and industry-standard protection measures to reduce risk and protect user information.",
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
      "We may use trusted service providers for hosting, authentication, storage, analytics, communication, payments, security, and operational tooling. These providers only receive information needed to perform their role.",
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
    <LegalDocument
      eyebrow="Privacy Policy"
      title="Privacy, security, and trust by design."
      intro="Airdrop Mania handles sensitive settlement information with care. This policy explains what we collect, why we collect it, and how we protect it."
      effectiveDate="May 19, 2026"
      sections={sections}
      highlights={["We never sell user data.", "Sensitive data is handled with secure storage practices.", "Internal access is restricted and purpose-driven."]}
    />
  );
}
