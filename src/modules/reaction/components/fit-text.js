'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { capTop, fonts } from '../lib/reaction-layout';

/**
 * One line anchored at `x` by its centre (default), right edge, or left edge.
 * Text wider than `spec.maxWidth` is squeezed with scaleX around that anchor
 * (`offsetWidth` ignores transforms, so measuring stays stable).
 */
export function FitText({ x, spec, align = 'center', children }) {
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
  const shift = { center: 'translateX(-50%) ', right: 'translateX(-100%) ', left: '' }[align];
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
        transform: `${shift}scaleX(${scale})`,
        transformOrigin: `${align} top`,
      }}
    >
      {children}
    </span>
  );
}
