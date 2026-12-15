'use client';

import Crest from '@/components/output/crest';
import EventName from '@/components/output/event-name';
import FitLine from '@/components/output/fit-line';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { useClockNow } from '../../score/components/use-live-clock';
import { useScore } from '../../score/components/use-score';
import { scoreStatus } from '../../score/lib/periods';
import { statText as display, statsView } from '../lib/stats';
import {
  arialBaseline, artwork as canvas, group, groupPositions, logo, nunitoBaseline, scoreBoxes, status, teamName,
} from '../lib/stats-layout';
import { GenericBackground } from './generic-background';
import { useStats } from './use-stats';

/**
 * Overlay on the active match's artwork (1920×1080 geometry, the designer's `Statistic Board.psd`). The artwork
 * has empty score boxes and an empty statistics panel; those, the crests, the match status under the heading and the
 * event name are drawn here. Home is on the left.
 * Every text layer of the mockup uses Photoshop's faux bold, matched with `faux` px of stroke and letter spacing.
 */
const swatchColors = { yellow: '#fed11f', red: '#f00000' };
const faux = (px) => ({ letterSpacing: px, WebkitTextStroke: `${px}px white` });

/** Fades to transparent at both ends, as the mockup's dividers do (sampled every ~24 px). */
const dividerFade = 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.34) 11%, rgba(255,255,255,.55) 19%, rgba(255,255,255,.81) 30%, rgba(255,255,255,.97) 42%, #fff 50%, rgba(255,255,255,.97) 58%, rgba(255,255,255,.8) 70%, rgba(255,255,255,.52) 81%, rgba(255,255,255,.3) 90%, rgba(255,255,255,0) 100%)';

/** One Arial line centred on `x`, sitting on `baseline`. */
function Text({ x, baseline, children }) {
  return (
    <span
      className="absolute -translate-x-1/2 whitespace-nowrap uppercase"
      style={{ left: x, top: baseline - arialBaseline * group.textSize, fontSize: group.textSize, lineHeight: 1, ...faux(1) }}
    >
      {children}
    </span>
  );
}

/** One line: home value, label (or card swatch), away value, then the divider. */
function StatRow({ row, position, left, right }) {
  const { baseline } = position;
  return (
    <div aria-label={`${row.label}: ${display(row, left)} lawan ${display(row, right)}`}>
      <div aria-hidden="true">
        <Text x={group.x.home} baseline={baseline}>{display(row, left)}</Text>
        {row.icon
          ? (
            <span
              className="absolute -translate-x-1/2"
              style={{ left: group.x.label, top: baseline + 4 - group.swatch.height, ...group.swatch, background: swatchColors[row.icon] }}
            />
          )
          : <Text x={group.x.label} baseline={baseline}>{row.label}</Text>}
        <Text x={group.x.away} baseline={baseline}>{display(row, right)}</Text>
        <span
          className="absolute h-px"
          style={{ left: group.divider.left, width: group.divider.right - group.divider.left, top: baseline + 11, background: dividerFade }}
        />
      </div>
    </div>
  );
}

/** Solid white Nunito Sans Black, centred in its score box. */
function ScoreDigit({ value, centre }) {
  return (
    <span
      className="absolute -translate-x-1/2 leading-none tabular-nums"
      style={{
        left: centre,
        top: scoreBoxes.baseline - nunitoBaseline * scoreBoxes.fontSize,
        fontFamily: 'var(--font-nunito)',
        fontWeight: 900,
        fontSize: scoreBoxes.fontSize,
        ...faux(2),
      }}
    >
      {value ?? '–'}
    </span>
  );
}

/** Crest beside the panel, or the team name when the match has no logo (the generic background already names the teams). */
function Team({ match, side }) {
  const url = match[`${side}LogoUrl`];
  if (url) return <Crest url={url} {...logo} x={logo.x[side]} />;
  return match.artworkUrl ? <FitLine spec={teamName} x={logo.x[side]}>{match[`${side}Name`]}</FitLine> : null;
}

/** @param {{initial: import('../../score/types/scoreboard.js').ScoreboardSnapshot, initialStats: Awaited<ReturnType<typeof import('../queries/stats-query.js').getStats>>}} props */
export default function StatsGraphic({ initial, initialStats }) {
  const { snapshot } = useScore(initial);
  const { stats, rows } = statsView(useStats(initialStats, { matchId: snapshot.match?.id }).stats);
  const scale = useCanvasScale(canvas);
  const { match, score } = snapshot;
  const positions = groupPositions(rows);
  const now = useClockNow(score);
  const statusText = match ? scoreStatus(score, match.kickoffLabel, now) : '';

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
      {match && (
        <main
          className="relative shrink-0 overflow-hidden text-white"
          style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})` }}
          aria-label={`Statistik ${match.homeName} vs ${match.awayName}`}
        >
          {match.artworkUrl
            ? (
              <>
                <img src={match.artworkUrl} alt="" className="absolute inset-0 h-full w-full" />
                <EventName text={match.competition} />
              </>
            )
            : <GenericBackground match={match} />}

          <Team match={match} side="home" />
          <Team match={match} side="away" />
          <ScoreDigit value={score.home} centre={scoreBoxes.left} />
          <ScoreDigit value={score.away} centre={scoreBoxes.right} />
          {statusText && <FitLine spec={status}><span role="status">{statusText}</span></FitLine>}

          <section className="absolute inset-0 font-[Arial,Helvetica,sans-serif]">
            {rows.map((row, index) => (
              <StatRow key={row.layer} row={row} position={positions[index]} left={stats.home} right={stats.away} />
            ))}
          </section>
        </main>
      )}
    </div>
  );
}
