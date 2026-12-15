'use client';

import { createContext, useContext } from 'react';

/**
 * True inside /pratinjau: an output drawn from one match's settings for the /config thumbnails. Its data hooks keep
 * the server-rendered data and never poll, so the active match's feed does not replace it.
 */
const PreviewContext = createContext(false);

export function PreviewProvider({ children }) {
  return <PreviewContext.Provider value>{children}</PreviewContext.Provider>;
}

export function usePreview() {
  return useContext(PreviewContext);
}
