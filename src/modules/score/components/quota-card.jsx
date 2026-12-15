import { cn } from 'cn';
import { GlassCard } from '@/components/shell/glass-card';

const countFormat = new Intl.NumberFormat('id-ID');
const dayFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long' });
const timeFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const motion = 'transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none';

const count = (value) => (value == null ? '—' : countFormat.format(value));
const usedShare = (limit, remaining) => (limit > 0 ? Math.min(1, Math.max(0, (limit - remaining) / limit)) : 0);

function note({ polling, quota, source }) {
  if (source === 'betsapi') {
    const reset = quota?.resetAt && timeFormat.format(new Date(quota.resetAt)).replace(':', '.');
    return [polling ? null : 'Polling berhenti.', reset && `Reset ${reset} WIB`].filter(Boolean).join(' ');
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

  return (
    <GlassCard className={cn('grid gap-3 p-[26px]', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[22px] font-bold tracking-[-0.01em]">{hourly ? 'Kuota BetsAPI' : 'Kuota SportAPI'}</h2>
        <span className="rounded-lg bg-foreground/10 px-2.5 py-1 text-[13px] font-bold text-foreground/85">{hourly ? 'Per jam' : month ? 'Paket Free' : 'Per hari'}</span>
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="m-0"><strong className="text-[32px] font-extrabold tabular-nums">{count(quota?.remaining)}</strong><span className="ml-1.5 text-base text-muted-foreground">tersisa dari {count(quota?.limit)}</span></p>
        <span className="text-base font-bold tabular-nums">{known ? `${Math.round(share * 100)}% terpakai` : '—'}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-foreground/10" role="img" aria-label={known ? `${Math.round(share * 100)} persen kuota terpakai` : 'Kuota belum diketahui'}>
        <div className={cn('h-full rounded-full bg-[#7ea3ff]', motion)} style={{ width: `${share * 100}%` }} />
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
        <span>{known ? `${count(quota.limit - quota.remaining)} permintaan terpakai` : 'Belum ada permintaan'}</span>
        <span>{note({ ...snapshot, quota })}</span>
      </div>

      {month && (
        <div className="mt-1 border-t border-border pt-3">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted-foreground">Bulan ini</span>
            <span className="font-semibold tabular-nums">{count(month.used)} / {count(month.limit)}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
            <div className={cn('h-full rounded-full bg-primary', motion)} style={{ width: `${month.share * 100}%` }} />
          </div>
        </div>
      )}
    </GlassCard>
  );
}
