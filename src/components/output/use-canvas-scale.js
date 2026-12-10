'use client';

import { useEffect, useState } from 'react';

/** Scale that fits a fixed-size output canvas into the window (vMix Browser inputs of any size). */
export function useCanvasScale({ width, height }) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / width, window.innerHeight / height));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [width, height]);
  return scale;
}
