'use client';

import { cn } from 'cn';
import { CopyIcon, MinusIcon, ShieldOffIcon, SquareCheckBigIcon, SquareIcon } from 'lucide-react';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { publicMatch } from '../lib/match';
import { compareTeams, teamTokens } from '../lib/team-match';
import { TeamCrest } from './team-crest';

const sameTeam = (a, b) => {
  const words = new Set(teamTokens(a));
  return teamTokens(b).some((word) => words.has(word));
};

/**
 * Which old side lends its logo and colour to each new side: the same team, also when it changed sides.
 * @returns {{home: 'home' | 'away' | null, away: 'home' | 'away' | null}}
 */
export function logoSources(source, form) {
  const pick = (name) => (sameTeam(name, source.homeName) ? 'home' : sameTeam(name, source.awayName) ? 'away' : null);
  return { home: pick(form.homeName), away: pick(form.awayName) };
}

/** Default choices: logos of teams that stay, the hosts; artwork only on request (sponsors may differ). */
export function defaultReuse(source) {
  return { home: true, away: true, hosts: Boolean(source.hosts?.length), artwork: false };
}

function Item({ checked, disabled, onChange, title, detail, aside }) {
  const Box = disabled ? ShieldOffIcon : checked ? SquareCheckBigIcon : SquareIcon;
  return (
    <li className="flex items-center gap-4 border-t border-border py-4 first:border-t-0 first:pt-1">
      <label className={cn('flex min-w-0 flex-1 items-center gap-4', disabled ? 'cursor-default' : 'cursor-pointer')}>
        <input type="checkbox" className="sr-only" checked={checked && !disabled} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
        <Box className={cn('size-5 shrink-0', disabled ? 'text-warn' : checked ? 'text-ok' : 'text-muted-foreground')} aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-base font-bold">{title}</span>
          <span className="block text-[13px] text-muted-foreground">{detail}</span>
        </span>
      </label>
      {aside}
    </li>
  );
}

/** Right card of Duplikat: what the new match borrows from the old one. */
export function ReuseCard({ source, form, reuse, onChange }) {
  const view = publicMatch(source);
  const from = logoSources(source, form);
  const swapped = compareTeams(form.homeName, form.awayName, { home: source.homeName, away: source.awayName }) === 'swapped';
  const artworks = [['Skor', view.scoreArtworkUrl], ['statistik', view.artworkUrl], ['lineup', view.lineupArtworkUrl]].filter(([, url]) => url);
  const competitionChanged = form.competition.trim() && form.competition.trim().toLowerCase() !== (source.competition ?? '').trim().toLowerCase();

  return (
    <GlassCard className="grid content-start gap-2 p-[26px]">
      <CardHeading icon={CopyIcon} title="Pakai ulang dari laga asal" className="mb-2" />
      <ul className="m-0 list-none p-0">
        {['home', 'away'].map((side) => {
          const team = form[`${side}Name`] || (side === 'home' ? 'tim kandang' : 'tim tamu');
          const old = from[side];
          const url = old && view[`${old}LogoUrl`];
          return old && url ? (
            <Item key={side} checked={reuse[side]} onChange={(value) => onChange({ [side]: value })}
              title={`Logo & warna ${team}`}
              detail={old === side ? `Tim yang sama di sisi ${side === 'home' ? 'kandang' : 'tamu'}.` : `Pindah dari sisi ${old === 'home' ? 'kandang' : 'tamu'}${swapped ? ' (posisi bertukar)' : ''}.`}
              aside={<TeamCrest url={url} name={team} size={36} />} />
          ) : (
            <Item key={side} disabled title={`Logo & warna ${team}`}
              detail={old ? 'Laga asal belum punya logo tim ini. Unggah di Tampilan.' : `Lawan berubah. Unggah logo ${team} di Tampilan.`}
              aside={<span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-2.5 text-[13px] font-bold text-muted-foreground"><MinusIcon className="size-3.5" aria-hidden="true" />Dikosongkan</span>} />
          );
        })}
        {source.hosts?.length > 0 && (
          <Item checked={reuse.hosts} onChange={(value) => onChange({ hosts: value })}
            title={`${['', 'Satu', 'Dua', 'Tiga', 'Empat'][source.hosts.length]} host`} detail={source.hosts.map((host) => host.name).join(', ')} />
        )}
        {artworks.length > 0 && (
          <Item checked={reuse.artwork} onChange={(value) => onChange({ artwork: value })}
            title={`${artworks.length === 3 ? 'Tiga' : artworks.length === 2 ? 'Dua' : 'Satu'} artwork`}
            detail={artworks.map(([label]) => label).join(', ').replace(/^./, (c) => c.toUpperCase())}
            aside={<img src={artworks[0][1]} alt="" className="h-11 w-20 shrink-0 rounded-md object-cover" />} />
        )}
      </ul>
      {competitionChanged && (
        <div className="mt-2 flex gap-3 rounded-2xl bg-foreground/[0.04] p-4 text-sm text-foreground/80">
          <span className="mt-0.5 size-4 shrink-0 rounded-full border-2 border-warn" aria-hidden="true" />
          <p className="m-0"><b className="block text-foreground">Kompetisi berganti ke {form.competition}.</b>Periksa sponsor dan logo pada artwork lama sebelum memakai ulang. Kamu bisa menggantinya di Tampilan.</p>
        </div>
      )}
    </GlassCard>
  );
}
