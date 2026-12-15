'use client';

import Crest, { ResultBadge, resultFor } from '@/components/output/crest';
import EventName from '@/components/output/event-name';
import FitLine from '@/components/output/fit-line';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { useClockNow } from '../../score/components/use-live-clock';
import { useScore } from '../../score/components/use-score';
import { scoreStatus } from '../../score/lib/periods';
import { defaultColors } from '../../config/lib/match';
import { statText as display, statBars, statLeader, statsView } from '../lib/stats';
import {
  artwork as canvas, group, groupPositions, logo, look, nunitoBaseline, panel, result, scoreBoxes, status, teamName,
} from '../lib/stats-layout';
import { GenericBackground, leadInk } from './generic-background';
import { useStats } from './use-stats';

/**
 * Overlay on the active match's artwork (1920×1080 geometry, the designer's `Statistic Board.psd`). The artwork
 * has empty score boxes and an empty statistics panel; those, the crests, the match status under the heading and the
 * event name are drawn here. Home is on the left. Inside the panel each row has its values, a label, a bar in the
 * team colours and a marker beside the side ahead (`look` in stats-layout.js).
 * Score digits match the mockup's Photoshop faux bold with `faux` px of stroke and letter spacing.
 */
const cardColors = { yellow: '#fed11f', red: '#f0161f' };
const track = 'rgba(255, 255, 255, 0.16)';

/** Fades to transparent at both ends, as the mockup's dividers do. */
const dividerFade = 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.18) 20%, rgba(255,255,255,.3) 50%, rgba(255,255,255,.18) 80%, rgba(255,255,255,0) 100%)';

/** A value in Nunito Sans Black, centred on `x`, standing on `baseline`. */
function Value({ x, baseline, size, children }) {
  return (
    <span
      className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums"
      style={{ left: x, top: baseline - nunitoBaseline * size, fontSize: size, lineHeight: 1, fontFamily: 'var(--font-nunito)', fontWeight: 900 }}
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

/** Possession as one bar split at the home share, anything else as two halves growing out from the middle. */
function Bar({ bars, top, colors }) {
  const { left, right, gap, height } = look.bar;
  const width = right - left;
  if (bars.split != null) {
    const home = Math.round(width * bars.split);
    return (
      <span className="absolute flex overflow-hidden rounded-full" style={{ left, top, width, height }}>
        <span style={{ width: home, background: colors.home }} />
        <span className="flex-1" style={{ marginLeft: gap / 2, background: colors.away }} />
      </span>
    );
  }
  const half = (width - gap) / 2;
  return (
    <>
      <span className="absolute overflow-hidden rounded-full" style={{ left, top, width: half, height, background: track }}>
        <span className="absolute inset-y-0 right-0 rounded-full" style={{ width: half * bars.home, background: colors.home }} />
      </span>
      <span className="absolute overflow-hidden rounded-full" style={{ left: right - half, top, width: half, height, background: track }}>
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: half * bars.away, background: colors.away }} />
      </span>
    </>
  );
}

/** One line: values, label (with a card for the card rows), the bar under the label, the leader's marker, then the divider. */
function StatRow({ row, index, position, left, right, colors }) {
  const { baseline } = position;
  const size = index < look.valueSize.leadRows ? look.valueSize.lead : look.valueSize.rest;
  const valueBaseline = baseline + look.valueDrop;
  const bars = statBars(row, left, right);
  const leader = statLeader(row, left, right);
  // Every row but the cards keeps room for a bar, so labels line up whether or not the row has data yet.
  const labelBaseline = baseline - (row.icon ? 0 : look.label.raise);
  return (
    <div aria-label={`${row.label}: ${display(row, left)} lawan ${display(row, right)}`}>
      <div aria-hidden="true">
        {leader && (
          <span
            className="absolute rounded-full"
            style={{
              left: look.marker.x[leader] - look.marker.width / 2,
              top: valueBaseline - 0.36 * size - look.marker.height / 2,
              width: look.marker.width,
              height: look.marker.height,
              background: colors[leader],
            }}
          />
        )}
        <Value x={group.x.home} baseline={valueBaseline} size={size}>{display(row, left)}</Value>
        <Label baseline={labelBaseline} card={row.icon}>{row.icon ? row.label : row.short ?? row.label}</Label>
        {bars && <Bar bars={bars} top={baseline + look.bar.drop} colors={colors} />}
        <Value x={group.x.away} baseline={valueBaseline} size={size}>{display(row, right)}</Value>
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

/** Crest beside the panel (initials shield without a logo), the team name under it and MENANG/UNGGUL under that. */
function Team({ match, side, score, color }) {
  const name = match[`${side}Name`];
  return (
    <>
      <Crest url={match[`${side}LogoUrl`]} name={name} color={color} {...logo} x={logo.x[side]} />
      <FitLine spec={teamName} x={logo.x[side]}>{name}</FitLine>
      <ResultBadge label={resultFor(score, side)} x={logo.x[side]} top={result.top} color={color} size={result.fontSize} />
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

          <Team match={match} side="home" score={score} color={colors.home} />
          <Team match={match} side="away" score={score} color={colors.away} />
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
              <StatRow key={row.layer} row={row} index={index} position={positions[index]} left={stats.home} right={stats.away} colors={colors} />
            ))}
          </section>
        </main>
      )}
    </div>
  );
}
