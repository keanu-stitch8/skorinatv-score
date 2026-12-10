/**
 * A script the browser runs while parsing the server HTML, before the first paint. React warns in development
 * when it renders a <script> on the client, so the client copy is inert `text/plain`; suppressHydrationWarning
 * covers the type mismatch. See node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md.
 */
export function InlineScript({ html }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
