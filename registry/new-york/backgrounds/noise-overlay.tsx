"use client";

/**
 * Animated film grain that flickers over the whole page, or over one container.
 */

// A 256px tile of random noise is drawn once on a canvas, then the layer jumps to a
// random offset 12 times a second (steps, no tweening), so the grain flickers like film
// instead of sliding. Defaults: monochrome 1px grain, soft-light at 25% opacity.

import { useEffect, useRef } from "react";

const TILE = 256;
const POSITIONS = 10; // offsets per loop
const FPS = 12; // offsets per second

function noiseTile(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

// Whole-pixel offsets inside one tile, so the pattern always lines up when it jumps.
function grainKeyframes() {
  const frames: string[] = [];
  for (let i = 0; i <= POSITIONS; i++) {
    const last = i === POSITIONS;
    const x = last ? 0 : -Math.floor(Math.random() * TILE);
    const y = last ? 0 : -Math.floor(Math.random() * TILE);
    frames.push(
      `${((i / POSITIONS) * 100).toFixed(2)}%{transform:translate3d(${x}px,${y}px,0)}`,
    );
  }
  return `@keyframes noise-grain{${frames.join("")}}`;
}

export type NoiseOverlayProps = {
  opacity?: number;
  blendMode?: React.CSSProperties["mixBlendMode"];
  /** Fixed over the viewport (default). Set false to fill the nearest positioned parent. */
  fixed?: boolean;
};

export default function NoiseOverlay({
  opacity = 0.25,
  blendMode = "soft-light",
  fixed = true,
}: NoiseOverlayProps) {
  const layer = useRef<HTMLDivElement>(null);
  const keyframes = useRef<HTMLStyleElement>(null);

  // The noise is random, so it's made on the client after mount and written straight to
  // the DOM. Server and client render the same empty layer, so hydration matches.
  useEffect(() => {
    if (!layer.current || !keyframes.current) return;
    keyframes.current.textContent = `${grainKeyframes()}
@media (prefers-reduced-motion: reduce){.noise-grain{animation:none!important}}`;
    layer.current.style.backgroundImage = `url(${noiseTile(TILE)})`;
    layer.current.style.animation = `noise-grain ${POSITIONS / FPS}s steps(1, end) infinite`;
  }, []);

  return (
    <div
      aria-hidden
      className={`pointer-events-none inset-0 overflow-hidden ${
        fixed ? "fixed z-[9999]" : "absolute"
      }`}
      style={{ mixBlendMode: blendMode, opacity }}
    >
      <style ref={keyframes} />
      {/* One tile larger than the area on each axis, so any offset still covers it. */}
      <div
        ref={layer}
        className="noise-grain absolute top-0 left-0 will-change-transform"
        style={{
          right: -TILE,
          bottom: -TILE,
          backgroundSize: `${TILE}px ${TILE}px`,
          imageRendering: "pixelated",
        }}
      />
    </div>
  );
}
