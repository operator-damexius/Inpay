import type { Metadata } from 'next';
import LegalDocumentLayout from '@/components/LegalDocumentLayout';

export const metadata: Metadata = {
  title: 'Privacy Policy | Inpay',
  description: 'Privacy policy for the Inpay business management system.',
};
export const revalidate = 3600;

const sections = [
  { id: 'who-is-responsible', title: 'Who is responsible' },
  { id: 'information-handled', title: 'Information handled' },
  { id: 'how-information-is-used', title: 'How information is used' },
  { id: 'legal-grounds-and-disclosures', title: 'Legal grounds and disclosures' },
  { id: 'retention-and-deletion', title: 'Retention and deletion' },
  { id: 'security-and-cookies', title: 'Security and cookies' },
  { id: 'privacy-choices-and-contact', title: 'Privacy choices and contact' },
  { id: 'changes', title: 'Changes' },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentLayout
      title="Privacy Policy"
      relatedHref="/terms"
      relatedTitle="Terms of Service"
      sections={sections}
    >
        <section id="who-is-responsible" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">1. Who is responsible</h2>
          <p className="text-gray-700">
            Inpay (&quot;we&quot;) operates this business management system for [business purpose]. Our business address is [business address]. For privacy questions, contact us at{' '}
            <a
              href="mailto:sanpedro.daimler@gmail.com"
              className="text-Inpay-700 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700"
            >
              sanpedro.daimler@gmail.com
            </a>
            .
          </p>
        </section>

        <section id="information-handled" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">2. Information handled</h2>
          <p className="text-gray-700">
            Depending on how the system is configured and used, it may contain business contact details, employee identifiers, payroll and attendance records, account credentials, employee attendance PINs (stored as salted hashes, never in plain text), inventory records, and audit or backup data. Do not enter sensitive information that is not needed for the stated business purpose.
          </p>
        </section>

        <section id="how-information-is-used" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">3. How information is used</h2>
          <p className="text-gray-700">
            Information is used to operate payroll, attendance, inventory, reporting, account security, support, and backup or recovery functions. Identify any additional analytics, communications, or third-party integrations here: [describe additional uses or state none].
          </p>
        </section>

        <section id="legal-grounds-and-disclosures" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">4. Legal grounds and disclosures</h2>
          <p className="text-gray-700">
            The business must identify the legal grounds that apply in each relevant jurisdiction. Information may be disclosed to authorized workforce members, hosting and database providers, professional advisers, or authorities where legally required. List the actual providers and any international data transfers here: [provider and transfer details].
          </p>
        </section>

        <section id="retention-and-deletion" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">5. Retention and deletion</h2>
          <p className="text-gray-700">
            Set and follow a retention schedule that accounts for payroll, tax, employment, and accounting requirements: [retention periods by record type]. Database backups may retain deleted records until the backup expires or is securely removed under [backup retention schedule].
          </p>
        </section>

        <section id="security-and-cookies" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">6. Security and cookies</h2>
          <p className="text-gray-700">
            We use access controls and session credentials to protect the system. No method of storage or transmission is completely secure; document the actual safeguards, incident process, and service providers here: [security and incident-response details]. Inpay uses a session cookie for administrator authentication; confirm the cookie behavior and list any other cookies or tracking technologies here: [cookie details].
          </p>
        </section>

        <section id="privacy-choices-and-contact" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">7. Privacy choices and contact</h2>
          <p className="text-gray-700">
            Applicable rights and complaint channels depend on the person&apos;s location and the business&apos;s role. Explain how people can request access, correction, deletion, or other applicable rights, and identify the relevant regulator: [rights request process and regulator]. Contact{' '}
            <a
              href="mailto:sanpedro.daimler@gmail.com"
              className="text-Inpay-700 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700"
            >
              sanpedro.daimler@gmail.com
            </a>{' '}
            for privacy requests.
          </p>
        </section>

        <section id="changes" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">8. Changes</h2>
          <p className="text-gray-700">
            We will update this notice when our practices or legal obligations change. The published version should include its effective date and a record of material changes.
          </p>
        </section>
    </LegalDocumentLayout>
  );
}
