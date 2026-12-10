'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { capTop, fonts } from '../lib/reaction-layout';

/**
 * One line centred on `x` at a PSD position. Text wider than `spec.maxWidth` is squeezed with scaleX
 * (`offsetWidth` ignores transforms, so measuring stays stable).
 */
export function FitText({ x, spec, children }) {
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

  if (!children) return null;
  return (
    <span
      ref={ref}
      className="absolute whitespace-nowrap leading-none text-white"
      style={{
        left: x,
        top: spec.y - capTop[spec.font] * spec.size,
        fontFamily: fonts[spec.font],
        fontWeight: spec.weight,
        fontSize: spec.size,
        letterSpacing: spec.faux,
        WebkitTextStroke: spec.faux ? `${spec.faux}px white` : undefined,
        textShadow: spec.shadow,
        // A centre origin keeps squeezed text centred on x after the -50% shift.
        transform: `translateX(-50%) scaleX(${scale})`,
        transformOrigin: 'center top',
      }}
    >
      {children}
    </span>
  );
}
