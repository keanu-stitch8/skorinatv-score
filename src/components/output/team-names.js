'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { montserratBaseline } from '@/modules/score/lib/score-layout';
import { fitTeamNames, teamNameBaselines } from '@/modules/score/lib/team-names';

const nameStyle = 'absolute font-display leading-none font-extrabold whitespace-nowrap uppercase';

/**
 * Both team names in white Montserrat ExtraBold capitals, each centred on `x[side]`, in one shared size
 * (`fitTeamNames`): a long name makes both smaller, and one still too long breaks over two lines instead of being
 * squeezed. A hidden probe in the same type measures each candidate line at `spec.fontSize`.
 * Used for the team names on /score and /stats.
 * @param {{home: string, away: string, x: {home: number, away: number}, spec: import('@/modules/score/lib/team-names').NameSpec}} props
 */
export default function TeamNames({ home, away, x, spec }) {
  const probe = useRef(null);
  const [fit, setFit] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const node = probe.current;
      if (!node) return;
      setFit(fitTeamNames({ home, away }, (text) => {
        node.textContent = text;
        return node.offsetWidth;
      }, spec));
    };
    measure();
    // Web fonts change the width once they load.
    document.fonts?.ready.then(measure);
  }, [home, away, spec]);

  const stroke = { letterSpacing: spec.faux, WebkitTextStroke: `${spec.faux}px white` };
  return (
    <>
      <span ref={probe} aria-hidden="true" className={`${nameStyle} invisible`} style={{ fontSize: spec.fontSize, ...stroke }} />
      {fit && ['home', 'away'].map((side) => {
        const baselines = teamNameBaselines(fit.lines[side].length, fit.size, spec);
        return (
          <span key={side} aria-label={side === 'home' ? home : away}>
            {fit.lines[side].map((line, index) => (
              <span
                key={line}
                aria-hidden="true"
                className={nameStyle}
                style={{
                  left: x[side],
                  top: baselines[index] - montserratBaseline * fit.size,
                  fontSize: fit.size,
                  transform: 'translateX(-50%)',
                  ...stroke,
                }}
              >
                {line}
              </span>
            ))}
          </span>
        );
      })}
    </>
  );
}
