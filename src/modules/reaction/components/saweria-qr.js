'use client';

import { useEffect, useState } from 'react';
import { saweria } from '../lib/bottom-layout';

/** @param {string | null} initialUrl */
export function useSaweriaUrl(initialUrl) {
  const [url, setUrl] = useState(initialUrl);

  useEffect(() => {
    const controller = new AbortController();
    let polling = false;
    const interval = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        const response = await fetch('/api/reaction/saweria', { cache: 'no-store', signal: controller.signal });
        if (response.ok) {
          const info = await response.json();
          if (!controller.signal.aborted) setUrl(info.url);
        }
      } catch {
        // Keep the current graphic during a connection failure and try again on the next poll.
      } finally {
        polling = false;
      }
    }, 15_000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  return url;
}

/** @param {{url: string | null}} props */
export function SaweriaQr({ url }) {
  if (!url) return null;
  const { card } = saweria;
  return (
    <div className="absolute overflow-hidden" style={{
      left: card.x,
      top: card.y,
      width: card.width,
      height: card.height,
      backgroundColor: '#fff',
      borderRadius: card.radius,
      padding: card.padding,
    }}>
      <img src={url} alt="QR Saweria" className="size-full object-contain" />
    </div>
  );
}
