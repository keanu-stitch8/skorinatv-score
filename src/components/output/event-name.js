'use client';

import { useLayoutEffect, useRef } from 'react';

/** Event name geometry on the 1920×1080 artwork: the top left corner, level with the channel logo at the right. */
export const eventName = { left: 80, centerY: 101, width: 560, fontSize: 27, lineHeight: 24, minFontSize: 18 };

/** Montserrat SemiBold Italic centred vertically on `eventName.centerY`. */
export default function EventName({ text }) {
  const ref = useRef(null);
  const { left, centerY, width, fontSize, lineHeight, minFontSize } = eventName;

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    let active = true;
    const fit = () => {
      if (!active) return;

      // Measure the full text before restoring the two-line clamp.
      element.style.webkitLineClamp = 'unset';
      let size = fontSize;
      element.style.fontSize = `${size}px`;
      while (size > minFontSize && element.offsetHeight > 2 * lineHeight) {
        size -= 1;
        element.style.fontSize = `${size}px`;
      }
      element.style.webkitLineClamp = '';
    };

    fit();
    document.fonts?.ready.then(fit);
    return () => { active = false; };
  }, [text, fontSize, lineHeight, minFontSize]);

  if (!text) return null;

  return (
    <div
      ref={ref}
      className="absolute line-clamp-2 -translate-y-1/2 text-left font-display font-semibold text-white uppercase italic"
      style={{ left, top: centerY, width, fontSize, lineHeight: `${lineHeight}px`, textWrap: 'balance', overflowWrap: 'anywhere' }}
    >
      {text}
    </div>
  );
}
