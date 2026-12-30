import type { ReactNode } from 'react';

type BadgeTone = 'neutral' | 'amber' | 'emerald' | 'blue' | 'rose' | 'purple';

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200/80 dark:border-zinc-700',
  amber:
    'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60',
  emerald:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60',
  blue:
    'bg-champagne-50 text-champagne-800 dark:bg-champagne-950/60 dark:text-champagne-200 border-champagne-200/90 dark:border-champagne-800/60',
  rose:
    'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60',
  purple:
    'bg-stone-100 text-stone-700 dark:bg-zinc-800/80 dark:text-stone-300 border-stone-200/90 dark:border-zinc-700',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
