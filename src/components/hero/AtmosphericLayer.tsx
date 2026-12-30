import { useEffect, useRef } from 'react';

interface AtmosphericLayerProps {
  particleRgb: string;
  ambientTint: string;
  enabled: boolean;
  isPlaying: boolean;
  parallaxOffset: { x: number; y: number };
}

interface Particle {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  depth: number;
}

export function AtmosphericLayer({
  particleRgb,
  ambientTint,
  enabled,
  isPlaying,
  parallaxOffset,
}: AtmosphericLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offsetRef = useRef(parallaxOffset);
  const colorRef = useRef(particleRgb);
  const playingRef = useRef(isPlaying);

  useEffect(() => {
    offsetRef.current = parallaxOffset;
  }, [parallaxOffset]);

  useEffect(() => {
    colorRef.current = particleRgb;
  }, [particleRgb]);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let animId = 0;
    let width = 0;
    let height = 0;

    const particles: Particle[] = Array.from({ length: 46 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.9 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * 0.00018,
      vy: -0.00008 - Math.random() * 0.00022,
      alpha: 0.16 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
      depth: 0.4 + Math.random() * 1.4,
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let tick = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      if (playingRef.current) {
        tick += 0.014;
      }

      const rgb = colorRef.current;
      const ox = offsetRef.current.x;
      const oy = offsetRef.current.y;

      for (const p of particles) {
        if (playingRef.current) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -0.04) {
            p.y = 1.04;
            p.x = Math.random();
          }
          if (p.x < -0.04) p.x = 1.04;
          if (p.x > 1.04) p.x = -0.04;
        }

        const px = p.x * width + ox * 24 * p.depth;
        const py = p.y * height + oy * 16 * p.depth;
        const twinkle = 0.55 + 0.45 * Math.sin(tick * (1.2 + p.depth * 0.4) + p.phase);
        const alpha = p.alpha * twinkle;

        const gradient = ctx.createRadialGradient(px, py, 0, px, py, p.radius * 3.4);
        gradient.addColorStop(0, `rgba(${rgb}, ${alpha})`);
        gradient.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.35})`);
        gradient.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(px, py, p.radius * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled]);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle ambient scene glow */}
      <div
        className="absolute inset-0 transition-[background] duration-1000"
        style={{
          background: `radial-gradient(65% 55% at 50% 42%, ${ambientTint} 0%, transparent 72%)`,
        }}
      />

      {/* Layered drifting mist veils */}
      {enabled && (
        <>
          <div
            className={`absolute -inset-x-[18%] bottom-[-12%] h-[58%] rounded-full blur-3xl ${
              isPlaying ? 'animate-mist-a' : 'animate-mist-a animate-kenburns-paused'
            }`}
            style={{
              background:
                'radial-gradient(50% 55% at 38% 58%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 48%, transparent 80%)',
            }}
          />
          <div
            className={`absolute -inset-x-[14%] top-[8%] h-[42%] rounded-full blur-3xl ${
              isPlaying ? 'animate-mist-b' : 'animate-mist-b animate-kenburns-paused'
            }`}
            style={{
              background:
                'radial-gradient(48% 52% at 72% 45%, rgba(255,248,230,0.16) 0%, rgba(255,255,255,0.04) 55%, transparent 82%)',
            }}
          />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        </>
      )}
    </div>
  );
}
