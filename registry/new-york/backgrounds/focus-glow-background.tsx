"use client";

/**
 * A blurred sky-blue dome that rises from the bottom edge, floods the box with blue, then sinks again on a slow loop.
 */

// How it works: one "shape" box sits at the bottom of the frame with two bell-curve domes
// and two colour slabs inside it, all under one heavy blur (70px at a 900px-tall frame) at
// 80% opacity. A looping progress value grows the box's height and slides it up, so the
// domes rise; then the domes scale out and the background tints blue. Keyframes, in progress:
//   0 → 0.15   shape height 0 → 70%      (ease-in-out)
//   0.15 → 0.3 shape height 70% → 300%   (ease-in-out, capped at the frame height)
//   0 → 0.3    shape y 200px → 0         (linear)
//   0.2 → 0.31 domes scale 1 → 3         (linear)
//   0.2 → 0.3  background white → #89c1f4 (linear), then → #a7d6ff by 0.6 (ease-in-out)
// Every px value is relative to a 900px-tall frame, so lengths are written in cqh, and the
// blur (which Chrome fails to paint with cqh) is scaled in JS by frameHeight / 900.

import { useEffect, useRef } from "react";
/** Peak progress of the loop. Past 0.45 the original hands over to other content. */
const MAX = 0.42;
/** Where it rests when the viewer prefers reduced motion: dome up. */
const REST = 0.2;
/** One loop, in seconds: rise, hold at the top, sink, rest at the bottom. */
const RISE = 3.6;
const HOLD_TOP = 1.4;
const SINK = 3.2;
const HOLD_BOTTOM = 0.8;
const LOOP = RISE + HOLD_TOP + SINK + HOLD_BOTTOM;

const WHITE: RGB = [255, 255, 255];
const TINT: RGB = [137, 193, 244];
const DEEP: RGB = [167, 214, 255];

type RGB = [number, number, number];

// cubic-bezier(.42, 0, .58, 1), Webflow's "easeInOut", solved for x by Newton steps.
function easeInOut(x: number) {
  const bez = (t: number, a: number, b: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let t = x;
  for (let i = 0; i < 6; i++) {
    const dx =
      3 * 0.42 * (1 - t) ** 2 + 6 * (0.58 - 0.42) * t * (1 - t) + 3 * (1 - 0.58) * t * t;
    if (Math.abs(dx) < 1e-6) break;
    t -= (bez(t, 0.42, 0.58) - x) / dx;
  }
  return bez(Math.min(1, Math.max(0, t)), 0, 1);
}

/** 0 → 1 as p goes from a to b, optionally eased. */
function seg(p: number, a: number, b: number, ease = false) {
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return ease ? easeInOut(t) : t;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRGB = (a: RGB, b: RGB, t: number) =>
  `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join(",")})`;

// Bell-curve domes, drawn to the frame's height (background-size: auto 100%).
const dome = (w: number, h: number, peak: number, shoulder: number, fill: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path d="M${peak} 0C${peak - shoulder} 0 ${w * 0.27} ${h} 0 ${h}H${w}C${w * 0.73} ${h} ${peak + shoulder} 0 ${peak} 0Z" fill="${fill}"/></svg>`,
  )}")`;
const DARK_DOME = dome(2000, 833, 1000, 380, "#6DB1F0");
const LIGHT_DOME = dome(2300, 1042, 1150, 430, "#75E1FF");

/** Loop progress at time t (seconds). */
function loopAt(t: number) {
  const x = t % LOOP;
  if (x < RISE) return MAX * easeInOut(x / RISE);
  if (x < RISE + HOLD_TOP) return MAX;
  if (x < RISE + HOLD_TOP + SINK) return MAX * (1 - easeInOut((x - RISE - HOLD_TOP) / SINK));
  return 0;
}

export default function FocusGlowBackground({ className }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const shapeRef = useRef<HTMLDivElement>(null);
  const darkRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const shape = shapeRef.current;
    const dark = darkRef.current;
    const light = lightRef.current;
    if (!root || !shape || !dark || !light) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let elapsed = 0; // loop clock, paused while off screen
    let last = 0;
    let k = root.clientHeight / 900; // px scale against the original 900px frame

    const apply = (p: number) => {
      const h =
        p < 0.15 ? 70 * seg(p, 0, 0.15, true) : mix(70, 300, seg(p, 0.15, 0.3, true));
      shape.style.height = `${h}%`;
      shape.style.transform = `translate3d(0, ${mix(200, 0, seg(p, 0, 0.3)) / 9}cqh, 0)`;
      const s = `scale(${mix(1, 3, seg(p, 0.2, 0.31))})`;
      dark.style.transform = s;
      light.style.transform = s;
      root.style.backgroundColor =
        p < 0.3
          ? mixRGB(WHITE, TINT, seg(p, 0.2, 0.3))
          : mixRGB(TINT, DEEP, seg(p, 0.3, 0.6, true));
      shape.style.filter = `blur(${70 * k}px)`;
    };

    const tick = (now: number) => {
      elapsed += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      apply(loopAt(elapsed));
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      if (entry.isIntersecting && !reduced) raf = requestAnimationFrame(tick);
    });

    const ro = new ResizeObserver(() => {
      k = root.clientHeight / 900;
      apply(reduced ? REST : loopAt(elapsed));
    });

    apply(reduced ? REST : 0);
    io.observe(root);
    ro.observe(root);

    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const domeStyle = {
    width: "100%",
    height: "50cqh",
    backgroundPosition: "50% 0",
    backgroundRepeat: "no-repeat",
    backgroundSize: "auto 100%",
  } as const;

  return (
    <div
      ref={rootRef}
      className={`relative h-full w-full overflow-hidden bg-white ${className ?? ""}`}
      style={{ containerType: "size" }}
    >
      {/* The glow: grows up from the bottom edge; its contents hang from its top. */}
      <div
        ref={shapeRef}
        aria-hidden
        className="absolute inset-x-0 bottom-0 z-[1] overflow-hidden"
        style={{
          height: 0,
          maxHeight: "100%",
          opacity: 0.8,
          transformOrigin: "50% 0",
        }}
      >
        <div
          ref={darkRef}
          className="absolute z-10"
          style={{ ...domeStyle, top: "20cqh", backgroundImage: DARK_DOME }}
        />
        <div
          ref={lightRef}
          className="relative z-0"
          style={{ ...domeStyle, backgroundImage: LIGHT_DOME }}
        />
        <div className="relative" style={{ height: "40cqh", top: "15cqh", background: "#6db1f0" }} />
        <div
          className="relative z-[-5]"
          style={{ height: "40cqh", top: "-41.3cqh", background: "#67dfff" }}
        />
      </div>

    </div>
  );
}
