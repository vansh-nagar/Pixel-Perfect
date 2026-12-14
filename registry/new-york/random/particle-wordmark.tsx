/**
 * A wordmark printed as a grid of dots: the dots fly in from random spots and spring into the letters, then scatter away from the cursor and drift back home.
 */
"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

type Particle = {
  ox: number;
  oy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ease: number;
  targetEase: number;
  friction: number;
};

export default function ParticleWordmark({
  text = "PIXELPERFECT",
  color = "#A0A0A0",
  background = "#ffffff",
  className,
}: {
  text?: string;
  color?: string;
  background?: string;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dpr = 1;
    let W = 0;
    let H = 0;
    let gap = 4;
    let dot = 2;
    let particles: Particle[] = [];

    // Mouse influence: a squared radius of 3000 css px², as in the original.
    const mouse = { x: -1e4, y: -1e4, active: false, r2: 3000, r: Math.sqrt(3000), timer: 0 };

    const build = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, Math.round(root.clientWidth * dpr));
      H = Math.max(1, Math.round(root.clientHeight * dpr));
      canvas.width = W;
      canvas.height = H;
      gap = 4 * dpr;
      dot = 2 * dpr;
      mouse.r2 = 3000 * dpr;
      mouse.r = Math.sqrt(mouse.r2);

      // Rasterise the word, stretched wide like a display wordmark, then
      // sample every `gap` px. The source font is never shown.
      const family = getComputedStyle(root).fontFamily || "sans-serif";
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#000";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      const targetW = W * 0.92;
      let size = H * 0.42;
      ctx.font = `800 ${size}px ${family}`;
      const measured = ctx.measureText(text).width;
      // Squash or stretch horizontally to fill the width at this cap height.
      const sx = targetW / measured;
      if (sx < 0.55) {
        size *= sx / 0.55;
        ctx.font = `800 ${size}px ${family}`;
      }
      const stretch = Math.min(2.4, targetW / ctx.measureText(text).width);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(stretch, 1);
      ctx.fillText(text, 0, 0);
      ctx.restore();

      const data = ctx.getImageData(0, 0, W, H).data;
      ctx.clearRect(0, 0, W, H);
      const prev = particles;
      particles = [];
      for (let y = 0; y < H; y += gap) {
        for (let x = 0; x < W; x += gap) {
          if (data[(y * W + x) * 4 + 3] > 0) {
            const old = prev[particles.length];
            particles.push({
              ox: x,
              oy: y,
              x: old ? old.x : reduced ? x : Math.random() * W,
              y: old ? old.y : reduced ? y : Math.random() * H,
              vx: 0,
              vy: 0,
              ease: 0.04 + 0.04 * Math.random(),
              targetEase: 0.2 + 0.2 * Math.random(),
              friction: 0.8 + 0.15 * Math.random(),
            });
          }
        }
      }
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * dpr;
      mouse.y = (e.clientY - r.top) * dpr;
      mouse.active = true;
      clearTimeout(mouse.timer);
      mouse.timer = window.setTimeout(() => (mouse.active = false), 100);
    };

    const frame = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const p of particles) {
        if (mouse.active) {
          const dx = mouse.x - p.x;
          const dy = mouse.y - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < mouse.r2) {
            p.ease = p.targetEase;
            const d = Math.sqrt(d2) || 1;
            const force = (-(mouse.r - d) / mouse.r) * 150 * (0.5 + Math.random());
            p.vx += (dx / d) * force + (Math.random() - 0.5);
            p.vy += (dy / d) * force + (Math.random() - 0.5);
          }
        }
        p.x += (p.vx *= p.friction) + (p.ox - p.x) * p.ease;
        p.y += (p.vy *= p.friction) + (p.oy - p.y) * p.ease;
        ctx.moveTo(p.x + dot / 2, p.y);
        ctx.arc(p.x, p.y, dot / 2, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    let raf = 0;
    let visible = false;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (visible) frame();
    };

    build();
    loop();
    const ro = new ResizeObserver(build);
    ro.observe(root);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(root);
    root.addEventListener("pointermove", onMove);
    // Rebuild once webfonts settle so the letters use the real face.
    document.fonts?.ready.then(() => build());

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(mouse.timer);
      ro.disconnect();
      io.disconnect();
      root.removeEventListener("pointermove", onMove);
    };
  }, [text, color]);

  return (
    <div
      ref={rootRef}
      className={cn("relative h-full w-full overflow-hidden font-sans", className)}
      style={{ background }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label={text} role="img" />
    </div>
  );
}
