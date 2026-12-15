import { shortTeam } from '../../config/lib/match';
import { header, panel, scoreBoxes } from '../lib/stats-layout';

const ink = '#0b0f1c';

/** A team's box: its colour from the outer edge to the ribbon, the initials on the outer half. */
function TeamBox({ side, name, color, lead }) {
  const home = side === 'home';
  const centre = home ? scoreBoxes.left : scoreBoxes.right;
  const left = home ? header.ribbon.left - header.outer : header.ribbon.right;
  const { digitBox } = header;
  return (
    <>
      <span
        className="absolute"
        style={{ left, top: header.top, width: header.outer, height: header.height, background: color, borderRadius: home ? '26px 0 0 26px' : '0 26px 26px 0' }}
      />
      {lead && (
        <span className="absolute rounded-[14px] bg-white" style={{ left: centre - digitBox.width / 2, top: header.top + (header.height - digitBox.height) / 2, width: digitBox.width, height: digitBox.height }} />
      )}
      <span
        className="absolute -translate-x-1/2 font-display text-[34px] font-black text-white uppercase"
        style={{ left: home ? left + 58 : left + header.outer - 58, top: header.top + header.height / 2 - 21, lineHeight: '42px' }}
      >
        {shortTeam(name).slice(0, 3)}
      </span>
    </>
  );
}

/** Stand-in artwork for a match without an upload: same geometry, so scores and the panel land in place. */
export function GenericBackground({ match, leader }) {
  const { ribbon } = header;
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: `radial-gradient(ellipse at 15% 55%, ${match.homeColor}55, transparent 55%),
          radial-gradient(ellipse at 85% 55%, ${match.awayColor}55, transparent 55%),
          linear-gradient(180deg, #0b0f1c, #05070d)`,
      }}
      aria-hidden="true"
    >
      <TeamBox side="home" name={match.homeName} color={match.homeColor} lead={leader === 'home'} />
      <TeamBox side="away" name={match.awayName} color={match.awayColor} lead={leader === 'away'} />
      <span className="absolute" style={{ left: ribbon.left, top: header.top, width: ribbon.right - ribbon.left, height: ribbon.bottom - header.top, background: ink, borderRadius: '0 0 26px 26px' }} />
      <p
        className="absolute m-0 text-center font-display text-[44px] leading-[42px] font-black text-white uppercase"
        style={{ left: ribbon.left, width: ribbon.right - ribbon.left, top: header.top + 20 }}
      >
        Statistik<br />Pertandingan
      </p>
      <span className="absolute rounded-[36px] border-2 border-white/15" style={{ ...panel, background: 'rgba(11,15,28,.82)' }} />
    </div>
  );
}

export const leadInk = ink;
