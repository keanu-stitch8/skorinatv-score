/** Operator tools and broadcast pages only: nothing here belongs in search results. */
export default function robots() {
  return { rules: { userAgent: '*', disallow: '/' } };
}
