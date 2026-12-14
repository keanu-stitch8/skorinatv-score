import { Bebas_Neue, Montserrat } from 'next/font/google';
import LineupGraphic from '../../modules/lineup/components/lineup-graphic';
import { lineupSize } from '../../modules/lineup/lib/lineup-layout';
import { getLineup } from '../../modules/lineup/queries/lineup-query';

const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });
const montserrat = Montserrat({ subsets: ['latin', 'latin-ext'], weight: ['600', '800', '900'], style: ['normal', 'italic'], variable: '--font-montserrat' });

export const metadata = { title: 'Lineup | Skorina TV' };

/** `/lineup` is 1920×1080; `/lineup?size=4x3` is 2880×2160 for the videotron. */
export default async function LineupPage({ searchParams }) {
  const size = lineupSize((await searchParams).size);
  const initial = await getLineup();
  return (
    <div className={`${bebas.variable} ${montserrat.variable}`}>
      <LineupGraphic initial={initial} size={size} />
    </div>
  );
}
