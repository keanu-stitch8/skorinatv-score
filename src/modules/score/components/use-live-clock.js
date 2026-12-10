'use client';

import { useEffect, useState } from 'react';
import { liveClock } from '../lib/periods';

/**
 * Current time for a live clock, ticking only while a live score has a clock start. The first render has no
 * `now`, so server and browser HTML match.
 */
export function useClockNow(score) {
  const [now, setNow] = useState(null);
  const ticking = score.status === 'LIVE' && Boolean(score.clockStart);

  useEffect(() => {
    if (!ticking) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    // Four times a second, so a late timer never skips a second on screen.
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [ticking]);

  return now;
}

/** `liveClock` that ticks. */
export function useLiveClock(score) {
  return liveClock(score, useClockNow(score));
}
