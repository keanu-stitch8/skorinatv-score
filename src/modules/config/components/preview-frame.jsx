'use client';

import { useEffect, useRef, useState } from 'react';
import { Spinner } from '@/components/shadcn/spinner';

export function PreviewLoading({ failed = false }) {
  return (
    <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-[#090e19] text-sm font-medium text-slate-300">
      {!failed && <Spinner aria-hidden="true" className="text-[#ff6173]" />}
      {failed ? 'Gagal memuat pratinjau' : 'Memuat…'}
    </div>
  );
}

/** Keep one spinner mounted through navigation, hydration and image decoding. */
export function PreviewFrame({ src, title, transparent = false }) {
  const frame = useRef(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    const element = frame.current;
    let observer;
    function onLoad() {
      const doc = element.contentDocument;
      if (doc?.URL === 'about:blank') return;
      observer?.disconnect();
      const output = doc?.querySelector('[data-preview-state]');
      if (!output) return setState('failed');
      const sync = () => setState(output.dataset.previewState);
      sync();
      if (output.dataset.previewState === 'loading') {
        observer = new MutationObserver(sync);
        observer.observe(output, { attributeFilter: ['data-preview-state'] });
      }
    }
    // A cached iframe can finish before React attaches onLoad during hydration.
    if (element.contentDocument?.readyState === 'complete') onLoad();
    element.addEventListener('load', onLoad);
    return () => {
      element.removeEventListener('load', onLoad);
      observer?.disconnect();
    };
  }, []);

  return (
    <>
      <iframe
        ref={frame}
        src={src}
        title={title}
        loading="lazy"
        tabIndex={-1}
        className="pointer-events-none absolute inset-0 size-full border-0"
        style={transparent ? { colorScheme: 'normal' } : undefined}
      />
      {state !== 'ready' && <PreviewLoading failed={state === 'failed'} />}
    </>
  );
}
