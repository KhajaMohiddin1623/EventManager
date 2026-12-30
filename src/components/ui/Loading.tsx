import { useIsFetching } from '@tanstack/react-query';
import { BrandLogo } from '../shared/BrandLogo';

/**
 * Whisper-thin champagne hairline gliding silently across the top edge during sync.
 */
export function TopFetchProgressBar() {
  const fetching = useIsFetching();
  if (fetching === 0) return null;

  return (
    <div className="no-print pointer-events-none fixed top-0 left-0 right-0 z-[100] h-[1.5px] overflow-hidden bg-champagne-200/35 dark:bg-champagne-900/35">
      <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-champagne-500 to-transparent animate-me-luxury-line" />
    </div>
  );
}

/**
 * Event-inspired luxury reveal: thin circular champagne ring (evoking a wax seal /
 * wedding ring / banquet charger rim) framing the monogram crest with a refined
 * Playfair Display wordmark fade-in.
 */
export function BrandScreenLoader({
  label = 'MOIN EVENTS',
  sublabel = 'Curating your workspace',
}: {
  label?: string;
  sublabel?: string;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--bg-app)] p-6">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(168, 137, 75, 0.08) 0%, transparent 56%)',
        }}
      />

      <div className="relative flex flex-col items-center gap-7">
        <div className="relative flex h-24 w-24 items-center justify-center">
          <svg
            className="absolute inset-0 h-full w-full animate-me-luxury-rotate"
            viewBox="0 0 80 80"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="40"
              cy="40"
              r="36"
              stroke="currentColor"
              strokeWidth="1"
              className="text-champagne-200 dark:text-zinc-800"
            />
            <circle
              cx="40"
              cy="40"
              r="36"
              stroke="url(#me-champagne-ring)"
              strokeWidth="1.6"
              strokeLinecap="round"
              className="animate-me-luxury-arc"
            />
            <defs>
              <linearGradient id="me-champagne-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#c4a86b" stopOpacity="0.1" />
                <stop offset="55%" stopColor="#9a7b3e" stopOpacity="1" />
                <stop offset="100%" stopColor="#d7c394" stopOpacity="0.65" />
              </linearGradient>
            </defs>
          </svg>

          <BrandLogo size="lg" className="h-12 w-12 rounded-full shadow-sm" />
        </div>

        <div className="flex flex-col items-center gap-3 text-center">
          <p className="font-editorial text-lg font-semibold uppercase text-[var(--text-primary)] animate-me-luxury-reveal">
            {label === 'Preparing MOIN EVENTS...' ? 'MOIN EVENTS' : label}
          </p>

          <div className="h-[1px] w-36 overflow-hidden bg-champagne-200/80 dark:bg-zinc-800">
            <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-champagne-500/85 to-transparent animate-me-luxury-line" />
          </div>

          <p
            className="text-[11px] font-normal tracking-[0.12em] text-[var(--text-muted)] animate-me-fade-up"
            style={{ animationDelay: '0.25s' }}
          >
            {sublabel}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Calm pearl-warm shimmer skeleton cards used while data loads.
 */
export function PortalSkeleton({
  statCards = 4,
  panels = 2,
}: {
  statCards?: number;
  panels?: number;
}) {
  return (
    <div className="space-y-5 animate-me-fade-up" aria-busy="true" aria-label="Loading content">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="me-skeleton h-12 w-12 rounded-xl shrink-0" />
          <div className="space-y-2 flex-1 max-w-xs">
            <div className="me-skeleton h-4 w-44 rounded-md" />
            <div className="me-skeleton h-3 w-64 max-w-full rounded-md" />
          </div>
        </div>
        <div className="me-skeleton hidden sm:block h-9 w-28 rounded-lg" />
      </div>

      {statCards > 0 && (
        <div
          className={`grid grid-cols-2 gap-3 ${
            statCards === 1
              ? 'lg:grid-cols-1'
              : statCards === 2
                ? 'lg:grid-cols-2'
                : statCards === 3
                  ? 'lg:grid-cols-3'
                  : 'lg:grid-cols-4'
          }`}
        >
          {Array.from({ length: statCards }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5"
            >
              <div className="me-skeleton h-3 w-24 rounded" />
              <div className="me-skeleton h-6 w-28 rounded-md" />
            </div>
          ))}
        </div>
      )}

      {panels > 0 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {Array.from({ length: panels }).map((_, pIdx) => (
            <div
              key={pIdx}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <div className="me-skeleton h-4 w-40 rounded" />
              <div className="me-skeleton h-14 w-full rounded-xl" />
              <div className="me-skeleton h-14 w-full rounded-xl" />
              <div className="me-skeleton h-14 w-full rounded-xl" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Compact neutral shimmer rows for dashboard lists.
 */
export function ListRowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2.5" aria-busy="true">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-[var(--border-subtle)] p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="me-skeleton h-3.5 w-44 rounded" />
            <div className="me-skeleton h-5 w-16 rounded-md" />
          </div>
          <div className="me-skeleton h-3 w-60 max-w-full rounded" />
        </div>
      ))}
    </div>
  );
}
