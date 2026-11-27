import { PlusIcon } from 'lucide-react';
import Link from 'next/link';

/** Floating shortcut to the new-match form, bottom right of every operator page. */
export function NewMatchButton() {
  return (
    <Link
      href="/config/baru"
      aria-label="Pertandingan baru"
      title="Pertandingan baru"
      className="fixed right-4 bottom-4 z-40 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 sm:right-6 sm:bottom-6"
    >
      <PlusIcon className="size-5" aria-hidden="true" />
    </Link>
  );
}
