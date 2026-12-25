import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Alexandria, IBM_Plex_Sans_Arabic } from 'next/font/google';

const body = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600'], variable: '--font-body', display: 'swap' });
const display = Alexandria({ subsets: ['arabic', 'latin'], variable: '--font-display', display: 'swap' });

export const metadata: Metadata = {
  title: 'Falcon HQ',
  description: 'أفكار وسكريبتات ومبيعات فالكون',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Falcon HQ', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
};

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content', themeColor: '#D4331C',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${body.variable} ${display.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
