import { Bebas_Neue, Montserrat } from 'next/font/google';
import { connection } from 'next/server';
import StandingsGraphic from '../components/standings-graphic';
import { getStandings } from '../queries/standings-query';

const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });
const montserrat = Montserrat({ subsets: ['latin', 'latin-ext'], weight: ['600', '800', '900'], style: ['normal', 'italic'], variable: '--font-montserrat' });

/** The /standings output, with its first data rendered on the server. */
export default async function StandingsSection() {
  await connection();
  const initial = await getStandings();
  return (
    <div className={`${bebas.variable} ${montserrat.variable}`}>
      <StandingsGraphic initial={initial} />
    </div>
  );
}
