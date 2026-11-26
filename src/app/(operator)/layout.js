import { Urbanist } from 'next/font/google';
import { themeScript } from '@/components/shell/theme';

const urbanist = Urbanist({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-urbanist' });

export default function OperatorLayout({ children }) {
  return (
    <div className={`${urbanist.variable} font-sans`}>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      {children}
    </div>
  );
}
