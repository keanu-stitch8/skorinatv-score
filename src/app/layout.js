import { Urbanist } from 'next/font/google';
import Script from 'next/script';
import { themeScript } from '@/components/shell/theme';
import './globals.css';
import QueryProvider from './query-provider';

// Loaded at the root so dialogs and popovers, which portal to <body>, get the operator font too.
const urbanist = Urbanist({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-urbanist' });

export const metadata = {
  title: 'Skorina TV',
  description: 'Scoreboard dan grafik statistik untuk podcast live reaction Skorina.',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function RootLayout({ children }) {
  return (
    // The operator shell may switch data-theme before hydration (stored light theme).
    <html lang="id" data-theme="dark" style={{ colorScheme: 'dark' }} className={`${urbanist.variable} bg-background font-sans text-foreground`} suppressHydrationWarning>
      {/* Browser extensions (ColorZilla: cz-shortcut-listen) add attributes to body before hydration. */}
      <body className="m-0" suppressHydrationWarning>
        <Script id="operator-theme" strategy="beforeInteractive">{themeScript}</Script>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
