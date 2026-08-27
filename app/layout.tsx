import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';
import './globals.css';

const geist = Geist({
  variable: '--font-geist',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Nafi Otomotiv | Araç Yönetimi',
  description: 'Nafi Otomotiv araç, kusur, iş ve gider yönetimi.',
  applicationName: 'Nafi Otomotiv',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Nafi Otomotiv',
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#102a26',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body className={geist.variable}>{children}</body>
    </html>
  );
}
