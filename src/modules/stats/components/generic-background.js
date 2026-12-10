import { cn } from 'cn';
import { artwork, panel, scoreBoxes } from '../lib/stats-layout';

const { box } = scoreBoxes;
const nameGap = 28;
const sideMargin = 69;

function TeamName({ name, color, align }) {
  const edge = align === 'right'
    ? { left: sideMargin, right: artwork.width - (scoreBoxes.left - box.width / 2 - nameGap) }
    : { left: scoreBoxes.right + box.width / 2 + nameGap, right: sideMargin };
  return (
    <p
      className={cn(
        'absolute m-0 flex items-center font-display text-[50px] leading-[1.02] font-black text-white uppercase',
        align === 'right' ? 'justify-end border-r-[12px] pr-6 text-right' : 'border-l-[12px] pl-6',
      )}
      style={{ ...edge, top: scoreBoxes.y - 50, height: 100, borderColor: color }}
    >
      {name}
    </p>
  );
}

/** Stand-in artwork for a match without an upload: same geometry, so scores and the panel land in place. */
export function GenericBackground({ match }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: `radial-gradient(ellipse at 15% 45%, ${match.homeColor}55, transparent 55%),
          radial-gradient(ellipse at 85% 45%, ${match.awayColor}55, transparent 55%),
          linear-gradient(180deg, #0b0f1c, #05070d)`,
      }}
      aria-hidden="true"
    >
      <p className="absolute inset-x-0 top-[50px] m-0 text-center text-[25px] font-semibold tracking-[.2em] text-white/70 uppercase">{match.competition}</p>
      <p className="absolute inset-x-0 top-[97px] m-0 text-center font-display text-[53px] font-black text-white uppercase">Statistik Pertandingan</p>
      <p className="absolute inset-x-0 top-[160px] m-0 text-center text-[28px] font-semibold text-white/80">{match.kickoffLabel}</p>
      <TeamName name={match.homeName} color={match.homeColor} align="right" />
      <TeamName name={match.awayName} color={match.awayColor} align="left" />
      {[scoreBoxes.left, scoreBoxes.right].map((x) => (
        <span key={x} className="absolute rounded-[16px] border-2 border-white/25 bg-black/60" style={{ left: x - box.width / 2, top: scoreBoxes.y - box.height / 2, width: box.width, height: box.height }} />
      ))}
      <span className="absolute rounded-[36px] border-2 border-white/15 bg-black/55" style={panel} />
    </div>
  );
}
