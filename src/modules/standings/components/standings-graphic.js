'use client';

import { useState } from 'react';
import Crest from '@/components/output/crest';
import EventName from '@/components/output/event-name';
import SqueezeLine from '@/components/output/squeeze-line';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { artwork as canvas, columns, header, panel, panelHeight, rowHeight, rowType, subtitle, title, type, zoneColors } from '../lib/standings-layout';
import { formatGoalDiff, standingsSubtitle } from '../mappers/betsapi-standings';
import { useStandings } from './use-standings';

const stats = [['Main', 'played'], ['M', 'win'], ['S', 'draw'], ['K', 'loss'], ['SG', 'goalDiff']];
const bebas = { fontFamily: 'var(--font-bebas)', lineHeight: 1 };

/**
 * BetsAPI CDN logo in a fixed-width cell; without one, the initials shield. The CDN answers a team it has no logo for
 * with a 1×1 transparent GIF (HTTP 200), so a loaded image that small counts as missing. The ref also catches an image
 * that finished loading before hydration, whose load event React never sees.
 */
function TeamLogo({ url, name, size, width }) {
  const [failed, setFailed] = useState(false);
  const check = (img) => {
    if (img?.complete && img.naturalWidth <= 1) setFailed(true);
  };
  return (
    <span className="relative shrink-0" style={{ width, height: size }}>
      {url && !failed
        ? <img ref={check} src={url} alt="" className="absolute inset-0 size-full object-contain" onLoad={(event) => check(event.currentTarget)} onError={() => setFailed(true)} />
        : <Crest url={null} name={name} x={width / 2} y={size / 2} width={size} height={size} />}
    </span>
  );
}

function Row({ row, height, sizes }) {
  return (
    <li
      className="relative flex items-center"
      style={{
        height, gap: columns.gap, paddingLeft: columns.inset,
        background: row.highlight ? 'rgba(255, 255, 255, .18)' : undefined, boxShadow: 'inset 0 1px rgba(255, 255, 255, .16)',
      }}
    >
      {row.zone && <span className="absolute inset-y-0 left-0" style={{ width: columns.zone, background: zoneColors[row.zone] }} />}
      <span className="shrink-0 text-right tabular-nums" style={{ ...bebas, width: columns.pos, fontSize: sizes.number }}>{row.pos}</span>
      <TeamLogo key={row.logoUrl} url={row.logoUrl} name={row.team} size={sizes.logo} width={sizes.logo} />
      <SqueezeLine size={sizes.team} className={row.highlight ? 'font-black' : 'font-extrabold'}>{row.team}</SqueezeLine>
      {stats.map(([, key]) => (
        <span key={key} className="shrink-0 text-center tabular-nums" style={{ ...bebas, width: columns.stat, fontSize: sizes.number }}>
          {key === 'goalDiff' ? formatGoalDiff(row[key]) : row[key]}
        </span>
      ))}
      <span className="shrink-0 text-center tabular-nums" style={{ ...bebas, width: columns.points, fontSize: sizes.points }}>{row.points}</span>
    </li>
  );
}

/**
 * League table of the active match over its line-up artwork (score artwork without one): one panel centred under the
 * title, its rows and text growing to fill the space (a cup group of 7 gets 100 px rows), both teams of the match
 * highlighted, a green or red bar for promotion and relegation places.
 * @param {{initial: Awaited<ReturnType<typeof import('../queries/standings-query.js').getStandings>>}} props
 */
export default function StandingsGraphic({ initial }) {
  const { match, standings } = useStandings(initial);
  const scale = useCanvasScale(canvas);
  const list = standings?.rows ?? [];
  const height = rowHeight(list.length);
  const sizes = rowType(height);
  // Centred in the area under the title; without rows the panel fills it for the empty message.
  const area = canvas.height - panel.top - panel.bottom;
  const top = list.length ? panel.top + Math.floor((area - panelHeight(list.length, height)) / 2) : panel.top;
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
          aria-label="Klasemen"
        >
          {artworkUrl && <img src={artworkUrl} alt="" className="absolute inset-0 size-full" />}
          <EventName text={match.competition} />
          <h1 className="absolute inset-x-0 m-0 text-center leading-none font-black uppercase" style={{ top: title.top, fontSize: title.size }}>Klasemen</h1>
          {standings && (
            <p className="absolute inset-x-0 m-0 text-center font-semibold text-[#e5dcdc] uppercase" style={{ top: subtitle.top, fontSize: subtitle.size, lineHeight: 1 }}>
              {standingsSubtitle(standings)}
            </p>
          )}
          <section
            className="absolute flex flex-col overflow-hidden border-solid border-white/85 bg-[#110407]/74"
            style={{
              top, bottom: list.length ? undefined : panel.bottom, left: panel.side, right: panel.side, padding: `${panel.paddingY}px ${panel.padding}px`,
              borderRadius: panel.radius, borderWidth: panel.border, boxShadow: '0 0 36px rgba(255, 255, 255, .22)',
            }}
          >
            {list.length
              ? (
                <>
                  <div className="flex shrink-0 items-center font-extrabold text-[#ffd8d8] uppercase" style={{ height: header.height, gap: columns.gap, paddingLeft: columns.inset, fontSize: type.header }}>
                    <span className="shrink-0 text-right" style={{ width: columns.pos }}>#</span>
                    <span className="shrink-0" style={{ width: sizes.logo }} />
                    <span className="min-w-0 flex-1">Tim</span>
                    {stats.map(([label, key]) => <span key={key} className="shrink-0 text-center" style={{ width: columns.stat }}>{label}</span>)}
                    <span className="shrink-0 text-center" style={{ width: columns.points }}>Poin</span>
                  </div>
                  <ul className="m-0 list-none p-0">
                    {list.map((row) => <Row key={row.teamId || row.pos} row={row} height={height} sizes={sizes} />)}
                  </ul>
                </>
              )
              : <p className="m-0 grid flex-1 place-items-center text-center font-semibold text-white/80" style={{ fontSize: type.empty }}>Klasemen belum tersedia</p>}
          </section>
        </main>
      )}
    </div>
  );
}
