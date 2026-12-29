import type { Metadata, Viewport } from 'next';
import { withBasePath } from '@/lib/assetPath';
import './globals.css';

export const metadata: Metadata = {
  title: 'ورد آنلاین — ویرایشگر حرفه‌ای اسناد فارسی و انگلیسی',
  description:
    'واژه‌پرداز تحت وب فارسی و انگلیسی با ظاهر آشنای Microsoft Word، ذخیره‌سازی کاملاً محلی روی دستگاه شما، خروجی استاندارد DOCX و PDF، تقویم شمسی و کارکرد آفلاین PWA.',
  manifest: withBasePath('/manifest.webmanifest'),
  icons: {
    icon: [
      { url: withBasePath('/icons/icon.svg'), type: 'image/svg+xml' },
      { url: withBasePath('/icons/icon-192.png'), sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: withBasePath('/icons/apple-touch-icon.png'), sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'ورد آنلاین',
  },
};

export const viewport: Viewport = {
  themeColor: '#2B579A',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const baseFontCss = `
@font-face {
  font-family: 'Vazirmatn';
  src: url('${withBasePath('/fonts/vazirmatn/Vazirmatn-400.woff2')}') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'Vazirmatn';
  src: url('${withBasePath('/fonts/vazirmatn/Vazirmatn-500.woff2')}') format('woff2');
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'Vazirmatn';
  src: url('${withBasePath('/fonts/vazirmatn/Vazirmatn-700.woff2')}') format('woff2');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: baseFontCss }} />
      </head>
      <body className="antialiased selection:bg-[#2B579A]/25">{children}</body>
    </html>
  );
}
