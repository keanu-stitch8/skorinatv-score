'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useScore } from '../../score/components/use-score';
import { statRows } from '../lib/stats';
import { artwork as canvas, group, inset, panel, panelPaddingY, scoreBoxes } from '../lib/stats-layout';
import { GenericBackground } from './generic-background';

/**
 * Overlay on the active match's artwork (1670×941 geometry). The artwork has empty score boxes and an
 * empty statistics panel; only those are drawn here. Home is on the left, in the home team's colour.
 */
function sidesFor(match) {
  const side = (key, color, align) => ({ key, color, align, bar: `linear-gradient(90deg, ${color}, ${color})` });
  return {
    left: side('home', match?.homeColor ?? '#2F6BFF', 'left'),
    right: side('away', match?.awayColor ?? '#E5364D', 'right'),
  };
}

/** Longest bar from the centre line, half of the track minus the centre gap. */
const barSpan = (panel.width - inset * 2) / 2 - 3;

function useCanvasScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / canvas.width, window.innerHeight / canvas.height));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return scale;
}

function share(a, b) {
  const total = (a ?? 0) + (b ?? 0);
  return total > 0 ? [(a ?? 0) / total, (b ?? 0) / total] : [0, 0];
}

async function fetchStats({ signal }) {
  const response = await fetch('/api/stats', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Statistik tidak tersedia.');
  return response.json();
}

/** Statistics of the stats source, refreshed every 15 seconds. The server caches the source for 20 seconds. */
function useStats(initial) {
  const { data } = useQuery({
    queryKey: ['stats'],
    queryFn: fetchStats,
    initialData: initial,
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  });
  return data;
}

/**
 * `{home, away}` values keyed by layer plus the graphic rows to draw. Rows whose layer the source does
 * not serve are left out; without a stats source every row stays and shows "–".
 */
function graphicData({ source, layers }) {
  const stats = { home: {}, away: {} };
  for (const entry of layers) {
    stats.home[entry.layer] = entry.home;
    stats.away[entry.layer] = entry.away;
  }
  const rows = source ? statRows.filter((row) => Object.hasOwn(stats.home, row.layer)) : statRows;
  return { stats, rows };
}

function display(row, stats) {
  const value = stats[row.layer];
  if (value == null) return '–';
  return row.detail && Object.hasOwn(stats, row.detail) ? `${value}(${stats[row.detail] ?? '–'})` : String(value);
}

function Value({ text, lead, side }) {
  return (
    <span
      className={`inline-flex h-[24px] items-center rounded-[5px] px-[7px] tabular-nums ${side.align === 'right' ? 'ml-auto' : ''}`}
      style={lead ? { background: side.color, boxShadow: `0 0 10px ${side.color}88` } : undefined}
    >
      {text}
    </span>
  );
}

function CardIcon({ color }) {
  return <span className="inline-block rounded-[3px] shadow-[0_0_8px_rgba(0,0,0,.6)]" style={{ width: group.cardIcon.width, height: group.cardIcon.height, background: color }} aria-hidden="true" />;
}

function Possession({ row, left, right, sides }) {
  const [l] = share(left, right);
  return (
    <div style={{ paddingInline: inset }}>
      <p className="m-0 text-center" style={{ fontSize: group.possessionLabelSize, lineHeight: `${group.textHeight}px` }}>{row.label}</p>
      <div className="flex overflow-hidden rounded-[6px] bg-white/10 font-semibold" style={{ marginTop: group.barGap, height: group.possessionBarHeight, fontSize: group.textSize }}>
        {left != null && right != null ? (
          <>
            <div className="flex items-center pl-[8px]" style={{ width: `${l * 100}%`, background: sides.left.bar }}>{left}%</div>
            <div className="flex flex-1 items-center justify-end pr-[8px]" style={{ background: sides.right.bar }}>{right}%</div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-between px-[8px]"><span>–</span><span>–</span></div>
        )}
      </div>
    </div>
  );
}

function StatRow({ row, left, right, sides }) {
  const l = left[row.layer];
  const r = right[row.layer];
  const [ls, rs] = share(l, r);
  const bar = 'absolute top-0 h-full rounded-full';

  return (
    <div style={{ paddingInline: inset }} aria-label={`${row.label}: ${display(row, left)} lawan ${display(row, right)}`}>
      <div className="flex items-center" style={{ height: group.textHeight, fontSize: group.textSize, lineHeight: `${group.textHeight}px` }}>
        <span className="flex" style={{ width: group.valueColumn }}><Value text={display(row, left)} lead={l > r} side={sides.left} /></span>
        <span className="flex flex-1 justify-center" aria-hidden="true">
          {row.icon ? <CardIcon color={row.icon === 'yellow' ? '#ffd21f' : '#ff1f2d'} /> : row.label}
        </span>
        <span className="flex" style={{ width: group.valueColumn }}><Value text={display(row, right)} lead={r > l} side={sides.right} /></span>
      </div>
      {!row.icon && (
        <div className="relative rounded-full bg-white/10" style={{ marginTop: group.barGap, height: group.barHeight }}>
          {ls > 0 && <span className={bar} style={{ right: 'calc(50% + 3px)', width: ls * barSpan, background: sides.left.bar, boxShadow: `0 0 6px ${sides.left.color}99` }} />}
          {rs > 0 && <span className={bar} style={{ left: 'calc(50% + 3px)', width: rs * barSpan, background: sides.right.bar, boxShadow: `0 0 6px ${sides.right.color}99` }} />}
        </div>
      )}
    </div>
  );
}

function ScoreDigit({ value, centre }) {
  return (
    <span
      className="absolute -translate-x-1/2 -translate-y-1/2 font-display leading-none font-black tabular-nums"
      style={{
        left: centre,
        top: scoreBoxes.y,
        fontSize: scoreBoxes.fontSize,
        backgroundImage: 'linear-gradient(180deg,#ffffff 0%,#f1f1f1 48%,#9c9c9c 52%,#e6e6e6 100%)',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        filter: 'drop-shadow(0 3px 2px rgba(0,0,0,.7))',
      }}
    >
      {value ?? '–'}
    </span>
  );
}

/** @param {{initial: import('../../score/types/scoreboard.js').ScoreboardSnapshot, initialStats: Awaited<ReturnType<typeof import('../queries/stats-query.js').getStats>>}} props */
export default function StatsGraphic({ initial, initialStats }) {
  const { snapshot } = useScore(initial);
  const { stats, rows } = graphicData(useStats(initialStats));
  const scale = useCanvasScale();
  const { match } = snapshot;
  const sides = sidesFor(match);
  const left = stats[sides.left.key];
  const right = stats[sides.right.key];

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
      {match && (
        <main
          className="relative shrink-0 overflow-hidden text-white"
          style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})` }}
          aria-label={`Statistik ${match.homeName} vs ${match.awayName}`}
        >
          {match.artworkUrl
            ? <img src={match.artworkUrl} alt="" className="absolute inset-0 h-full w-full" />
            : <GenericBackground match={match} />}

          <ScoreDigit value={snapshot.score[sides.left.key]} centre={scoreBoxes.left} />
          <ScoreDigit value={snapshot.score[sides.right.key]} centre={scoreBoxes.right} />

          <section className="absolute flex flex-col justify-evenly font-medium" style={{ ...panel, paddingBlock: panelPaddingY }}>
            {rows.map((row) => (row.kind === 'split'
              ? <Possession key={row.layer} row={row} left={left[row.layer]} right={right[row.layer]} sides={sides} />
              : <StatRow key={row.layer} row={row} left={left} right={right} sides={sides} />))}
          </section>
        </main>
      )}
    </div>
  );
}
