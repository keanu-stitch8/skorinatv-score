import './globals.css';
import QueryProvider from './query-provider';

export const metadata = {
  title: 'Skorina TV',
  description: 'Scoreboard dan grafik statistik untuk podcast live reaction Skorina.',
};

export default function RootLayout({ children }) {
  return (
    // The operator shell may switch data-theme before hydration (stored light theme).
    <html lang="id" data-theme="dark" style={{ colorScheme: 'dark' }} className="bg-background font-sans text-foreground" suppressHydrationWarning>
      <body className="m-0"><QueryProvider>{children}</QueryProvider></body>
    </html>
  );
}
