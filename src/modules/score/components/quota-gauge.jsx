'use client';

import { cn } from 'cn';
import { useEffect, useState } from 'react';

const quotaFormat = new Intl.NumberFormat('id-ID');

// 270° dial that opens at the bottom: starts at 135° (bottom left) and runs clockwise to 45° (bottom right).
const radius = 80;
const sweep = 270;
const start = { x: 100 + radius * Math.cos((135 * Math.PI) / 180), y: 100 + radius * Math.sin((135 * Math.PI) / 180) };
const arc = `M ${start.x} ${start.y} A ${radius} ${radius} 0 1 1 ${200 - start.x} ${start.y}`;
const motion = 'transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none';

/**
 * Remaining SportAPI requests as a dial. It starts full and drains to the real share once SportAPI has reported
 * both the remaining count and the daily limit. Until then it stays at 100%.
 */
export function QuotaGauge({ remaining, limit, label, className }) {
  const known = remaining != null;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const share = mounted && known && limit > 0 ? Math.min(1, Math.max(0, remaining / limit)) : 1;

  return (
    <div className={cn('relative mx-auto aspect-square w-full max-w-52', className)}>
      <svg viewBox="0 0 200 200" className="size-full overflow-visible" aria-hidden="true">
        <circle cx="100" cy="100" r="62" className="fill-[color-mix(in_oklab,var(--primary)_16%,transparent)]" />
        <path d={arc} pathLength="100" fill="none" strokeWidth="16" strokeLinecap="round" className="stroke-secondary" />
        <path
          d={arc}
          pathLength="100"
          fill="none"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={`${share * 100} 100`}
          className={cn('stroke-primary', motion, share === 0 && 'opacity-0')}
        />
        <g className={motion} style={{ transform: `rotate(${share * sweep}deg)`, transformOrigin: '100px 100px' }}>
          <circle cx={start.x} cy={start.y} r="11" strokeWidth="4" className="fill-white stroke-primary" />
        </g>
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <strong className="text-4xl leading-none font-semibold tabular-nums">{known ? quotaFormat.format(remaining) : '—'}</strong>
        <span className="mt-1 text-sm text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}
