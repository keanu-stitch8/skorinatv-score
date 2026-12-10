'use client';

import { useEffect, useState } from 'react';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { canvas, saweria } from '../lib/reaction-layout';

const transparentPage = 'html,body{background:transparent!important;color-scheme:normal!important}';

/** @param {{initial: import('../../config/services/config-service.js').SaweriaInfo}} props */
export default function SaweriaGraphic({ initial }) {
  const [url, setUrl] = useState(initial.url);
  const scale = useCanvasScale(canvas);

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

  const { frame, card } = saweria;
  return (
    <>
      <style>{transparentPage}</style>
      {url && (
        <div className="fixed inset-0 flex items-center justify-center overflow-hidden">
          <main className="relative shrink-0 overflow-hidden" style={{ ...canvas, transform: `scale(${scale})` }} aria-label="Saweria">
            <img src="/reaction/saweria-frame.png" alt="" className="absolute" style={{
              left: frame.x, top: frame.y, width: frame.width, height: frame.height,
            }} />
            <img src={url} alt="QR Saweria" className="absolute object-contain" style={{
              left: card.x, top: card.y, width: card.width, height: card.height, borderRadius: card.radius, padding: card.padding,
            }} />
          </main>
        </div>
      )}
    </>
  );
}
