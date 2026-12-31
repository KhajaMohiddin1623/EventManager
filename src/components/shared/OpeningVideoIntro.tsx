import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const INTRO_SESSION_KEY = 'moin-events-intro-seen';
// Opening video is pre-mastered at 3840x2160 (4K), 30fps, exact 3.00s duration
const EXIT_FADE_MS = 850;

function shouldShowIntro(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('intro') === '1') return true;
    return sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
  } catch {
    return false;
  }
}

function checkIsPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth / Math.max(1, window.innerHeight) < 1.1;
}

/**
 * Adaptive fullscreen opening video:
 * - On desktop/landscape: true edge-to-edge 4K object-cover fill.
 * - On mobile/portrait: seamless warm pearl-ivory ambient backdrop + crisp un-cropped
 *   centered logo video so the full ME crest, curtains, and cloche never get clipped!
 */
export function OpeningVideoIntro() {
  const [mounted, setMounted] = useState<boolean>(() => shouldShowIntro());
  const [exiting, setExiting] = useState(false);
  const [muted, setMuted] = useState(true);
  const [videoReady, setVideoReady] = useState(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(() => checkIsPortrait());
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dismissedRef = useRef(false);

  const finishIntro = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setProgress(100);
    setExiting(true);
    window.setTimeout(() => {
      setMounted(false);
    }, EXIT_FADE_MS);
  }, []);

  useEffect(() => {
    const onResize = () => setIsPortrait(checkIsPortrait());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const video = videoRef.current;
    if (video) {
      video.muted = true;
      void video.play().catch(() => {
        finishIntro();
      });
    }
    const hardStop = window.setTimeout(() => {
      finishIntro();
    }, 3900);
    return () => window.clearTimeout(hardStop);
  }, [mounted, finishIntro]);

  useEffect(() => {
    if (!mounted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishIntro();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mounted, finishIntro]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted && video.paused) {
      void video.play().catch(() => {});
    }
  };

  if (!mounted) return null;

  return (
    <div
      className={`no-print fixed inset-0 z-[200] flex items-center justify-center overflow-hidden transition-opacity ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isPortrait ? 'bg-[#e6dfd1]' : 'bg-[#0b0b0c]'
      } ${exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      style={{ transitionDuration: `${EXIT_FADE_MS}ms` }}
      aria-label="MOIN EVENTS Opening Intro"
    >
      {/* Seamless warm radial champagne-ivory ambient backdrop for portrait mobile screens */}
      {isPortrait && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, #f5efe3 0%, #e7dfd0 48%, #c9beaa 100%)',
          }}
        />
      )}

      <video
        ref={videoRef}
        src="/opening.mp4?v=4k"
        autoPlay
        muted={muted}
        playsInline
        preload="auto"
        onLoadedMetadata={() => setVideoReady(true)}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration > 0) {
            setProgress(Math.min(100, (v.currentTime / v.duration) * 100));
          }
        }}
        onCanPlay={() => setVideoReady(true)}
        onEnded={finishIntro}
        onError={finishIntro}
        className={`relative z-10 h-full w-full transition-opacity duration-500 ${
          isPortrait ? 'object-contain' : 'object-cover'
        } ${videoReady ? 'opacity-100' : 'opacity-0'}`}
        style={{ transform: 'translateZ(0)' }}
      />

      {/* Thin bottom progress hairline */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[2.5px] bg-black/10">
        <div
          className="h-full bg-gradient-to-r from-champagne-700 via-champagne-400 to-champagne-600 transition-[width] duration-100 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Responsive bottom corner controls */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
        <button
          type="button"
          onClick={toggleMute}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-champagne-400/40 bg-[#111110]/80 px-3.5 py-1.5 text-[11px] font-medium tracking-[0.1em] uppercase text-champagne-100 backdrop-blur-md transition-colors hover:border-champagne-300 hover:bg-[#1c1917] cursor-pointer"
          aria-label={muted ? 'Unmute intro video' : 'Mute intro video'}
        >
          {muted ? (
            <>
              <VolumeX className="h-3.5 w-3.5 text-champagne-300" />
              <span className="hidden sm:inline">Sound Off</span>
            </>
          ) : (
            <>
              <Volume2 className="h-3.5 w-3.5 text-champagne-300" />
              <span className="hidden sm:inline">Sound On</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={finishIntro}
          className="pointer-events-auto rounded-full border border-champagne-400/45 bg-[#111110]/80 px-4 py-1.5 text-[11px] font-semibold tracking-[0.16em] uppercase text-champagne-100 backdrop-blur-md transition-colors hover:border-champagne-300 hover:bg-[#1c1917] cursor-pointer"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
