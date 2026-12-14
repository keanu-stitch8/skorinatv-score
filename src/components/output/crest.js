/**
 * Team crest inside a box centred on x/y, ratio kept. Every output (/score, /stats, /reaction, /lineup) uses the
 * logos uploaded for the match, so artworks must not carry any.
 * @param {{url: string | null | undefined, x: number, y: number, width: number, height: number, shadow?: string}} props
 */
export default function Crest({ url, x, y, width, height, shadow }) {
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      className="absolute object-contain"
      style={{ left: x - width / 2, top: y - height / 2, width, height, filter: shadow && `drop-shadow(${shadow})` }}
    />
  );
}
