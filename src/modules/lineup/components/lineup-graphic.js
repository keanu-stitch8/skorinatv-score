'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import EventName from '@/components/output/event-name';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { canvases, layouts } from '../lib/lineup-layout';
import { useLineup } from './use-lineup';

/** One line that fills its column; wider text is squeezed with scaleX (`offsetWidth` ignores transforms). */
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

function PlayerRow({ player, spec, divider }) {
  return (
    <li className="flex items-center" style={{ height: spec.row, borderTop: divider && '1px solid rgba(255,255,255,.22)' }}>
      <span className="shrink-0 leading-none tabular-nums" style={{ width: spec.numberWidth, fontSize: spec.number, fontFamily: 'var(--font-bebas)' }}>
        {player.number || '–'}
      </span>
      <Line size={spec.name} className={divider ? 'font-extrabold' : 'font-semibold'}>{player.name}</Line>
    </li>
  );
}

function TeamPanel({ name, logoUrl, team, layout }) {
  const { panel, crest, starter, bench } = layout;
  return (
    <section
      aria-label={name}
      className="flex min-w-0 flex-1 flex-col border-solid border-white/90 bg-black/55"
      style={{ padding: panel.padding, borderRadius: panel.radius, borderWidth: panel.border, boxShadow: '0 0 36px rgba(255, 255, 255, .22)' }}
    >
      <header className="flex shrink-0 items-center" style={{ height: layout.header, gap: crest.gap, marginBottom: panel.padding * 0.6 }}>
        {logoUrl && <img src={logoUrl} alt="" className="shrink-0 object-contain" style={{ width: crest.width, height: crest.height }} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <Line size={layout.team.name} className="font-black">{name}</Line>
          {team?.coach && <Line size={layout.team.coach} className="font-semibold text-white/80">{`Pelatih: ${team.coach}`}</Line>}
        </div>
      </header>
      {team?.starters.length
        ? (
          <div className={`flex min-h-0 ${bench.beside ? 'flex-row' : 'flex-col'}`} style={{ gap: panel.padding }}>
            <ol className="m-0 min-w-0 flex-1 list-none p-0">
              {team.starters.map((player, i) => <PlayerRow key={i} player={player} spec={starter} divider />)}
            </ol>
            {team.substitutes.length > 0 && (
              <div className="shrink-0" style={{ width: bench.width }}>
                <h2 className="m-0 font-black uppercase" style={{ fontSize: bench.title, lineHeight: `${bench.titleRow}px` }}>Cadangan</h2>
                <ul className={`m-0 grid list-none p-0 ${bench.beside ? 'grid-cols-1' : 'grid-cols-2'}`} style={{ columnGap: panel.padding }}>
                  {team.substitutes.map((player, i) => <PlayerRow key={i} player={player} spec={bench} />)}
                </ul>
              </div>
            )}
          </div>
        )
        : (
          <p className="m-0 grid flex-1 place-items-center text-center font-semibold text-white/80" style={{ fontSize: starter.name }}>
            Lineup belum tersedia
          </p>
        )}
    </section>
  );
}

/**
 * Line-ups of both teams on one screen, home on the left, over the match's artwork.
 * @param {{initial: Awaited<ReturnType<typeof import('../queries/lineup-query.js').getLineup>>, size: keyof typeof canvases}} props
 */
export default function LineupGraphic({ initial, size }) {
  const { match, lineup } = useLineup(initial);
  const canvas = canvases[size];
  const layout = layouts[size];
  const scale = useCanvasScale(canvas);
  const artworkUrl = size === '4x3' ? match?.lineupArtworkUrl : match?.scoreArtworkUrl;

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
          aria-label={`Lineup ${match.homeName} vs ${match.awayName}`}
        >
          {artworkUrl && <img src={artworkUrl} alt="" className="absolute inset-0 size-full" />}
          <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `scale(${layout.scale})` }}>
            <EventName text={match.competition} />
          </div>
          <h1 className="absolute inset-x-0 m-0 text-center leading-none font-black uppercase" style={{ top: layout.title.top, fontSize: layout.title.size }}>Starting XI</h1>
          <div
            className="absolute flex"
            style={{ top: layout.panel.top, bottom: layout.panel.bottom, left: layout.panel.side, right: layout.panel.side, gap: layout.panel.gap }}
          >
            <TeamPanel name={match.homeName} logoUrl={match.homeLogoUrl} team={lineup?.home} layout={layout} />
            <TeamPanel name={match.awayName} logoUrl={match.awayLogoUrl} team={lineup?.away} layout={layout} />
          </div>
        </main>
      )}
    </div>
  );
}
