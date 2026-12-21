import { useEffect, useRef } from 'react';

interface SwarmNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  accent: boolean;
}

export function SwarmCanvas({
  className = '',
  density = 'subtle',
  tone = 'light',
}: {
  className?: string;
  density?: 'subtle' | 'normal';
  tone?: 'light' | 'dark';
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const lowPowerDevice =
      typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4;

    let width = 0;
    let height = 0;
    let nodes: SwarmNode[] = [];
    let frameId: number | null = null;

    const computeNodeCount = (w: number) => {
      const base = density === 'normal' ? 28 : 18;
      const scale = w < 640 ? 0.55 : w < 1024 ? 0.75 : 1;
      const powerFactor = lowPowerDevice ? 0.65 : 1;
      return Math.max(8, Math.round(base * scale * powerFactor));
    };

    const seedNodes = (w: number, h: number) => {
      const count = computeNodeCount(w);
      nodes = Array.from({ length: count }, (_, idx) => {
        const angle = (idx / count) * Math.PI * 2;
        const speed = 0.22 + (idx % 4) * 0.06;
        return {
          x: ((idx * 137.5) % Math.max(1, w - 40)) + 20,
          y: ((idx * 89.3) % Math.max(1, h - 40)) + 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: idx % 5 === 0 ? 2.4 : 1.7,
          accent: idx % 5 === 0,
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedNodes(width, height);
    };

    const drawFrame = (animate: boolean) => {
      ctx!.clearRect(0, 0, width, height);
      const linkDist = width < 640 ? 85 : 118;

      if (animate) {
        // Coordinated drift: halka sa neighbor alignment taaki smooth swarm feel aaye
        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          n.x += n.vx;
          n.y += n.vy;

          if (n.x < 10 || n.x > width - 10) n.vx *= -1;
          if (n.y < 10 || n.y > height - 10) n.vy *= -1;
          n.x = Math.max(8, Math.min(width - 8, n.x));
          n.y = Math.max(8, Math.min(height - 8, n.y));
        }
      }

      const lineColor = tone === 'dark' ? '165, 180, 252' : '79, 70, 229';
      const primaryDot = tone === 'dark' ? 'rgba(199, 210, 254, 0.55)' : 'rgba(79, 70, 229, 0.44)';
      const accentDot = tone === 'dark' ? 'rgba(52, 211, 153, 0.65)' : 'rgba(5, 150, 105, 0.56)';

      ctx!.lineWidth = 0.9;
      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const alpha = (1 - dist / linkDist) * (tone === 'dark' ? 0.22 : 0.19);
            ctx!.strokeStyle = `rgba(${lineColor}, ${alpha.toFixed(3)})`;
            ctx!.beginPath();
            ctx!.moveTo(nodes[i].x, nodes[i].y);
            ctx!.lineTo(nodes[j].x, nodes[j].y);
            ctx!.stroke();
          }
        }
      }

      for (const n of nodes) {
        ctx!.fillStyle = n.accent ? accentDot : primaryDot;
        ctx!.beginPath();
        ctx!.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx!.fill();
      }
    };

    const tick = () => {
      if (!document.hidden) {
        drawFrame(true);
      }
      frameId = window.requestAnimationFrame(tick);
    };

    resize();
    if (prefersReducedMotion) {
      drawFrame(false);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    const handleResize = () => {
      resize();
      if (prefersReducedMotion) {
        drawFrame(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [density, tone]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}

export function SwarmLoader() {
  return (
    <div className="relative flex h-9 w-9 items-center justify-center" aria-hidden="true">
      <span className="absolute h-2 w-2 -translate-x-2.5 -translate-y-1.5 rounded-full bg-indigo-500 opacity-80 motion-safe:animate-pulse" />
      <span className="absolute h-2 w-2 translate-x-2.5 -translate-y-1.5 rounded-full bg-emerald-500 opacity-80 motion-safe:animate-pulse [animation-delay:180ms]" />
      <span className="absolute h-2 w-2 translate-y-2.5 rounded-full bg-indigo-400 opacity-80 motion-safe:animate-pulse [animation-delay:360ms]" />
      <span className="h-6 w-6 rounded-full border border-indigo-200 dark:border-indigo-800/80" />
    </div>
  );
}
