/**
 * Hover an image and it breaks into coarse pixels, swaps to a second image at the peak, then resolves back to sharp.
 */
"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const DURATION = 650;
/** Largest pixel block at the peak, in CSS pixels. */
const PEAK_BLOCK = 22;

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const smoothstep = (a: number, b: number, t: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Paint an image into a canvas with object-fit: cover. */
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * k;
  const ih = img.naturalHeight * k;
  ctx.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}

export function PixelSwapImage({
  src,
  hoverSrc,
  alt = "",
  className,
}: {
  src: string;
  hoverSrc: string;
  alt?: string;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const a = document.createElement("canvas");
    const b = document.createElement("canvas");
    const mix = document.createElement("canvas");
    const small = document.createElement("canvas");
    const actx = a.getContext("2d")!;
    const bctx = b.getContext("2d")!;
    const mctx = mix.getContext("2d")!;
    const sctx = small.getContext("2d")!;

    let images: [HTMLImageElement, HTMLImageElement] | null = null;
    let dpr = 1;
    let amount = 0; // 0 = first image, 1 = hover image
    let frame = 0;
    let disposed = false;

    // Blend the two sources; the cross-over is squeezed into the middle of the
    // move so it happens while the blocks are at their largest.
    const compose = (t: number) => {
      const w = mix.width;
      const h = mix.height;
      const k = smoothstep(0.38, 0.62, t);
      mctx.globalAlpha = 1;
      mctx.clearRect(0, 0, w, h);
      mctx.drawImage(a, 0, 0);
      if (k > 0) {
        mctx.globalAlpha = k;
        mctx.drawImage(b, 0, 0);
      }
    };

    const draw = (t: number, block: number) => {
      compose(t);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (block <= 1) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(mix, 0, 0);
        return;
      }
      // Downsample, then scale back up with smoothing off: a clean mosaic.
      small.width = Math.max(1, Math.ceil(mix.width / block));
      small.height = Math.max(1, Math.ceil(mix.height / block));
      sctx.imageSmoothingEnabled = true;
      sctx.drawImage(mix, 0, 0, small.width, small.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
    };

    const layout = () => {
      if (!images) return;
      const r = wrap.getBoundingClientRect();
      if (!r.width || !r.height) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(r.width * dpr);
      const h = Math.round(r.height * dpr);
      for (const c of [canvas, a, b, mix]) {
        c.width = w;
        c.height = h;
      }
      cover(actx, images[0], w, h);
      cover(bctx, images[1], w, h);
      draw(amount, 1);
    };

    const animateTo = (target: number) => {
      cancelAnimationFrame(frame);
      if (!images) return;
      if (reduced.matches) {
        amount = target;
        draw(amount, 1);
        return;
      }
      const from = amount;
      const start = performance.now();
      const tick = (now: number) => {
        const p = clamp((now - start) / DURATION);
        amount = from + (target - from) * easeOut(p);
        // Blocks swell to the peak mid-move, then shrink back to 1px.
        const block = p === 1 ? 1 : Math.max(1, Math.round(Math.sin(p * Math.PI) * PEAK_BLOCK * dpr));
        draw(amount, block);
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    Promise.all([loadImage(src), loadImage(hoverSrc)])
      .then((imgs) => {
        if (disposed) return;
        images = imgs;
        layout();
      })
      .catch(() => {});

    const ro = new ResizeObserver(layout);
    ro.observe(wrap);

    const enter = () => animateTo(1);
    const leave = () => animateTo(0);
    const focus = () => wrap.matches(":focus-visible") && animateTo(1);
    wrap.addEventListener("pointerenter", enter);
    wrap.addEventListener("pointerleave", leave);
    wrap.addEventListener("focus", focus);
    wrap.addEventListener("blur", leave);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      wrap.removeEventListener("pointerenter", enter);
      wrap.removeEventListener("pointerleave", leave);
      wrap.removeEventListener("focus", focus);
      wrap.removeEventListener("blur", leave);
    };
  }, [src, hoverSrc]);

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      role="img"
      aria-label={alt}
      className={cn("relative overflow-hidden bg-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-white/70", className)}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

const DEMO = [
  { src: "/transitions/layered-wipe-gallery/cantilever.webp", hoverSrc: "/transitions/layered-wipe-gallery/stairwell.webp" },
  { src: "/transitions/layered-wipe-gallery/parapet.webp", hoverSrc: "/transitions/layered-wipe-gallery/threshold.webp" },
  { src: "/transitions/layered-wipe-gallery/monolith.webp", hoverSrc: "/transitions/layered-wipe-gallery/terrace.webp" },
];

/** Demo: three tiles, each swapping to a second image on hover. */
export default function PixelSwapGallery({ className }: { className?: string }) {
  return (
    <div className={cn("grid h-full w-full place-items-center bg-[#0c0c0c] p-[6%]", className)}>
      <div className="grid w-full max-w-4xl grid-cols-3 gap-3 sm:gap-4">
        {DEMO.map((item, i) => (
          <PixelSwapImage
            key={i}
            src={item.src}
            hoverSrc={item.hoverSrc}
            alt={`Gallery image ${i + 1}`}
            className="aspect-[3/4] rounded-md"
          />
        ))}
      </div>
    </div>
  );
}
