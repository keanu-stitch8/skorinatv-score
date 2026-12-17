import { Bebas_Neue, Inter, Montserrat, Nunito_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { PreviewProvider } from '@/components/output/preview-context';
import { requireOperatorPage } from '../../../../modules/auth/page-guard';
import { publicMatch } from '../../../../modules/config/lib/match';
import { getMatch, pickReactionArtwork } from '../../../../modules/config/queries/config-query';
import LineupGraphic from '../../../../modules/lineup/components/lineup-graphic';
import ReactionGraphic from '../../../../modules/reaction/components/reaction-graphic';
import ScoreGraphic from '../../../../modules/score/components/score-graphic';
import { emptyState, toSnapshot } from '../../../../modules/score/services/score-service';
import StandingsGraphic from '../../../../modules/standings/components/standings-graphic';
import StatsGraphic from '../../../../modules/stats/components/stats-graphic';
import { layersFor } from '../../../../modules/stats/lib/catalog';

const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });
const montserrat = Montserrat({ subsets: ['latin', 'latin-ext'], weight: ['600', '700', '800', '900'], style: ['normal', 'italic'], variable: '--font-montserrat' });
const nunito = Nunito_Sans({ subsets: ['latin'], weight: ['500', '900'], variable: '--font-nunito' });
const inter = Inter({ subsets: ['latin'], weight: ['500', '600'] });

const parseJson = (text) => {
  try {
    return typeof text === 'string' ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
};

/** Host rows as typed, unchecked (a draft may still be incomplete): up to four `{name, ig}`. */
const draftHosts = (rows) => (Array.isArray(rows)
  ? rows.slice(0, 4).map((row) => ({ name: String(row?.name ?? '').slice(0, 24), ig: String(row?.ig ?? '').slice(0, 30) }))
  : null);

export const metadata = { title: 'Pratinjau | Skorina TV', robots: { index: false } };

/**
 * One output drawn from a stored match before kickoff (score –, stats –, line-up not out yet), for the thumbnails of
 * /matches. Nothing polls, so it never turns into the active match. Kinds: score, stats, lineup, cadangan, standings, reaction.
 */
export default async function PreviewPage({ params, searchParams }) {
  await requireOperatorPage();
  await connection();
  const { id, kind } = await params;
  const found = await getMatch(id).catch(() => null);
  if (!found) notFound();
  // `?hosts=` draws the host rows the operator is still typing on /matches (reaction only).
  const draft = draftHosts(parseJson((await searchParams).hosts));
  const stored = kind === 'reaction' && draft ? { ...found, hosts: draft } : found;

  const snapshot = { ...toSnapshot({ ...emptyState(), polling: false }, stored), source: null, error: null };
  const match = publicMatch(stored);
  const stats = {
    source: stored.statsSource || null,
    layers: layersFor(stored.statsSource).map(({ layer }) => ({ layer, home: null, away: null })),
    available: false, connected: false, error: null, matchId: stored.id,
  };
  const lineup = { match, source: null, available: false, lineup: null, error: null };

  const graphics = {
    score: <ScoreGraphic initial={snapshot} />,
    stats: <StatsGraphic initial={snapshot} initialStats={stats} />,
    lineup: <LineupGraphic initial={lineup} page="starters" />,
    cadangan: <LineupGraphic initial={lineup} page="substitutes" />,
    standings: <StandingsGraphic initial={{ match, available: false, standings: null, error: null }} />,
    reaction: kind === 'reaction' && <ReactionGraphic initial={{ match, hosts: match.hosts, artwork: await pickReactionArtwork(match) }} />,
  };
  if (!graphics[kind]) notFound();

  return (
    <div className={`${bebas.variable} ${montserrat.variable} ${nunito.variable} ${inter.className}`}>
      <PreviewProvider>{graphics[kind]}</PreviewProvider>
    </div>
  );
}
