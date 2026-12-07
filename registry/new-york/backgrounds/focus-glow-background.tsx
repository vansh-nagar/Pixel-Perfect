"use client";

/**
 * A blurred sky-blue dome that rises behind a white headline and tints the box, scrubbed by wheel or drag, with the sans lines blurring out so the italic line stays in focus.
 */

// How it works: one "shape" box sits at the bottom of the frame with two bell-curve domes
// and two colour slabs inside it, all under one heavy blur (70px at a 900px-tall frame) at
// 80% opacity. Scroll progress grows the box's height and slides it up, so the domes rise;
// then the domes scale out, the background tints blue and the sans lines blur away.
//
// Progress runs 0 → 1 across 11 frame heights of scroll (the original's 1000vh pinned
// section plus one viewport). Keyframes, in that progress:
//   0 → 0.15   shape height 0 → 70%      (ease-in-out)
//   0.15 → 0.3 shape height 70% → 300%   (ease-in-out, capped at the frame height)
//   0 → 0.3    shape y 200px → 0         (linear)
//   0.2 → 0.31 domes scale 1 → 3         (linear)
//   0.2 → 0.3  background white → #89c1f4 (linear), then → #a7d6ff by 0.6 (ease-in-out)
//   0.2 → 0.35 sans lines blur 0 → 5px   (ease-in-out)
// Movement is smoothed like Webflow's scroll smoothing of 70 (30% of the gap per frame).
// Every px value is relative to a 900px-tall frame, so lengths are written in cqh, and the
// blurs (which Chrome fails to paint with cqh) are scaled in JS by frameHeight / 900.

import { useEffect, useRef } from "react";
import { Instrument_Serif, Vazirmatn } from "next/font/google";

const sans = Vazirmatn({ subsets: ["latin"], weight: "400" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic" });

/** Scrub range. Past 0.45 the original hands over to other content, so it stops here. */
const MAX = 0.45;
/** Where the block settles when it first comes into view: dome up, headline crisp. */
const REST = 0.2;
/** Scroll distance for progress 0 → 1, in frame heights. */
const SCROLL_HEIGHTS = 11;
/** Drag covers ground faster than a wheel, so a short drag still scrubs the whole effect. */
const DRAG_GAIN = 3;
const INTRO_MS = 1800;
const SMOOTHING = 0.7;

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

export default function FocusGlowBackground({
  lines = ["We build the", "small details"],
  emphasis = "that matter",
  className,
}: {
  /** Sans lines; they blur out as the glow fills the frame. */
  lines?: string[];
  /** The italic serif line that stays sharp. */
  emphasis?: string;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const shapeRef = useRef<HTMLDivElement>(null);
  const darkRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const shape = shapeRef.current;
    const dark = darkRef.current;
    const light = lightRef.current;
    const text = linesRef.current;
    if (!root || !shape || !dark || !light || !text) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let target = reduced ? REST : 0;
    let current = target;
    let visible = false;
    let introStart = reduced ? -1 : 0; // 0 = intro not started yet, -1 = done
    let raf = 0;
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
      text.style.filter = `blur(${5 * k * seg(p, 0.2, 0.35, true)}px)`;
      shape.style.filter = `blur(${70 * k}px)`;
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;

      if (introStart > 0) {
        const t = Math.min(1, (now - introStart) / INTRO_MS);
        target = REST * easeInOut(t);
        if (t >= 1) introStart = -1;
      }

      current = reduced
        ? target
        : current + (target - current) * (1 - SMOOTHING ** (dt * 60));
      if (Math.abs(target - current) < 1e-4) current = target;
      apply(current);

      if (visible && (current !== target || introStart > 0)) raf = requestAnimationFrame(tick);
      else last = 0;
    };

    const wake = () => {
      if (visible && !raf) raf = requestAnimationFrame(tick);
    };

    const nudge = (dp: number) => {
      introStart = -1; // the viewer took over
      target = Math.min(MAX, Math.max(0, target + dp));
      wake();
    };

    const onWheel = (e: WheelEvent) => {
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * root.clientHeight : e.deltaY;
      // At either end, let the page scroll on instead of trapping the wheel.
      if ((px > 0 && target >= MAX) || (px < 0 && target <= 0)) return;
      e.preventDefault();
      e.stopPropagation(); // keep smooth-scroll libraries (Lenis) from also scrolling the page
      nudge(px / (SCROLL_HEIGHTS * root.clientHeight));
    };

    let dragY: number | null = null;
    const onDown = (e: PointerEvent) => {
      dragY = e.clientY;
      root.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (dragY === null) return;
      const dy = dragY - e.clientY; // drag up = scroll down
      dragY = e.clientY;
      nudge((dy * DRAG_GAIN) / (SCROLL_HEIGHTS * root.clientHeight));
    };
    const onUp = () => {
      dragY = null;
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        return;
      }
      if (introStart === 0) introStart = performance.now();
      wake();
    });

    const ro = new ResizeObserver(() => {
      k = root.clientHeight / 900;
      apply(current);
    });

    apply(current);
    io.observe(root);
    ro.observe(root);
    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);

    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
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
      className={`relative h-full w-full touch-none overflow-hidden bg-white select-none ${className ?? ""}`}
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

      <h2
        className={`pointer-events-none absolute inset-0 z-[2] m-auto flex h-fit flex-col items-center text-center font-normal text-white ${sans.className}`}
        style={{
          width: "min(66.7cqh, 92cqw)",
          fontSize: "min(8.89cqh, 9cqw)",
          lineHeight: 1,
        }}
      >
        <span ref={linesRef} style={{ willChange: "filter" }}>
          {lines.map((line, i) => (
            <span key={i} className="block">
              {line}
            </span>
          ))}
        </span>
        <span className={`block italic ${serif.className}`} style={{ lineHeight: 0.9 }}>
          {emphasis}
        </span>
      </h2>
    </div>
  );
}
