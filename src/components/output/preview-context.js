'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';

/**
 * True inside /pratinjau: an output drawn from one match's settings for the /matches thumbnails. Its data hooks keep
 * the server-rendered data and never poll, so the active match's feed does not replace it.
 */
const PreviewContext = createContext(false);

export function PreviewProvider({ children }) {
  const output = useRef(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    // Keep the output laid out for canvas and text measurements while its assets load.
    let cancelled = false;
    const images = Array.from(output.current.querySelectorAll('img'), (image) => image.decode());
    Promise.all([document.fonts.ready, ...images]).then(
      () => { if (!cancelled) setState('ready'); },
      () => { if (!cancelled) setState('failed'); },
    );
    return () => { cancelled = true; };
  }, []);

  return (
    <PreviewContext.Provider value>
      <div ref={output} data-preview-state={state} className={state === 'ready' ? undefined : 'invisible'}>
        {children}
      </div>
    </PreviewContext.Provider>
  );
}

export function usePreview() {
  return useContext(PreviewContext);
}
