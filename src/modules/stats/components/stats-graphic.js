'use client';

import Crest from '@/components/output/crest';
import EventName from '@/components/output/event-name';
import FitLine from '@/components/output/fit-line';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { useClockNow } from '../../score/components/use-live-clock';
import { useScore } from '../../score/components/use-score';
import { scoreStatus } from '../../score/lib/periods';
import { defaultColors } from '../../config/lib/match';
import { statText as display, statsView } from '../lib/stats';
import {
  artwork as canvas, group, groupPositions, logo, look, nunitoBaseline, panel, scoreBoxes, status, teamName,
} from '../lib/stats-layout';
import { GenericBackground, leadInk } from './generic-background';
import { useStats } from './use-stats';

/**
 * Overlay on the active match's artwork (1920×1080 geometry, the designer's `Statistic Board.psd`). The artwork
 * has empty score boxes and an empty statistics panel; those, the crests, the match status under the heading and the
 * event name are drawn here. Home is on the left. Inside the panel each row is text only: its values and a label
 * (`look` in stats-layout.js).
 * Score digits match the mockup's Photoshop faux bold with `faux` px of stroke and letter spacing.
 */
const cardColors = { yellow: '#fed11f', red: '#f0161f' };

/** Fades to transparent at both ends, as the mockup's dividers do. */
const dividerFade = 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.18) 20%, rgba(255,255,255,.3) 50%, rgba(255,255,255,.18) 80%, rgba(255,255,255,0) 100%)';

/** A value in Nunito Sans Black standing on `baseline`: home starts at its edge (left aligned), away ends at its edge (right aligned). */
function Value({ side, baseline, size, children }) {
  return (
    <span
      className={`absolute whitespace-nowrap tabular-nums ${side === 'away' ? '-translate-x-full' : ''}`}
      style={{ left: look.valueEdge[side], top: baseline - nunitoBaseline * size, fontSize: size, lineHeight: 1, fontFamily: 'var(--font-nunito)', fontWeight: 900 }}
    >
      {children}
    </span>
  );
}

/** The label in Montserrat Bold capitals, centred, its glyphs ending on `baseline` (Montserrat's baseline: 0.83 em in a line-height 1 box). */
function Label({ baseline, card, children }) {
  const { size } = look.label;
  return (
    <span
      className="absolute flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap uppercase"
      style={{ left: group.x.label, top: baseline - 0.83 * size, fontSize: size, lineHeight: 1, fontFamily: 'var(--font-montserrat)', fontWeight: 700, letterSpacing: '0.02em' }}
    >
      {card && (
        <span className="inline-block shrink-0 rotate-[8deg] rounded-[3px]" style={{ width: look.card.width, height: look.card.height, background: cardColors[card] }} />
      )}
      {children}
    </span>
  );
}

/** One line: values, label (with a card for the card rows), then the divider. */
function StatRow({ row, index, position, left, right }) {
  const { baseline } = position;
  const size = index < look.valueSize.leadRows ? look.valueSize.lead : look.valueSize.rest;
  const valueBaseline = baseline + look.valueDrop;
  return (
    <div aria-label={`${row.label}: ${display(row, left)} lawan ${display(row, right)}`}>
      <div aria-hidden="true">
        <Value side="home" baseline={valueBaseline} size={size}>{display(row, left)}</Value>
        <Label baseline={baseline} card={row.icon}>{row.icon ? row.label : row.short ?? row.label}</Label>
        <Value side="away" baseline={valueBaseline} size={size}>{display(row, right)}</Value>
        <span
          className="absolute h-px"
          style={{ left: group.divider.left, width: group.divider.right - group.divider.left, top: baseline + 11, background: dividerFade }}
        />
      </div>
    </div>
  );
}

/** Solid Nunito Sans Black, centred in its score box: white, or dark on the generic background's white box. */
function ScoreDigit({ value, centre, color = 'white' }) {
  return (
    <span
      className="absolute -translate-x-1/2 leading-none tabular-nums"
      style={{
        left: centre,
        top: scoreBoxes.baseline - nunitoBaseline * scoreBoxes.fontSize,
        fontFamily: 'var(--font-nunito)',
        fontWeight: 900,
        fontSize: scoreBoxes.fontSize,
        color,
        letterSpacing: 2,
        WebkitTextStroke: `2px ${color}`,
      }}
    >
      {value ?? '–'}
    </span>
  );
}

/** Crest beside the panel (initials shield without a logo) and the team name above it, beside the score. */
function Team({ match, side, color }) {
  const name = match[`${side}Name`];
  return (
    <>
      <Crest url={match[`${side}LogoUrl`]} name={name} color={color} {...logo} x={logo.x[side]} />
      <FitLine spec={teamName} x={logo.x[side]}>{name}</FitLine>
    </>
  );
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
  const colors = { home: match?.homeColor ?? defaultColors.home, away: match?.awayColor ?? defaultColors.away };
  const leader = score.home != null && score.away != null && score.home !== score.away ? (score.home > score.away ? 'home' : 'away') : null;
  const generic = !match?.artworkUrl;

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
      {match && (
        <main
          className="relative shrink-0 overflow-hidden text-white"
          style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})` }}
          aria-label={`Statistik ${match.homeName} vs ${match.awayName}`}
        >
          {generic
            ? <GenericBackground match={{ ...match, ...{ homeColor: colors.home, awayColor: colors.away } }} leader={leader} />
            : <img src={match.artworkUrl} alt="" className="absolute inset-0 h-full w-full" />}
          <EventName text={match.competition} date={match.kickoffLabel} />

          <Team match={match} side="home" color={colors.home} />
          <Team match={match} side="away" color={colors.away} />
          <ScoreDigit value={score.home} centre={scoreBoxes.left} color={generic && leader === 'home' ? leadInk : 'white'} />
          <ScoreDigit value={score.away} centre={scoreBoxes.right} color={generic && leader === 'away' ? leadInk : 'white'} />
          {statusText && <FitLine spec={status}><span role="status">{statusText}</span></FitLine>}

          <section className="absolute inset-0">
            <span
              aria-hidden="true"
              className="absolute"
              style={{
                left: panel.left + look.shade.inset,
                top: panel.top + look.shade.inset,
                width: panel.width - 2 * look.shade.inset,
                height: panel.height - 2 * look.shade.inset,
                borderRadius: look.shade.radius,
                background: look.shade.color,
              }}
            />
            {rows.map((row, index) => (
              <StatRow key={row.layer} row={row} index={index} position={positions[index]} left={stats.home} right={stats.away} />
            ))}
          </section>
        </main>
      )}
    </div>
  );
}
