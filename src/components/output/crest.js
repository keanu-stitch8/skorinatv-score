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
