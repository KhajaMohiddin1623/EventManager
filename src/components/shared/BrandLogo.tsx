import { useState } from 'react';

/**
 * Displays your custom business logo if placed at /logo.png (in public/logo.png),
 * and falls back cleanly to the matte obsidian & brushed champagne-gold ME crest.
 */
export function BrandLogo({
  size = 'md',
  className = '',
  brandName = 'MOIN EVENTS',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  brandName?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg text-[11px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-full text-sm'
        : 'h-9 w-9 rounded-lg text-xs';

  if (!imgFailed) {
    return (
      <img
        src="/logo.png?v=4"
        alt={brandName}
        onError={() => setImgFailed(true)}
        className={`${dims} shrink-0 object-contain border border-champagne-400/50 bg-[#f9f6f0] shadow-xs ${className}`}
      />
    );
  }

  return (
    <div
      className={`${dims} flex shrink-0 items-center justify-center border border-champagne-400/45 bg-[#161513] font-editorial font-semibold tracking-wider text-champagne-200 shadow-xs ${className}`}
      aria-label={brandName}
    >
      ME
    </div>
  );
}
