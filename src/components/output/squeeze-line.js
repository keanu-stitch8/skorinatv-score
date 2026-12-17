'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/**
 * One line that fills its column, for player names, the coach and standings teams, whose rows have no room for a second line: wider
 * text is squeezed with scaleX (`offsetWidth` ignores transforms).
 */
export default function SqueezeLine({ size, className = '', children }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const fit = () => {
      const text = ref.current;
      if (!text) return;
      const room = text.parentElement.clientWidth;
      setScale(text.offsetWidth > room ? room / text.offsetWidth : 1);
    };
    fit();
    // Web fonts change the width once they load.
    document.fonts?.ready.then(fit);
  }, [children, size]);

  return (
    <span className="block min-w-0 flex-1">
      <span ref={ref} className={`inline-block origin-left whitespace-nowrap uppercase ${className}`} style={{ fontSize: size, lineHeight: 1.15, transform: `scaleX(${scale})` }}>
        {children}
      </span>
    </span>
  );
}
