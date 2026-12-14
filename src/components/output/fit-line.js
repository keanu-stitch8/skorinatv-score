'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { montserratBaseline } from '@/modules/score/lib/score-layout';

/**
 * One line of white Montserrat ExtraBold capitals centred on `x`, standing on `spec.baseline`. Wider than
 * `spec.maxWidth` it is squeezed with scaleX (`offsetWidth` ignores transforms, so measuring stays stable).
 * Used for the match status on /score and /stats, and the team names on /score.
 * @param {{spec: {baseline: number, fontSize: number, maxWidth: number, faux: number}, x?: number, children: React.ReactNode}} props
 */
export default function FitLine({ spec, x = 960, children }) {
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
      className="absolute font-display leading-none font-extrabold whitespace-nowrap uppercase"
      style={{
        left: x,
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
