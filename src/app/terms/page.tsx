import type { Metadata } from 'next';
import LegalDocumentLayout from '@/components/LegalDocumentLayout';

export const metadata: Metadata = {
  title: 'Terms of Service | Inpay',
  description: 'Terms of service for the Inpay business management system.',
};
export const revalidate = 3600;

const sections = [
  { id: 'provider-and-scope', title: 'Provider and scope' },
  { id: 'authorized-use-and-accounts', title: 'Authorized use and accounts' },
  { id: 'customer-data-and-responsibilities', title: 'Customer data and responsibilities' },
  { id: 'service-availability-and-backups', title: 'Service availability and backups' },
  { id: 'fees-and-renewal', title: 'Fees and renewal' },
  { id: 'limits-and-termination', title: 'Limits and termination' },
  { id: 'governing-law-and-changes', title: 'Governing law and changes' },
  { id: 'contact', title: 'Contact' },
];

export default function TermsOfServicePage() {
  return (
    <LegalDocumentLayout
      title="Terms of Service"
      relatedHref="/privacy"
      relatedTitle="Privacy Policy"
      sections={sections}
    >
        <section id="provider-and-scope" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">1. Provider and scope</h2>
          <p className="text-gray-700">
            These terms apply to the Inpay payroll and inventory system operated by Inpay at [business address] (&quot;Provider&quot;). They take effect on October 1, 2026 for [eligible business users or customers].
          </p>
        </section>

        <section id="authorized-use-and-accounts" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">2. Authorized use and accounts</h2>
          <p className="text-gray-700">
            Users may use the system only for an authorized business purpose and must protect their administrator credentials and employee attendance PINs. The business is responsible for assigning appropriate access, reviewing account activity, and removing access when it is no longer needed.
          </p>
        </section>

        <section id="customer-data-and-responsibilities" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">3. Customer data and responsibilities</h2>
          <p className="text-gray-700">
            The business remains responsible for the accuracy and lawfulness of data it enters, notices and permissions required for that data, and compliance with employment, payroll, tax, privacy, and recordkeeping obligations. Specify data ownership, permitted processing, and any processor agreement here: [data and processing terms].
          </p>
        </section>

        <section id="service-availability-and-backups" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">4. Service availability and backups</h2>
          <p className="text-gray-700">
            Service availability, maintenance, support hours, backup frequency, recovery objectives, and any service-level commitment must be stated here: [availability and support terms]. Administrators should maintain secure backups and verify recovery procedures.
          </p>
        </section>

        <section id="fees-and-renewal" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">5. Fees and renewal</h2>
          <p className="text-gray-700">
            If the service is offered commercially, specify its plans, fees, taxes, payment terms, renewal, cancellation, refunds, and any trial period here: [commercial terms]. Do not publish this draft until these terms match the actual service.
          </p>
        </section>

        <section id="limits-and-termination" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">6. Limits and termination</h2>
          <p className="text-gray-700">
            Define prohibited use, suspension and termination grounds, data export and deletion after termination, warranty disclaimers, liability limits, and exceptions required by law here: [acceptable use and liability terms].
          </p>
        </section>

        <section id="governing-law-and-changes" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">7. Governing law and changes</h2>
          <p className="text-gray-700">
            These terms are governed by the laws of the Philippines, with disputes handled in [venue], subject to non-waivable local rights. Identify how users will be notified of material changes and when updated terms take effect: [change notice process].
          </p>
        </section>

        <section id="contact" className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900">8. Contact</h2>
          <p className="text-gray-700">
            Questions about these terms may be sent to{' '}
            <a
              href="mailto:sanpedro.daimler@gmail.com"
              className="text-Inpay-700 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-Inpay-700"
            >
              sanpedro.daimler@gmail.com
            </a>
            .
          </p>
        </section>
    </LegalDocumentLayout>
  );
}
