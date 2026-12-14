import { cn } from 'cn';
import { GaugeIcon } from 'lucide-react';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';

const countFormat = new Intl.NumberFormat('id-ID');
const dayFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long' });
const timeFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const motion = 'transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none';

const count = (value) => (value == null ? '—' : countFormat.format(value));
const usedShare = (limit, remaining) => (limit > 0 ? Math.min(1, Math.max(0, (limit - remaining) / limit)) : 0);

function UsageRing({ share, known }) {
  return (
    <div className="relative size-28 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90 overflow-visible" aria-hidden="true">
        <circle cx="60" cy="60" r="50" fill="none" strokeWidth="12" className="stroke-secondary" />
        <circle
          cx="60" cy="60" r="50" fill="none" strokeWidth="12" strokeLinecap="round" pathLength="100"
          strokeDasharray={`${share * 100} 100`}
          className={cn('stroke-primary', motion, share === 0 && 'opacity-0')}
        />
        {known && (
          <g className={motion} style={{ transform: `rotate(${share * 360}deg)`, transformOrigin: '60px 60px' }}>
            <circle cx="110" cy="60" r="7" className="fill-primary" />
          </g>
        )}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <strong className="text-2xl leading-none font-semibold tabular-nums">{known ? `${Math.round(share * 100)}%` : '—'}</strong>
        <span className="mt-1 text-sm text-muted-foreground">terpakai</span>
      </div>
    </div>
  );
}

function note({ polling, quota, source }) {
  if (source === 'betsapi') {
    const reset = quota?.resetAt && timeFormat.format(new Date(quota.resetAt)).replace(':', '.');
    return [polling ? null : 'Polling skor berhenti.', reset && `Kuota reset pukul ${reset} WIB.`].filter(Boolean).join(' ');
  }
  const parts = [polling ? null : 'Polling berhenti, kuota tidak terpakai.', 'Kuota harian reset 07.00 WIB.'];
  if (quota?.monthLimit != null && quota.monthResetAt) {
    const reset = new Date(quota.monthResetAt);
    parts.push(`Batas bulanan paket Free reset ${dayFormat.format(reset)} ${timeFormat.format(reset).replace(':', '.')} WIB.`);
  }
  return parts.filter(Boolean).join(' ');
}

/** Hourly BetsAPI quota or daily SportAPI quota with an optional monthly cap. */
export function QuotaCard({ snapshot, className }) {
  const hourly = snapshot.source === 'betsapi';
  const quota = snapshot.quota;
  const known = quota != null;
  const share = known ? usedShare(quota.limit, quota.remaining) : 0;
  const month = quota?.monthLimit != null && quota.monthRemaining != null
    ? { used: quota.monthLimit - quota.monthRemaining, limit: quota.monthLimit, share: usedShare(quota.monthLimit, quota.monthRemaining) }
    : null;

  const rows = [
    ['Terpakai', known ? quota.limit - quota.remaining : null],
    [hourly ? 'Batas per jam' : 'Batas per key', quota?.limit],
    ['Sisa', quota?.remaining],
  ];

  return (
    <GlassCard className={className}>
      <CardHeading icon={GaugeIcon} title={hourly ? 'Kuota BetsAPI per jam' : 'Kuota harian SportAPI'}>
        {month && (
          <span className="rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">Paket Free</span>
        )}
      </CardHeading>

      <div className="flex items-center gap-4">
        <UsageRing share={share} known={known} />
        <dl className="m-0 min-w-0 flex-1">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-3 border-b border-dashed border-border py-2 last:border-b-0">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="m-0 text-base font-semibold tabular-nums">{count(value)}</dd>
            </div>
          ))}
        </dl>
      </div>

      {month && (
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted-foreground">Bulan ini</span>
            <span className="font-semibold tabular-nums">{count(month.used)} / {count(month.limit)}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
            <div className={cn('h-full rounded-full bg-primary', motion)} style={{ width: `${month.share * 100}%` }} />
          </div>
        </div>
      )}

      <p className="m-0 mt-3 text-xs text-muted-foreground">{note({ ...snapshot, quota })}</p>
    </GlassCard>
  );
}
