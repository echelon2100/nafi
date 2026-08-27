import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';
import './globals.css';

const geist = Geist({
  variable: '--font-geist',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://nafi-otomotiv-arac-yonetimi.furkanozcl112.chatgpt.site'),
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
  openGraph: {
    title: 'Nafi Otomotiv | Araç Yönetimi',
    description: 'Araç, kusur, yapılacak iş, not ve gider yönetimi.',
    type: 'website',
    images: [{ url: 'https://nafi-otomotiv-arac-yonetimi.furkanozcl112.chatgpt.site/og.png', width: 1672, height: 941, alt: 'Nafi Otomotiv Araç Yönetimi' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nafi Otomotiv | Araç Yönetimi',
    description: 'Araç, kusur, yapılacak iş, not ve gider yönetimi.',
    images: ['https://nafi-otomotiv-arac-yonetimi.furkanozcl112.chatgpt.site/og.png'],
  },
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
