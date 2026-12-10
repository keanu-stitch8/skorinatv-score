'use client';

import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { useClockNow } from '../../score/components/use-live-clock';
import { useScore } from '../../score/components/use-score';
import { reactionClock } from '../../score/lib/periods';
import { canvas, hostX, logo, text } from '../lib/reaction-layout';
import DonationTicker from './donation-ticker';
import { FitText } from './fit-text';

/**
 * The root layout paints <html> dark (class and inline color-scheme). vMix keys the camera boxes through
 * the page's alpha, so this page must be transparent: `!important` beats the inline style, and an unlayered
 * rule beats Tailwind's layered utilities.
 */
const transparentPage = 'html,body{background:transparent!important;color-scheme:normal!important}';

function Crest({ url, x }) {
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      className="absolute object-contain"
      style={{ left: x - logo.width / 2, top: logo.y - logo.height / 2, width: logo.width, height: logo.height }}
    />
  );
}

/**
 * @param {{
 *   initial: import('../../score/types/scoreboard.js').ScoreboardSnapshot,
 *   initialDonationFeed: import('../lib/donations.js').DonationFeed,
 * }} props
 */
export default function ReactionGraphic({ initial, initialDonationFeed }) {
  const { snapshot } = useScore(initial);
  const { match, score } = snapshot;
  const scale = useCanvasScale(canvas);
  const { period, clock, additionalTime } = reactionClock(score, useClockNow(score));
  const hosts = match?.hosts ?? [];

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden">
      <style>{transparentPage}</style>
      <main
        className="relative shrink-0 overflow-hidden"
        style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})` }}
        aria-label={match ? `Live reaction ${match.homeName} vs ${match.awayName}` : 'Live reaction'}
      >
        <img src="/reaction/background.png" alt="" className="absolute inset-0 size-full" />
        {match && (
          <>
            {hostX.map((x, i) => (
              <div key={x}>
                <FitText x={x} spec={text.hostName}>{hosts[i]?.name.toUpperCase()}</FitText>
                <FitText x={x} spec={text.hostIg}>{hosts[i] && `@${hosts[i].ig}`}</FitText>
              </div>
            ))}
            <Crest url={match.homeLogoUrl} x={logo.x.home} />
            <Crest url={match.awayLogoUrl} x={logo.x.away} />
            <FitText x={text.teamName.x.home} spec={text.teamName} align={text.teamName.align.home}>
              {match.homeName.toUpperCase()}
            </FitText>
            <FitText x={text.teamName.x.away} spec={text.teamName} align={text.teamName.align.away}>
              {match.awayName.toUpperCase()}
            </FitText>
            <FitText x={text.score.x.home} spec={text.score}>{String(score.home ?? '–')}</FitText>
            <FitText x={text.score.x.away} spec={text.score}>{String(score.away ?? '–')}</FitText>
            <FitText x={text.clock.x} spec={text.clock}>{[clock, additionalTime].filter(Boolean).join('  ')}</FitText>
            <FitText x={text.period.x} spec={text.period}>{period.toUpperCase()}</FitText>
          </>
        )}
        <DonationTicker initial={initialDonationFeed} />
      </main>
    </div>
  );
}
