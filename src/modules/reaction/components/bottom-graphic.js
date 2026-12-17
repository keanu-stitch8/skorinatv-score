'use client';

import Crest from '@/components/output/crest';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { useClockNow } from '../../score/components/use-live-clock';
import { useScore } from '../../score/components/use-score';
import { reactionClock } from '../../score/lib/periods';
import { canvas, fonts, logo, teamNameBox, text } from '../lib/bottom-layout';
import DonationTicker from './donation-ticker';
import { FitText } from './fit-text';
import { SaweriaQr, useSaweriaUrl } from './saweria-qr';

/** Keep the area above the strip transparent even when the root layout sets a dark colour scheme. */
const transparentPage = 'html,body{background:transparent!important;color-scheme:normal!important}';

/**
 * A team name in the bar beside the score: in a box with room for two lines (`teamNameBox`), so a long name breaks
 * over two instead of being squeezed, centred in its half of the bar as in the bottom PSD.
 */
function TeamName({ side, children }) {
  const spec = text.teamName;
  const { left, top, width, height } = teamNameBox(side);
  return (
    <div className="absolute flex flex-col justify-center" style={{ left, top, width, height, alignItems: { right: 'flex-end', center: 'center', left: 'flex-start' }[spec.align[side]] }}>
      <span
        className="text-white uppercase"
        style={{
          fontFamily: fonts[spec.font],
          fontWeight: spec.weight,
          fontSize: spec.size,
          lineHeight: spec.lineHeight,
          letterSpacing: spec.faux,
          WebkitTextStroke: `${spec.faux}px white`,
          textShadow: spec.shadow,
          textAlign: spec.align[side],
          textWrap: 'balance',
        }}
      >
        {children}
      </span>
    </div>
  );
}

/**
 * @param {{
 *   initial: import('../../score/types/scoreboard.js').ScoreboardSnapshot,
 *   initialDonationFeed: import('../lib/donations.js').DonationFeed,
 *   initialSaweria: import('../../config/services/config-service.js').SaweriaInfo,
 * }} props
 */
export default function BottomGraphic({ initial, initialDonationFeed, initialSaweria }) {
  const { snapshot } = useScore(initial);
  const { match, score } = snapshot;
  const scale = useCanvasScale(canvas);
  const { period, clock, additionalTime } = reactionClock(score, useClockNow(score));
  const url = useSaweriaUrl(initialSaweria.url);

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden">
      <style>{transparentPage}</style>
      <main
        className="relative shrink-0 overflow-hidden"
        style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})` }}
        aria-label={match ? `Bar bawah ${match.homeName} vs ${match.awayName}` : 'Bar bawah'}
      >
        <img src="/bottom/strip.png" alt="" className="absolute inset-0 size-full" />
        {match && (
          <>
            <Crest url={match.homeLogoUrl} {...logo} x={logo.x.home} />
            <Crest url={match.awayLogoUrl} {...logo} x={logo.x.away} />
            <TeamName side="home">{match.homeName}</TeamName>
            <TeamName side="away">{match.awayName}</TeamName>
            <FitText x={text.score.x.home} spec={text.score}>{String(score.home ?? '–')}</FitText>
            <FitText x={text.score.x.colon} spec={text.score}>:</FitText>
            <FitText x={text.score.x.away} spec={text.score}>{String(score.away ?? '–')}</FitText>
            <FitText x={text.clock.x} spec={text.clock}>{[clock, additionalTime].filter(Boolean).join('  ')}</FitText>
            <FitText x={text.period.x} spec={text.period}>{period.toUpperCase()}</FitText>
          </>
        )}
        <SaweriaQr url={url} />
        <DonationTicker initial={initialDonationFeed} />
      </main>
    </div>
  );
}
