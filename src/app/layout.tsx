import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import SiteFooter from '@/components/SiteFooter';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display', display: 'swap' });

export const metadata: Metadata = {
  title: 'Inpay',
  description: 'Payroll and Inventory system',
  icons: {
    icon: '/inpay-logo.png',
    apple: '/inpay-logo.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} ${display.variable} flex min-h-screen flex-col`}>
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
