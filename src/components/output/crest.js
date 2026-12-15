import { shortTeam } from '@/modules/config/lib/match';

/**
 * Team crest inside a box centred on x/y, ratio kept. Every output (/score, /stats, /reaction, /lineup) uses the
 * logos uploaded for the match, so artworks must not carry any. Without a logo, a `name` draws a shield in the team
 * `color` with the team's initials (the mockups' stand-in); without a name nothing is drawn.
 * @param {{url: string | null | undefined, x: number, y: number, width: number, height: number, shadow?: string, name?: string, color?: string}} props
 */
export default function Crest({ url, x, y, width, height, shadow, name, color }) {
  const box = { left: x - width / 2, top: y - height / 2, width, height, filter: shadow && `drop-shadow(${shadow})` };
  if (url) return <img src={url} alt="" className="absolute object-contain" style={box} />;
  if (!name) return null;
  const initials = shortTeam(name).slice(0, 3).toUpperCase();
  return (
    <svg viewBox="0 0 200 240" className="absolute" style={box} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <path d="M100 6 L190 30 V120 C190 178 150 214 100 234 C50 214 10 178 10 120 V30 Z" fill="white" />
      <path d="M100 20 L177 40 V120 C177 170 143 201 100 219 C57 201 23 170 23 120 V40 Z" fill={color ?? '#334155'} />
      <rect x="23" y="92" width="154" height="58" fill="white" />
      <text x="100" y="138" textAnchor="middle" fontFamily="var(--font-montserrat), Montserrat, sans-serif" fontWeight="900" fontSize={initials.length > 2 ? 46 : 54} fill={color ?? '#334155'}>{initials}</text>
    </svg>
  );
}

const resultLook = { MENANG: 'trophy', UNGGUL: 'arrow' };

/**
 * "MENANG" under the winner after full-time, "UNGGUL" under the side ahead while the match is on.
 * @returns {'MENANG' | 'UNGGUL' | null}
 */
export function resultFor(score, side) {
  const { home, away, status } = score;
  if (home == null || away == null || home === away) return null;
  const ahead = (side === 'home') === home > away;
  if (!ahead) return null;
  if (['FT', 'AET', 'PENS'].includes(status)) return 'MENANG';
  if (['LIVE', 'HT'].includes(status)) return 'UNGGUL';
  return null;
}

/** The result pill centred on x, its top at `top`, in the team colour. */
export function ResultBadge({ label, x, top, color, size = 24 }) {
  if (!label) return null;
  return (
    <span
      className="absolute flex -translate-x-1/2 items-center gap-2.5 rounded-[6px] font-display font-extrabold whitespace-nowrap text-white uppercase"
      style={{ left: x, top, height: size * 1.9, padding: `0 ${size * 0.75}px`, fontSize: size, letterSpacing: '0.08em', background: color, boxShadow: '0 8px 20px rgba(0,0,0,.35)' }}
    >
      {resultLook[label] === 'trophy'
        ? <svg viewBox="0 0 24 24" width={size * 0.9} height={size * 0.9} fill="currentColor" aria-hidden="true"><path d="M6 3h12v2h3v3a5 5 0 0 1-4.6 5A6 6 0 0 1 13 15.9V19h4v2H7v-2h4v-3.1A6 6 0 0 1 7.6 13 5 5 0 0 1 3 8V5h3zm0 4H5v1a3 3 0 0 0 1.3 2.5A6 6 0 0 1 6 9zm12 0v2a6 6 0 0 1-.3 1.5A3 3 0 0 0 19 8V7z" /></svg>
        : <svg viewBox="0 0 24 24" width={size * 0.8} height={size * 0.8} fill="currentColor" aria-hidden="true"><path d="M12 4l8 9h-5v7H9v-7H4z" /></svg>}
      {label}
    </span>
  );
}
