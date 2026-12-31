import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Sparkles } from 'lucide-react';
import { formatCurrency } from '../../lib/formatters';
import { resolveDishImage } from '../../lib/visualAssets';
import type { Recipe } from '../../types/database';

export interface ShowcaseDishItem {
  id: string;
  name: string;
  category: string;
  price: number;
  imageUrl: string;
  isHot: boolean;
  subtitle?: string;
}

const SLIDE_DURATION_MS = 4500;

const DEFAULT_FALLBACK_REEL: ShowcaseDishItem[] = [
  {
    id: 'hero-feast',
    name: 'Royal Hyderabadi Banquet',
    category: 'Signature Feast',
    price: 0,
    imageUrl: '/images/dishes/royal-feast-hero.jpg',
    isHot: true,
    subtitle: 'Handcrafted dum biryani, slow-simmered curries & royal desserts',
  },
  {
    id: 'biryani',
    name: 'Chicken Dum Biryani',
    category: 'Main Course',
    price: 220,
    imageUrl: '/images/dishes/chicken-biryani.jpg',
    isHot: true,
    subtitle: 'Aged basmati · saffron dum · crispy birista & fresh mint',
  },
  {
    id: 'curry',
    name: 'Spicy Chicken Curry',
    category: 'Main Course',
    price: 160,
    imageUrl: '/images/dishes/chicken-curry.jpg',
    isHot: true,
    subtitle: 'Slow-roasted Deccan spices · glistening masala gravy',
  },
  {
    id: 'halwa',
    name: 'Double Ka Meetha',
    category: 'Royal Dessert',
    price: 85,
    imageUrl: '/images/dishes/bread-halwa.jpg',
    isHot: false,
    subtitle: 'Saffron milk reduction · ghee-toasted bread & roasted nuts',
  },
];

function isHotDish(name: string, category: string): boolean {
  const s = `${name} ${category}`.toLowerCase();
  if (s.includes('raita') || s.includes('salad') || s.includes('dessert') || s.includes('sweet') || s.includes('halwa') || s.includes('jamun') || s.includes('ice')) {
    return false;
  }
  return true;
}

/**
 * Realistic video-style banquet showcase powered by real studio food photography,
 * smooth Ken Burns camera choreography, cross-dissolve cuts, warm lens bokeh,
 * delicate rising steam wisps, and an interactive overhead Royal Platter view.
 */
export function BanquetVideoShowcase({
  selectedItems,
  heroImageUrl,
  activeDishId,
  guestCount,
  currencySymbol,
  currencyCode,
  isDragOver,
  onDragOver,
  onDragLeave,
  onDropRecipeId,
}: {
  selectedItems: Array<{ recipe: Recipe; price: number }>;
  heroImageUrl?: string;
  activeDishId?: string | null;
  guestCount: number;
  currencySymbol: string;
  currencyCode: string;
  isDragOver?: boolean;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: () => void;
  onDropRecipeId?: (id: string) => void;
}) {
  const [viewMode, setViewMode] = useState<'reel' | 'platter'>('reel');
  const [playing, setPlaying] = useState(true);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  const slides: ShowcaseDishItem[] = useMemo(() => {
    const heroImg = heroImageUrl || '/images/dishes/royal-feast-hero.jpg';
    if (selectedItems.length === 0) {
      return DEFAULT_FALLBACK_REEL.map((s) =>
        s.id === 'hero-feast' ? { ...s, imageUrl: heroImg } : s
      );
    }
    return selectedItems.map(({ recipe, price }) => ({
      id: recipe.id,
      name: recipe.name,
      category: recipe.category,
      price,
      imageUrl: resolveDishImage(recipe.name, recipe.image_url),
      isHot: isHotDish(recipe.name, recipe.category),
      subtitle: recipe.prep_notes || `${recipe.category} · Prepared fresh for ${guestCount} guests`,
    }));
  }, [selectedItems, guestCount, heroImageUrl]);

  const safeIndex = index < slides.length ? index : 0;
  const activeSlide = slides[safeIndex] ?? slides[0];

  // Jump smoothly to the dish the presenter just added/clicked
  useEffect(() => {
    if (!activeDishId) return;
    const found = slides.findIndex((s) => s.id === activeDishId);
    if (found >= 0) {
      setIndex(found);
      setProgress(0);
    }
  }, [activeDishId, slides]);

  // Smooth auto-play video reel timer with live progress bar
  useEffect(() => {
    if (viewMode !== 'reel' || !playing || slides.length <= 1) return;
    const tickMs = 50;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (tickMs / SLIDE_DURATION_MS) * 100;
        if (next >= 100) {
          setIndex((cur) => (cur + 1) % slides.length);
          return 0;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [viewMode, playing, slides.length]);

  const handleNext = () => {
    setIndex((i) => (i + 1) % slides.length);
    setProgress(0);
  };
  const handlePrev = () => {
    setIndex((i) => (i - 1 + slides.length) % slides.length);
    setProgress(0);
  };

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={(e) => {
        e.preventDefault();
        const recipeId = e.dataTransfer.getData('text/plain');
        if (recipeId && onDropRecipeId) onDropRecipeId(recipeId);
      }}
      className={`relative overflow-hidden rounded-2xl border bg-[#0e0b09] shadow-2xl transition-all ${
        isDragOver
          ? 'border-champagne-300 ring-4 ring-champagne-400/30'
          : 'border-champagne-400/25'
      }`}
    >
      {/* Top Overlay Bar: Course Pill + Mode Toggle (wraps safely on narrow phones) */}
      <div className="absolute inset-x-3 top-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {viewMode === 'reel' ? (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-champagne-400/35 bg-[#111110]/72 px-2.5 sm:px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-champagne-200 backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-champagne-300 shrink-0" />
            <span>
              {selectedItems.length > 0 ? 'Live Client Menu' : 'Signature Feast Film'}
            </span>
          </div>
        ) : (
          <div />
        )}

        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-champagne-400/30 bg-[#111110]/78 p-1 backdrop-blur-md ml-auto">
          <button
            type="button"
            onClick={() => setViewMode('reel')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
              viewMode === 'reel'
                ? 'bg-champagne-400 text-[#111110]'
                : 'text-champagne-100 hover:bg-white/10'
            }`}
          >
            Cinema Reel
          </button>
          <button
            type="button"
            onClick={() => setViewMode('platter')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
              viewMode === 'platter'
                ? 'bg-champagne-400 text-[#111110]'
                : 'text-champagne-100 hover:bg-white/10'
            }`}
          >
            Royal Platter
          </button>
        </div>
      </div>

      {/* MODE 1: Realistic Video-Style Cinema Reel */}
      {viewMode === 'reel' ? (
        <div className="relative h-[340px] sm:h-[440px] lg:h-[500px] w-full overflow-hidden bg-[#0e0b09]">
          {slides.map((slide, idx) => {
            const isCurrent = idx === safeIndex;
            const kbClass = `me-kb-${idx % 4}`;
            return (
              <div
                key={slide.id}
                className={`absolute inset-0 transition-opacity duration-[950ms] ease-out ${
                  isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
              >
                <img
                  key={isCurrent ? `${slide.id}-${safeIndex}` : slide.id}
                  src={slide.imageUrl}
                  alt={slide.name}
                  className={`h-full w-full object-cover ${isCurrent && playing ? kbClass : 'scale-105'}`}
                  onError={(e) => {
                    e.currentTarget.src = '/images/dishes/chicken-biryani.jpg';
                  }}
                />
              </div>
            );
          })}

          {/* Subtle golden lens bokeh sweep */}
          <div
            className="pointer-events-none absolute -top-24 -left-24 z-10 h-80 w-80 rounded-full blur-3xl me-bokeh-glow"
            style={{
              background:
                'radial-gradient(circle, rgba(215, 195, 148, 0.38) 0%, rgba(154, 123, 62, 0.12) 45%, transparent 72%)',
            }}
          />

          {/* Delicate animated steam wisps rising over hot dishes */}
          {activeSlide.isHot && playing && (
            <div className="pointer-events-none absolute inset-x-0 bottom-20 z-10 flex justify-center gap-10 overflow-hidden h-48">
              {[0, 0.9, 1.8, 2.6].map((delay, i) => (
                <span
                  key={i}
                  className="me-steam-wisp block h-24 w-20 rounded-full blur-2xl bg-white/40"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </div>
          )}

          {/* Editorial film gradient & vignette */}
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background:
                'linear-gradient(180deg, rgba(11,11,12,0.45) 0%, rgba(11,11,12,0) 28%, rgba(11,11,12,0.18) 58%, rgba(11,11,12,0.92) 100%)',
            }}
          />

          {/* Chef's Table Editorial Lower-Third */}
          <div className="absolute inset-x-0 bottom-0 z-20 p-4 sm:p-6 space-y-3">
            <div
              key={activeSlide.id}
              className="flex flex-wrap items-end justify-between gap-3 animate-me-fade-up"
            >
              <div className="min-w-0 max-w-xl space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne-300">
                  {activeSlide.category}
                </p>
                <h3 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#faf8f4] drop-shadow-sm">
                  {activeSlide.name}
                </h3>
                {activeSlide.subtitle && (
                  <p className="line-clamp-2 text-xs sm:text-sm text-stone-200/85">
                    {activeSlide.subtitle}
                  </p>
                )}
              </div>

              {activeSlide.price > 0 && (
                <div className="rounded-xl border border-champagne-400/35 bg-[#111110]/72 px-3.5 py-2 text-right backdrop-blur-md shrink-0">
                  <p className="font-mono-num text-lg sm:text-xl font-bold text-champagne-200">
                    {formatCurrency(activeSlide.price, currencySymbol, currencyCode)}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-stone-300">per plate</p>
                </div>
              )}
            </div>

            {/* Playback & Scene Switch Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-champagne-400/40 bg-[#111110]/80 text-champagne-200 hover:bg-champagne-400 hover:text-[#111110] transition-colors cursor-pointer"
                  aria-label={playing ? 'Pause reel' : 'Play reel'}
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#111110]/70 text-stone-200 hover:border-champagne-300 hover:text-champagne-200 cursor-pointer"
                  aria-label="Previous dish"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#111110]/70 text-stone-200 hover:border-champagne-300 hover:text-champagne-200 cursor-pointer"
                  aria-label="Next dish"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span className="ml-1 font-mono-num text-[11px] text-stone-300">
                  {safeIndex + 1} / {slides.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setIndex(idx);
                      setProgress(0);
                    }}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex
                        ? 'w-7 bg-champagne-300'
                        : 'w-2.5 bg-white/30 hover:bg-white/55'
                    }`}
                    title={s.name}
                    aria-label={`View ${s.name}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Crisp bottom champagne video timeline */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2.5px] bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-champagne-600 via-champagne-300 to-champagne-500 transition-[width] duration-75 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : (
        /* MODE 2: Real-Photo Overhead Luxury Royal Thali Platter */
        <div
          className="relative flex min-h-[360px] sm:min-h-[440px] lg:min-h-[500px] items-center justify-center overflow-hidden p-5 sm:p-8"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, #2a1d14 0%, #15100c 58%, #0b0908 100%)',
          }}
        >
          {/* Decorative Brass Royal Thali Charger */}
          <div
            className="relative flex w-full max-w-[540px] aspect-square flex-col items-center justify-center rounded-full p-6 sm:p-9"
            style={{
              background:
                'radial-gradient(circle at 38% 34%, #fdfbf6 0%, #f2ece0 68%, #d7c9b0 100%)',
              boxShadow:
                '0 32px 80px rgba(0,0,0,0.72), 0 0 0 10px #a8894b, 0 0 0 13px #6b5324, inset 0 4px 18px rgba(0,0,0,0.16)',
            }}
          >
            <div className="pointer-events-none absolute inset-4 rounded-full border border-champagne-500/45" />

            {selectedItems.length === 0 ? (
              <div className="text-center space-y-2 px-4">
                <p className="font-editorial text-xl sm:text-2xl font-semibold text-[#1c1917]">
                  Royal Banquet Platter
                </p>
                <p className="text-xs text-[#6d6558]">
                  Tap or drag real dishes from the left panel onto this plate.
                </p>
              </div>
            ) : (
              <div
                className={`relative z-10 grid w-full place-items-center gap-3 sm:gap-4 ${
                  selectedItems.length === 1
                    ? 'grid-cols-1'
                    : selectedItems.length <= 4
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                }`}
              >
                {selectedItems.map(({ recipe, price }, i) => {
                  const isHero = i === 0 && selectedItems.length <= 3;
                  return (
                    <div
                      key={recipe.id}
                      className={`group flex flex-col items-center text-center animate-me-platter-pop ${
                        isHero && selectedItems.length === 3 ? 'col-span-2' : ''
                      }`}
                      style={{ animationDelay: `${i * 60}ms` }}
                    >
                      <div
                        className={`relative overflow-hidden rounded-full transition-transform duration-300 group-hover:scale-105 ${
                          selectedItems.length === 1
                            ? 'h-48 w-48 sm:h-64 sm:w-64'
                            : selectedItems.length <= 4
                              ? 'h-28 w-28 sm:h-36 sm:w-36'
                              : 'h-20 w-20 sm:h-28 sm:w-28'
                        }`}
                        style={{
                          boxShadow:
                            '0 12px 26px rgba(0,0,0,0.34), 0 0 0 4px #b89451, 0 0 0 6px #5d461d',
                        }}
                      >
                        <img
                          src={resolveDishImage(recipe.name, recipe.image_url)}
                          alt={recipe.name}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            e.currentTarget.src = '/images/dishes/chicken-biryani.jpg';
                          }}
                        />
                        <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/30" />
                      </div>
                      <p className="mt-2 max-w-[120px] truncate rounded-full bg-[#1c1917]/90 px-2.5 py-0.5 text-[10px] font-semibold text-champagne-100 shadow-sm">
                        {recipe.name}
                      </p>
                      <p className="font-mono-num text-[10px] font-bold text-champagne-800">
                        {formatCurrency(price, currencySymbol, currencyCode)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtle Drag Hint */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-xs">
          <div className="rounded-2xl border-2 border-dashed border-champagne-300 bg-[#111110]/90 px-6 py-3 text-sm font-semibold text-champagne-200 shadow-2xl">
            Drop dish to showcase on platter
          </div>
        </div>
      )}
    </div>
  );
}
