'use client';

import Crest, { ResultBadge, resultFor } from '@/components/output/crest';
import EventName from '@/components/output/event-name';
import FitLine from '@/components/output/fit-line';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { scoreStatus } from '../lib/periods';
import { defaultColors } from '../../config/lib/match';
import {
  artwork as canvas, bebasBaseline, colon, digits, leadBox, logo, names, panel, result, status, teamX, underline,
} from '../lib/score-layout';
import { useClockNow } from './use-live-clock';
import { useScore } from './use-score';

const ink = '#0b0f1c';

/** Bebas Neue number centred in its half of the panel: white, or dark on the white box of the side ahead. Photoshop's faux bold is matched with stroke. */
function Digit({ value, side, lead }) {
  const color = lead ? ink : 'white';
  return (
    <span
      className="absolute -translate-x-1/2 leading-none tabular-nums"
      style={{
        left: digits.x[side],
        top: digits.baseline - bebasBaseline * digits.fontSize,
        fontFamily: 'var(--font-bebas)',
        fontSize: digits.fontSize,
        color,
        WebkitTextStroke: `${digits.faux}px ${color}`,
      }}
    >
      {value ?? '–'}
    </span>
  );
}

/** Border, colon, the white box of the side ahead and the team-colour bars, drawn here so artworks stay plain backgrounds. */
function ScorePanel({ leader, colors }) {
  const boxHeight = panel.height - 2 * leadBox.inset;
  return (
    <div aria-hidden="true">
      <span
        className="absolute border-solid"
        style={{
          left: panel.left, top: panel.top, width: panel.width, height: panel.height, borderRadius: panel.radius, borderWidth: panel.border,
          borderColor: 'rgba(255,255,255,.55)', background: 'rgba(11,15,28,.92)', boxShadow: '0 0 36px rgba(0, 0, 0, .35)',
        }}
      />
      {leader && (
        <span
          className="absolute bg-white"
          style={{
            left: leader === 'home' ? panel.left + leadBox.inset : panel.left + panel.width - leadBox.inset - leadBox.width,
            top: panel.top + leadBox.inset, width: leadBox.width, height: boxHeight, borderRadius: leadBox.radius,
          }}
        />
      )}
      {['home', 'away'].map((side) => (
        <span key={side} className="absolute rounded-full" style={{ left: digits.x[side] - underline.width / 2, top: underline.top, width: underline.width, height: underline.height, background: colors[side] }} />
      ))}
      {colon.y.map((y) => (
        <span key={y} className="absolute -translate-1/2" style={{ left: colon.x, top: y, width: colon.size, height: colon.size, borderRadius: colon.radius, background: '#d5d8e0' }} />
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
  const leader = score.home != null && score.away != null && score.home !== score.away ? (score.home > score.away ? 'home' : 'away') : null;
  const colors = { home: match?.homeColor ?? defaultColors.home, away: match?.awayColor ?? defaultColors.away };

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
          <EventName text={match.competition} date={match.kickoffLabel} />
          {['home', 'away'].map((side) => (
            <div key={side}>
              <FitLine spec={names} x={teamX[side]}>{match[`${side}Name`]}</FitLine>
              <Crest url={match[`${side}LogoUrl`]} name={match[`${side}Name`]} color={colors[side]} x={teamX[side]} {...logo} />
              <ResultBadge label={resultFor(score, side)} x={teamX[side]} top={result.top} color={colors[side]} size={result.fontSize} />
            </div>
          ))}
          <ScorePanel leader={leader} colors={colors} />
          <Digit value={score.home} side="home" lead={leader === 'home'} />
          <Digit value={score.away} side="away" lead={leader === 'away'} />
          {statusText && <FitLine spec={status}><span role="status">{statusText}</span></FitLine>}
        </main>
      )}
    </div>
  );
}
