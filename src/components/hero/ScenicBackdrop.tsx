import { Mountain } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { LandmarkScene } from '../../data/landmarks.ts';
import { AtmosphericLayer } from './AtmosphericLayer.tsx';

interface ScenicBackdropProps {
  landmarks: LandmarkScene[];
  activeIndex: number;
  enable3D: boolean;
  isPlaying: boolean;
  /** 'hero' for open sign-in view, 'workspace' for slightly deeper readable backdrop behind workspace cards */
  variant?: 'hero' | 'workspace';
  theme?: 'dark' | 'light';
  parallax: { x: number; y: number };
}

const MAX_IMG_RETRIES = 2;
const RETRY_DELAYS_MS = [2500, 6000];

function buildRetrySrc(url: string, attempt: number): string {
  if (!url || attempt <= 0 || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}retry=${attempt}`;
}

export function ScenicBackdrop({
  landmarks,
  activeIndex,
  enable3D,
  isPlaying,
  variant = 'workspace',
  theme = 'dark',
  parallax,
}: ScenicBackdropProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [retryAttempts, setRetryAttempts] = useState<Record<string, number>>({});
  const [naturalSizes, setNaturalSizes] = useState<Record<string, { w: number; h: number }>>({});
  const [viewportRatio, setViewportRatio] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.innerHeight > 0) {
      return window.innerWidth / window.innerHeight;
    }
    return 16 / 9;
  });
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const retryTimersRef = useRef<Record<string, number>>({});

  const activeScene = landmarks[activeIndex] ?? landmarks[0];
  const effective3D = enable3D && !prefersReducedMotion;

  // Reset transient error states when the slide list or image URLs change
  const landmarksKey = landmarks.map((s) => `${s.id}:${s.imageUrl.slice(0, 64)}`).join('|');
  useEffect(() => {
    setFailedImages({});
    setRetryAttempts({});
    const timers = retryTimersRef.current;
    Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    retryTimersRef.current = {};
  }, [landmarksKey]);

  useEffect(() => {
    return () => {
      Object.values(retryTimersRef.current).forEach((timerId) => window.clearTimeout(timerId));
      retryTimersRef.current = {};
    };
  }, []);

  useEffect(() => {
    const updateRatio = () => {
      if (window.innerHeight > 0) {
        setViewportRatio(window.innerWidth / window.innerHeight);
      }
    };
    updateRatio();
    window.addEventListener('resize', updateRatio, { passive: true });
    return () => window.removeEventListener('resize', updateRatio);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(Boolean(mq?.matches));
    const listener = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    if (typeof mq?.addEventListener === 'function') {
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
    return undefined;
  }, []);

  const handleImageError = (scene: LandmarkScene) => {
    const currentAttempt = retryAttempts[scene.id] ?? 0;
    const canRetry =
      currentAttempt < MAX_IMG_RETRIES &&
      !scene.imageUrl.startsWith('data:') &&
      !scene.imageUrl.startsWith('blob:');

    setFailedImages((prev) => ({ ...prev, [scene.id]: true }));

    if (!canRetry || retryTimersRef.current[scene.id]) {
      return;
    }

    const delay = RETRY_DELAYS_MS[currentAttempt] ?? 5000;
    retryTimersRef.current[scene.id] = window.setTimeout(() => {
      delete retryTimersRef.current[scene.id];
      setRetryAttempts((prev) => ({ ...prev, [scene.id]: currentAttempt + 1 }));
      setFailedImages((prev) => ({ ...prev, [scene.id]: false }));
    }, delay);
  };

  const handleImageLoad = (sceneId: string, img: HTMLImageElement) => {
    if (retryTimersRef.current[sceneId]) {
      window.clearTimeout(retryTimersRef.current[sceneId]);
      delete retryTimersRef.current[sceneId];
    }
    setFailedImages((prev) => (prev[sceneId] ? { ...prev, [sceneId]: false } : prev));
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setNaturalSizes((prev) => {
        const cur = prev[sceneId];
        if (cur && cur.w === img.naturalWidth && cur.h === img.naturalHeight) return prev;
        return { ...prev, [sceneId]: { w: img.naturalWidth, h: img.naturalHeight } };
      });
    }
  };

  const bgTransform: CSSProperties = effective3D
    ? {
        transform: `perspective(1400px) rotateY(${(-parallax.x * 2.1).toFixed(3)}deg) rotateX(${(
          parallax.y * 1.5
        ).toFixed(3)}deg) translate3d(${(-parallax.x * 16).toFixed(2)}px, ${(-parallax.y * 10).toFixed(
          2
        )}px, 0) scale(1.06)`,
      }
    : {
        transform: 'none',
      };

  const scrimGradient =
    variant === 'workspace'
      ? theme === 'light'
        ? 'linear-gradient(180deg, rgba(15,23,42,0.28) 0%, rgba(241,245,249,0.18) 28%, rgba(241,245,249,0.34) 70%, rgba(226,232,240,0.52) 100%)'
        : 'linear-gradient(180deg, rgba(6,11,20,0.48) 0%, rgba(6,11,20,0.34) 24%, rgba(6,11,20,0.58) 65%, rgba(6,11,20,0.82) 100%)'
      : 'linear-gradient(180deg, rgba(5,8,13,0.58) 0%, rgba(5,8,13,0.26) 35%, rgba(5,8,13,0.50) 70%, rgba(5,8,13,0.86) 100%)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#05080d]"
    >
      {/* Crossfade + blur 3D parallax photography stack */}
      <div
        className="absolute -inset-[5%] will-change-transform"
        style={bgTransform}
      >
        {landmarks.map((scene, idx) => {
          const isActive = idx === activeIndex;
          const imgFailed = Boolean(failedImages[scene.id]);
          const attempt = retryAttempts[scene.id] ?? 0;
          const imgSrc = buildRetrySrc(scene.imageUrl, attempt);
          const nat = naturalSizes[scene.id];
          const imgRatio = nat && nat.h > 0 ? nat.w / nat.h : null;
          const ratioMismatch =
            imgRatio && viewportRatio > 0
              ? Math.max(imgRatio / viewportRatio, viewportRatio / imgRatio)
              : 1;
          const useSmartContain = ratioMismatch > 1.45;
          return (
            <div
              key={scene.id}
              className={`absolute inset-0 transition-[opacity,filter] duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,filter] ${
                isActive ? 'opacity-100 blur-0 z-10' : 'opacity-0 blur-[10px] z-0'
              }`}
              style={{ background: scene.fallbackGradient }}
            >
              {imgFailed ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-white/50">
                  <Mountain className="h-12 w-12" />
                  <span className="font-display text-lg">{scene.name}</span>
                </div>
              ) : (
                <>
                  {useSmartContain && (
                    <img
                      src={imgSrc}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      decoding="async"
                      className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl brightness-[0.65] saturate-[1.15]"
                    />
                  )}
                  <img
                    key={`${scene.id}-${attempt}`}
                    src={imgSrc}
                    alt={scene.imageAlt}
                    referrerPolicy="no-referrer"
                    loading={isActive ? 'eager' : 'lazy'}
                    fetchPriority={isActive ? 'high' : 'low'}
                    decoding="async"
                    onLoad={(e) => handleImageLoad(scene.id, e.currentTarget)}
                    onError={() => handleImageError(scene)}
                    style={{ objectPosition: scene.objectPosition || 'center center' }}
                    className={`relative h-full w-full contrast-[1.06] saturate-[1.06] ${
                      useSmartContain
                        ? 'object-contain p-[6%]'
                        : `object-cover ${!prefersReducedMotion ? 'animate-kenburns' : ''} ${
                            isPlaying && isActive ? '' : 'animate-kenburns-paused'
                          }`
                    }`}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Atmospheric drifting mist & floating light particles */}
      <AtmosphericLayer
        particleRgb={activeScene?.particleRgb ?? '253, 224, 155'}
        ambientTint={activeScene?.ambientTint ?? 'rgba(16, 185, 129, 0.14)'}
        enabled={effective3D}
        isPlaying={isPlaying}
        parallaxOffset={parallax}
      />

      {/* Contrast scrims */}
      <div className="absolute inset-0 z-10" style={{ background: scrimGradient }} />
      <div
        className="absolute inset-0 z-10"
        style={{
          background:
            'radial-gradient(ellipse 72% 58% at 55% 32%, rgba(5,8,13,0.18) 0%, rgba(5,8,13,0.06) 55%, rgba(5,8,13,0.42) 100%)',
        }}
      />
    </div>
  );
}

/** Custom hook returning smooth damped mouse parallax coordinates */
export function useSmoothParallax(enabled: boolean) {
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const active = enabled && !prefersReduced;

    if (!active) {
      targetRef.current = { x: 0, y: 0 };
      currentRef.current = { x: 0, y: 0 };
      setParallax({ x: 0, y: 0 });
      return;
    }

    const onMouseMove = (event: MouseEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      targetRef.current = {
        x: Math.max(-1, Math.min(1, (event.clientX / w - 0.5) * 2)),
        y: Math.max(-1, Math.min(1, (event.clientY / h - 0.5) * 2)),
      };
    };

    const onMouseLeave = () => {
      targetRef.current = { x: 0, y: 0 };
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);

    let rafId = 0;
    const step = () => {
      const target = targetRef.current;
      const cur = currentRef.current;
      const nextX = cur.x + (target.x - cur.x) * 0.08;
      const nextY = cur.y + (target.y - cur.y) * 0.08;
      if (Math.abs(nextX - cur.x) > 0.0004 || Math.abs(nextY - cur.y) > 0.0004) {
        currentRef.current = { x: nextX, y: nextY };
        setParallax({ x: nextX, y: nextY });
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [enabled]);

  return parallax;
}
