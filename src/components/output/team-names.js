import { teamNameBox } from '@/modules/score/lib/team-names';

/**
 * Both team names in white Montserrat ExtraBold capitals, each in a box centred on `x[side]` with room for two lines
 * (`teamNameBox`). The same size on both sides; a name too wide for one line breaks over two instead of being
 * squeezed. Used for the team names on /score and /stats.
 * @param {{home: string, away: string, x: {home: number, away: number}, spec: import('@/modules/score/lib/team-names').NameSpec}} props
 */
export default function TeamNames({ home, away, x, spec }) {
  return ['home', 'away'].map((side) => {
    const { left, top, width, height, justify } = teamNameBox(spec, x[side]);
    return (
      <div key={side} className="absolute flex flex-col items-center" style={{ left, top, width, height, justifyContent: justify }}>
        <span
          className="font-display font-extrabold uppercase text-center"
          style={{
            fontSize: spec.fontSize,
            lineHeight: spec.lineHeight,
            letterSpacing: spec.faux,
            WebkitTextStroke: `${spec.faux}px white`,
            textWrap: 'balance',
          }}
        >
          {side === 'home' ? home : away}
        </span>
      </div>
    );
  });
}
