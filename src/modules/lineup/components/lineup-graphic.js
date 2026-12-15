'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import EventName from '@/components/output/event-name';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { artwork as canvas, columns, header, panel, rowHeight, rows, title, type } from '../lib/lineup-layout';
import { groupByPosition } from '../lib/positions';
import { useLineup } from './use-lineup';

/** What each page shows. `group` is the list of a team's line-up. */
const pages = {
  starters: { group: 'starters', title: 'Starting XI', empty: 'Lineup belum tersedia' },
  substitutes: { group: 'substitutes', title: 'Cadangan', empty: 'Cadangan belum tersedia' },
};

/**
 * One line that fills its column, for player names and the coach, whose rows have no room for a second line: wider
 * text is squeezed with scaleX (`offsetWidth` ignores transforms).
 */
function Line({ size, className = '', children }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const fit = () => {
      const text = ref.current;
      if (!text) return;
      const room = text.parentElement.clientWidth;
      setScale(text.offsetWidth > room ? room / text.offsetWidth : 1);
    };
    fit();
    // Web fonts change the width once they load.
    document.fonts?.ready.then(fit);
  }, [children, size]);

  return (
    <span className="block min-w-0 flex-1">
      <span ref={ref} className={`inline-block origin-left whitespace-nowrap uppercase ${className}`} style={{ fontSize: size, lineHeight: 1.15, transform: `scaleX(${scale})` }}>
        {children}
      </span>
    </span>
  );
}

/** Players of one position under its label, with a divider above every group but the first. A bench has no label. */
function PositionGroup({ group, row, first }) {
  return (
    <section style={{ boxShadow: first ? undefined : 'inset 0 2px rgba(255, 255, 255, .55)' }}>
      {group.label && (
        <h2 className="m-0 flex items-end font-extrabold text-[#ffd8d8] uppercase" style={{ height: rows.heading, paddingBottom: 2, fontSize: type.label, lineHeight: 1 }}>
          {group.label}
        </h2>
      )}
      <ul className="m-0 list-none p-0">
        {group.players.map((player, i) => (
          <li key={i} className="flex items-center" style={{ height: row, gap: columns.gap, boxShadow: i ? 'inset 0 1px rgba(255, 255, 255, .16)' : undefined }}>
            <span className="shrink-0 text-right leading-none tabular-nums" style={{ width: columns.number, fontSize: type.number, fontFamily: 'var(--font-bebas)' }}>
              {player.number || '–'}
            </span>
            <Line size={type.name} className="font-extrabold">{player.name}</Line>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TeamPanel({ name, logoUrl, coach, groups, row, empty }) {
  return (
    <section
      aria-label={name}
      className="flex min-w-0 flex-1 flex-col border-solid border-white/85 bg-[#110407]/74"
      style={{ padding: `0 ${panel.padding}px`, borderRadius: panel.radius, borderWidth: panel.border, boxShadow: '0 0 36px rgba(255, 255, 255, .22)' }}
    >
      <header className="flex shrink-0 items-center" style={{ height: header.height, gap: header.gap, boxShadow: 'inset 0 -2px rgba(255, 255, 255, .65)' }}>
        {logoUrl && <img src={logoUrl} alt="" className="shrink-0 object-contain" style={header.crest} />}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* A long team name breaks over two lines (two lines and the coach still fit the 120 px header). */}
          <span className="block font-black uppercase" style={{ fontSize: header.name, lineHeight: 1.15, textWrap: 'balance' }}>{name}</span>
          {coach && <Line size={header.coach} className="font-semibold text-[#e5dcdc]">{`Pelatih: ${coach}`}</Line>}
        </div>
      </header>
      {groups.length
        ? (
          <div style={{ paddingTop: 10 }}>
            {groups.map((group, i) => <PositionGroup key={group.label} group={group} row={row} first={!i} />)}
          </div>
        )
        : <p className="m-0 grid flex-1 place-items-center text-center font-semibold text-white/80" style={{ fontSize: type.name }}>{empty}</p>}
    </section>
  );
}

/**
 * Starters or bench of both teams on one screen, grouped by position, home on the left, over the line-up artwork, or the
 * score artwork without one.
 * @param {{initial: Awaited<ReturnType<typeof import('../queries/lineup-query.js').getLineup>>, page: keyof typeof pages}} props
 */
export default function LineupGraphic({ initial, page }) {
  const { match, lineup } = useLineup(initial);
  const scale = useCanvasScale(canvas);
  const { group, title: heading, empty } = pages[page];
  const groups = { home: groupByPosition(lineup?.home[group] ?? []), away: groupByPosition(lineup?.away[group] ?? []) };
  const row = rowHeight([groups.home, groups.away]);
  const artworkUrl = match?.lineupArtworkUrl ?? match?.scoreArtworkUrl;

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
      {match && (
        <main
          className="relative shrink-0 overflow-hidden font-display text-white"
          style={{
            width: canvas.width,
            height: canvas.height,
            transform: `scale(${scale})`,
            background: `radial-gradient(ellipse at 15% 50%, ${match.homeColor}55, transparent 55%),
              radial-gradient(ellipse at 85% 50%, ${match.awayColor}55, transparent 55%),
              linear-gradient(180deg, #0b0f1c, #05070d)`,
          }}
          aria-label={`${heading} ${match.homeName} vs ${match.awayName}`}
        >
          {artworkUrl && <img src={artworkUrl} alt="" className="absolute inset-0 size-full" />}
          <EventName text={match.competition} />
          <h1 className="absolute inset-x-0 m-0 text-center leading-none font-black uppercase" style={{ top: title.top, fontSize: title.size }}>{heading}</h1>
          <div className="absolute flex" style={{ top: panel.top, bottom: panel.bottom, left: panel.side, right: panel.side, gap: panel.gap }}>
            {['home', 'away'].map((side) => (
              <TeamPanel key={side} name={match[`${side}Name`]} logoUrl={match[`${side}LogoUrl`]} coach={lineup?.[side].coach} groups={groups[side]} row={row} empty={empty} />
            ))}
          </div>
        </main>
      )}
    </div>
  );
}
