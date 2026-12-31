import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import {
  createFeastScene,
  DEFAULT_FEAST_MENU,
  FEAST_STAGES,
  type FeastMenuEntry,
  type FeastSceneController,
} from './feastScene3D';

export function FeastShowcase3D({
  menuItems,
  guestCount,
  currencySymbol,
}: {
  menuItems: FeastMenuEntry[];
  guestCount: number;
  currencySymbol: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<FeastSceneController | null>(null);
  const [stage, setStage] = useState(12);
  const [viewMode, setViewMode] = useState<'hero' | 'top'>('hero');
  const [webglError, setWebglError] = useState(false);

  const effectiveMenu = menuItems.length > 0 ? menuItems : DEFAULT_FEAST_MENU;
  const stageMeta = FEAST_STAGES[stage - 1] ?? FEAST_STAGES[11];

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    try {
      const ctrl = createFeastScene(el, effectiveMenu, guestCount, currencySymbol, 12);
      controllerRef.current = ctrl;
      return () => {
        ctrl.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglError(true);
    }
    // Initialize WebGL scene once on mount; updates flow via dedicated effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setStage(stage);
  }, [stage]);

  useEffect(() => {
    controllerRef.current?.updateMenu(effectiveMenu, guestCount, currencySymbol);
  }, [effectiveMenu, guestCount, currencySymbol]);

  const handleNext = () => setStage((s) => (s >= 12 ? 1 : s + 1));
  const handlePrev = () => setStage((s) => (s <= 1 ? 12 : s - 1));

  const toggleView = () => {
    const next = viewMode === 'hero' ? 'top' : 'hero';
    setViewMode(next);
    controllerRef.current?.setCameraView(next);
  };

  if (webglError) {
    return (
      <div className="flex h-[380px] items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[#14100d] p-6 text-center text-xs text-champagne-200">
        3D Feast Studio requires WebGL hardware acceleration on this browser. Switch to Interactive Plate or try Chrome/Safari.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-champagne-400/25 bg-[#14100d] shadow-xl">
      <div
        ref={hostRef}
        className="h-[360px] sm:h-[460px] lg:h-[520px] w-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Top-Left Minimal Stage Info Badge */}
      <div className="pointer-events-none absolute left-3 top-3 max-w-[70%] rounded-xl border border-champagne-400/30 bg-[#111110]/78 px-3 py-2 backdrop-blur-md">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-champagne-300">
          <Sparkles className="h-3 w-3 shrink-0" />
          <span>Stage {stage} / 12 · {stageMeta.title}</span>
        </div>
        <p className="mt-0.5 text-[11px] leading-snug text-stone-200/90">
          {stageMeta.detail}
        </p>
      </div>

      {/* Top-Right Camera Toggle */}
      <button
        type="button"
        onClick={toggleView}
        className="absolute right-3 top-3 rounded-lg border border-champagne-400/35 bg-[#111110]/78 px-3 py-1.5 text-[11px] font-medium text-champagne-100 backdrop-blur-md hover:border-champagne-300 cursor-pointer"
      >
        {viewMode === 'hero' ? 'Top View' : '3D Orbit'}
      </button>

      {/* Bottom Live 1–12 Upgrade Bar */}
      <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-champagne-400/25 bg-[#111110]/82 px-3 py-2 backdrop-blur-md">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
          {FEAST_STAGES.map((st) => {
            const active = st.step === stage;
            const passed = st.step <= stage;
            return (
              <button
                key={st.step}
                type="button"
                onClick={() => setStage(st.step)}
                title={`${st.step}. ${st.title}`}
                className={`h-6 min-w-[24px] rounded-md px-1 font-mono-num text-[10px] font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-champagne-400 text-[#111110] shadow-xs'
                    : passed
                      ? 'bg-champagne-400/20 text-champagne-200 hover:bg-champagne-400/35'
                      : 'bg-white/[0.06] text-stone-400 hover:bg-white/[0.14]'
                }`}
              >
                {st.step}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handlePrev}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-champagne-400/30 text-champagne-200 hover:bg-champagne-400/15 cursor-pointer"
            aria-label="Previous stage"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex h-7 items-center gap-1 rounded-lg bg-champagne-400 px-3 text-[11px] font-bold text-[#111110] hover:bg-champagne-300 cursor-pointer whitespace-nowrap"
          >
            {stage >= 12 ? 'Restart (1→12)' : `Next Step (${stage + 1}/12)`}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
