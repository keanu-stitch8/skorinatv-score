'use client';

import { useEffect, useState } from 'react';
import { useScore } from '../../score/components/use-score';
import { statText as display, statsView } from '../lib/stats';
import { artwork as canvas, group, inset, panel, scoreBoxes } from '../lib/stats-layout';
import { GenericBackground } from './generic-background';
import { useStats } from './use-stats';

/**
 * Overlay on the active match's artwork (1670×941 geometry). The artwork has empty score boxes and an
 * empty statistics panel; only those are drawn here. Home is on the left. The rows follow the designer's
 * GT title: uppercase Arial, home values flush left, away values flush right, a divider under each row, card swatches.
 */
const swatchColors = { yellow: '#ffd21f', red: '#ff1f2d' };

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

/** One line: home value, label (or card swatch), away value. */
function StatRow({ row, left, right }) {
  const cell = { width: group.valueColumn };
  return (
    <div style={{ paddingInline: inset }} aria-label={`${row.label}: ${display(row, left)} lawan ${display(row, right)}`}>
      <div
        className="flex items-center border-b border-white/25 uppercase"
        style={{ height: group.rowHeight, fontSize: group.textSize, lineHeight: `${group.textHeight}px` }}
        aria-hidden="true"
      >
        <span className="text-left" style={cell}>{display(row, left)}</span>
        <span className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
          {row.icon
            ? <span style={{ ...group.swatch, background: swatchColors[row.icon] }} />
            : row.label}
        </span>
        <span className="text-right" style={cell}>{display(row, right)}</span>
      </div>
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
  const { stats, rows } = statsView(useStats(initialStats).stats);
  const scale = useCanvasScale();
  const { match } = snapshot;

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

          <ScoreDigit value={snapshot.score.home} centre={scoreBoxes.left} />
          <ScoreDigit value={snapshot.score.away} centre={scoreBoxes.right} />

          <section className="absolute flex flex-col justify-center font-[Arial,Helvetica,sans-serif]" style={panel}>
            {rows.map((row) => <StatRow key={row.layer} row={row} left={stats.home} right={stats.away} />)}
          </section>
        </main>
      )}
    </div>
  );
}
