'use client';

import { useEffect, useState } from 'react';
import { usePreview } from '@/components/output/preview-context';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { canvas, hostSlots, text } from '../lib/reaction-layout';
import { FitText } from './fit-text';

/**
 * The root layout paints <html> dark (class and inline color-scheme). vMix keys the camera boxes through
 * the page's alpha, so this page must be transparent: `!important` beats the inline style, and an unlayered
 * rule beats Tailwind's layered utilities.
 */
const transparentPage = 'html,body{background:transparent!important;color-scheme:normal!important}';

/** Keep the preview on the operator's draft even when another match is live. */
function useReaction(initial) {
  const [reaction, setReaction] = useState(initial);
  const preview = usePreview();

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    let polling = false;
    const interval = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        const response = await fetch('/api/reaction', { cache: 'no-store', signal: controller.signal });
        if (response.ok) {
          const next = await response.json();
          if (!controller.signal.aborted) setReaction(next);
        }
      } catch {
        // Keep the current artwork and hosts during a connection failure.
      } finally {
        polling = false;
      }
    }, 5000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, [preview]);

  return reaction;
}

/** @param {{initial: Pick<Awaited<ReturnType<typeof import('../queries/reaction-query.js').getReaction>>, 'match' | 'hosts' | 'artwork'>}} props */
export default function ReactionGraphic({ initial }) {
  const { match, hosts, artwork } = useReaction(initial);
  const scale = useCanvasScale(canvas);

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden">
      <style>{transparentPage}</style>
      <main
        className="relative shrink-0 overflow-hidden"
        style={{ ...canvas, transform: `scale(${scale})` }}
        aria-label={match ? `Live reaction ${match.homeName} vs ${match.awayName}` : 'Live reaction'}
      >
        {artwork && (
          <>
            <img src={artwork.url} alt="" className="absolute inset-0 size-full" />
            {hostSlots(artwork.boxes).map((slot, i) => (
              <div key={i}>
                <FitText x={slot.x} spec={{ ...text.hostName, ...slot.name }}>{hosts[i]?.name.toUpperCase()}</FitText>
                <FitText x={slot.x} spec={{ ...text.hostIg, ...slot.ig }}>{hosts[i]?.ig && `@${hosts[i].ig}`}</FitText>
              </div>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
