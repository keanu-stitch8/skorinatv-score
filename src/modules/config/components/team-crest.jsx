import { cn } from 'cn';

/** Two letters for a crest placeholder: initials of two words, else the first two letters ("PSS Sleman" → "PS"). */
export function initials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] ?? '?').slice(0, 2).toUpperCase();
}

/** The uploaded logo, or a rounded square with the team's initials in its colour. `size` is in px. */
export function TeamCrest({ url, name, color, size = 21, className }) {
  if (url) {
    return <img src={url} alt="" className={cn('shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.27)]', className)} style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden="true"
      className={cn('grid shrink-0 place-items-center rounded-[7px] font-[Arial] font-bold text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]', className)}
      style={{ width: size, height: size, background: color || '#475569', fontSize: Math.max(9, Math.round(size * 0.46)) }}
    >
      {initials(name)}
    </span>
  );
}
