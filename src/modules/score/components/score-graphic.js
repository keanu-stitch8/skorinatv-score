'use client';

import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { artwork as canvas, bebasBaseline, digits, namesY, panel } from '../lib/score-layout';
import { useScore } from './use-score';

/** Solid white Bebas Neue digit; Photoshop's faux bold is matched with stroke and letter spacing. */
function Digit({ value, x }) {
  return (
    <span
      className="absolute -translate-x-1/2 leading-none tabular-nums"
      style={{
        left: x,
        top: digits.baseline - bebasBaseline * digits.fontSize,
        fontFamily: 'var(--font-bebas)',
        fontSize: digits.fontSize,
        letterSpacing: digits.faux,
        WebkitTextStroke: `${digits.faux}px white`,
      }}
    >
      {value ?? '–'}
    </span>
  );
}

/** Stand-in for a match without an uploaded artwork: same panel, names line and colon. */
function GenericBackground({ match }) {
  return (
    <div
      className="absolute inset-0"
      style={{
        background: `radial-gradient(ellipse at 15% 50%, ${match.homeColor}55, transparent 55%),
          radial-gradient(ellipse at 85% 50%, ${match.awayColor}55, transparent 55%),
          linear-gradient(180deg, #0b0f1c, #05070d)`,
      }}
      aria-hidden="true"
    >
      <p className="absolute inset-x-0 top-[96px] m-0 text-center text-[28px] font-semibold tracking-[.2em] text-white/70 uppercase">{match.competition}</p>
      <span className="absolute rounded-[36px] border-[3px] border-white/80 bg-white/10" style={panel} />
      <p className="absolute inset-x-0 m-0 -translate-y-1/2 text-center font-display text-[34px] font-black text-white uppercase" style={{ top: namesY }}>
        {match.homeName} <span className="text-[24px]">vs</span> {match.awayName}
      </p>
      {[495, 601].map((y) => (
        <span key={y} className="absolute -translate-1/2 rounded-[8px] bg-white" style={{ left: 960, top: y, width: 52, height: 52 }} />
      ))}
    </div>
  );
}

/** @param {{initial: import('../types/scoreboard.js').ScoreboardSnapshot}} props */
export default function ScoreGraphic({ initial }) {
  const { snapshot } = useScore(initial);
  const scale = useCanvasScale(canvas);
  const { match, score } = snapshot;

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
      {match && (
        <main
          className="relative shrink-0 overflow-hidden text-white"
          style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})` }}
          aria-label={`Skor ${match.homeName} ${score.home ?? '–'}, ${match.awayName} ${score.away ?? '–'}`}
        >
          {match.scoreArtworkUrl
            ? <img src={match.scoreArtworkUrl} alt="" className="absolute inset-0 h-full w-full" />
            : <GenericBackground match={match} />}
          <Digit value={score.home} x={digits.x.home} />
          <Digit value={score.away} x={digits.x.away} />
        </main>
      )}
    </div>
  );
}
