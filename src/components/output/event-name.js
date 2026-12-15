'use client';

import { useLayoutEffect, useRef } from 'react';

/** Event name geometry on the 1920×1080 artwork: the top left corner, level with the channel logo at the right. */
export const eventName = { left: 80, centerY: 101, width: 560, fontSize: 27, lineHeight: 24, minFontSize: 18 };

/** Competition and kickoff on /score and /stats: two upright lines, as in the mockups. */
export const eventDate = { left: 80, nameBaseline: 99, dateBaseline: 132, nameSize: 30, dateSize: 21, width: 760 };

/**
 * Montserrat SemiBold Italic centred vertically on `eventName.centerY`. With `date` (the kickoff label) it becomes the
 * mockup's pair: the competition in ExtraBold capitals and the date under it, letter-spaced.
 */
export default function EventName({ text, date }) {
  if (date) return <EventWithDate text={text} date={date} />;
  return <EventLine text={text} />;
}

function EventWithDate({ text, date }) {
  const { left, nameBaseline, dateBaseline, nameSize, dateSize, width } = eventDate;
  return (
    <div className="absolute font-display text-white uppercase" style={{ left, top: 0, width }}>
      {text && (
        <p className="absolute m-0 truncate font-extrabold" style={{ top: nameBaseline - 0.83 * nameSize, fontSize: nameSize, lineHeight: 1, width, textShadow: '0 2px 10px rgba(0,0,0,.45)' }}>{text}</p>
      )}
      <p className="absolute m-0 font-semibold whitespace-nowrap text-white/90" style={{ top: dateBaseline - 0.83 * dateSize, fontSize: dateSize, lineHeight: 1, letterSpacing: '0.12em', textShadow: '0 2px 10px rgba(0,0,0,.45)' }}>{date}</p>
    </div>
  );
}

function EventLine({ text }) {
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
