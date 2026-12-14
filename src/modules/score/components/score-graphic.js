'use client';

import Crest from '@/components/output/crest';
import EventName from '@/components/output/event-name';
import FitLine from '@/components/output/fit-line';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { scoreStatus } from '../lib/periods';
import { artwork as canvas, bebasBaseline, colon, digits, logo, names, panel, status, teamX } from '../lib/score-layout';
import { useClockNow } from './use-live-clock';
import { useScore } from './use-score';

/** Solid white Bebas Neue number centred in its half of the panel. Photoshop's faux bold is matched with stroke. */
function Digit({ value, side }) {
  return (
    <span
      className="absolute -translate-x-1/2 leading-none tabular-nums"
      style={{
        left: digits.x[side],
        top: digits.baseline - bebasBaseline * digits.fontSize,
        fontFamily: 'var(--font-bebas)',
        fontSize: digits.fontSize,
        WebkitTextStroke: `${digits.faux}px white`,
      }}
    >
      {value ?? '–'}
    </span>
  );
}

/** Border and colon of the score, drawn here so artworks stay plain backgrounds. */
function ScorePanel() {
  return (
    <div aria-hidden="true">
      <span
        className="absolute border-solid border-white bg-white/15"
        style={{ left: panel.left, top: panel.top, width: panel.width, height: panel.height, borderRadius: panel.radius, borderWidth: panel.border, boxShadow: '0 0 36px rgba(0, 0, 0, .35)' }}
      />
      {colon.y.map((y) => (
        <span key={y} className="absolute -translate-1/2 bg-white" style={{ left: colon.x, top: y, width: colon.size, height: colon.size, borderRadius: colon.radius }} />
      ))}
    </div>
  );
}

/** Stand-in for a match without an uploaded artwork. */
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
    />
  );
}

/** @param {{initial: import('../types/scoreboard.js').ScoreboardSnapshot}} props */
export default function ScoreGraphic({ initial }) {
  const { snapshot } = useScore(initial);
  const scale = useCanvasScale(canvas);
  const { match, score } = snapshot;
  const now = useClockNow(score);
  const statusText = match ? scoreStatus(score, match.kickoffLabel, now) : '';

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
          <EventName text={match.competition} />
          <FitLine spec={names} x={teamX.home}>{match.homeName}</FitLine>
          <FitLine spec={names} x={teamX.away}>{match.awayName}</FitLine>
          <Crest url={match.homeLogoUrl} x={teamX.home} {...logo} />
          <Crest url={match.awayLogoUrl} x={teamX.away} {...logo} />
          <ScorePanel />
          <Digit value={score.home} side="home" />
          <Digit value={score.away} side="away" />
          {statusText && <FitLine spec={status}><span role="status">{statusText}</span></FitLine>}
        </main>
      )}
    </div>
  );
}
