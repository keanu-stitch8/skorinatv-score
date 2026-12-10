'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import EventName from '@/components/output/event-name';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { scoreStatus } from '../lib/periods';
import { artwork as canvas, bebasBaseline, digits, montserratBaseline, names, panel, status } from '../lib/score-layout';
import { useClockNow } from './use-live-clock';
import { useScore } from './use-score';

/**
 * Solid white Bebas Neue score hugging the colon: `side` home is right-aligned, away left-aligned.
 * Photoshop's faux bold is matched with stroke; no letter spacing, so the trailing edge stays on the glyph.
 */
function Digit({ value, side }) {
  const edge = digits.edge[side];
  return (
    <span
      className="absolute leading-none tabular-nums"
      style={{
        ...(side === 'home' ? { right: canvas.width - edge } : { left: edge }),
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

/**
 * One centred line of white Montserrat ExtraBold capitals standing on `spec.baseline`. Wider than `spec.maxWidth`
 * it is squeezed with scaleX (`offsetWidth` ignores transforms, so measuring stays stable).
 */
function Line({ spec, children }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const fit = () => {
      const width = ref.current?.offsetWidth ?? 0;
      setScale(width > spec.maxWidth ? spec.maxWidth / width : 1);
    };
    fit();
    // Web fonts change the width once they load.
    document.fonts?.ready.then(fit);
  }, [children, spec.maxWidth]);

  return (
    <span
      ref={ref}
      className="absolute left-[960px] font-display leading-none font-extrabold whitespace-nowrap uppercase"
      style={{
        top: spec.baseline - montserratBaseline * spec.fontSize,
        fontSize: spec.fontSize,
        letterSpacing: spec.faux,
        WebkitTextStroke: `${spec.faux}px white`,
        transform: `translateX(-50%) scaleX(${scale})`,
        transformOrigin: 'center top',
      }}
    >
      {children}
    </span>
  );
}

/**
 * One team name hugging "vs": home right-aligned to its edge, away left-aligned. Wider than `names.maxWidth`
 * it is squeezed with scaleX towards that edge (`offsetWidth` ignores transforms, so measuring stays stable).
 */
function TeamName({ side, children }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const fit = () => {
      const width = ref.current?.offsetWidth ?? 0;
      setScale(width > names.maxWidth ? names.maxWidth / width : 1);
    };
    fit();
    // Web fonts change the width once they load.
    document.fonts?.ready.then(fit);
  }, [children]);

  const edge = names.edge[side];
  const home = side === 'home';
  return (
    <span
      ref={ref}
      className="absolute font-display leading-none font-extrabold whitespace-nowrap uppercase"
      style={{
        ...(home ? { right: canvas.width - edge } : { left: edge }),
        top: names.baseline - montserratBaseline * names.fontSize,
        fontSize: names.fontSize,
        WebkitTextStroke: `${names.faux}px white`,
        transform: `scaleX(${scale})`,
        transformOrigin: `${home ? 'right' : 'left'} top`,
      }}
    >
      {children}
    </span>
  );
}

/** Stand-in for a match without an uploaded artwork: same panel and colon. */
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
            ? (
              <>
                <img src={match.scoreArtworkUrl} alt="" className="absolute inset-0 h-full w-full" />
                <EventName text={match.competition} />
              </>
            )
            : <GenericBackground match={match} />}
          <TeamName side="home">{match.homeName}</TeamName>
          <span
            className="absolute -translate-x-1/2 font-display leading-none font-extrabold"
            style={{ left: 960, top: names.baseline - montserratBaseline * names.vsSize, fontSize: names.vsSize, WebkitTextStroke: `${names.faux}px white` }}
          >
            vs
          </span>
          <TeamName side="away">{match.awayName}</TeamName>
          <Digit value={score.home} side="home" />
          <Digit value={score.away} side="away" />
          {statusText && <Line spec={status}><span role="status">{statusText}</span></Line>}
        </main>
      )}
    </div>
  );
}
