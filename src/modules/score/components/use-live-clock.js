'use client';

import { useEffect, useState } from 'react';
import { liveClock } from '../lib/periods';

/** `liveClock` that ticks. The first render has no `now`, so server and browser HTML match. */
export function useLiveClock(score) {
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

  return liveClock(score, now);
}
