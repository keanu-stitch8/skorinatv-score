'use client';

import { useLayoutEffect, useState } from 'react';

/** Scale that fits a fixed-size output canvas into the window (vMix Browser inputs of any size). */
export function useCanvasScale({ width, height }) {
  // The server doesn't know the viewport. Never paint a full-size canvas in a thumbnail before hydration.
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / width, window.innerHeight / height));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [width, height]);
  return scale;
}
