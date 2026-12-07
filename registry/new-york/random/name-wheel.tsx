"use client";

/**
 * A list of names on a 3D drum: wheel, drag or arrow keys roll it, the centred name turns solid while the rest fade and stretch away in perspective, and a tick ruler on the side scrubs along on a spring.
 */

import { Inter_Tight } from "next/font/google";
import { useEffect, useRef } from "react";

const font = Inter_Tight({ subsets: ["latin"], weight: "700" });

const DEFAULT_NAMES = [
  "Keyframes",
  "Spring Physics",
  "Ease Out",
  "Stagger",
  "Scroll Trigger",
  "Shared Layout",
  "Morph",
  "Parallax",
  "Shaders",
  "Particles",
  "Magnetic",
  "Spline",
  "Timeline",
  "Overshoot",
];

// Numbers taken from the reference (1440×900 desktop) and scaled by the box.
const REF_SIZE = 900; // min(viewport w, h) the reference values were read at
const FONT_PX = 48; // 3em at a 16px root
const RADIUS = 0.4; // drum radius = min(w, h) × 0.4
const PERSPECTIVE = 0.7; // perspective: 70vw → 0.7 × box width
const SPREAD_DEG = (360 / 48) * 20; // 48 cylinder zones, names span 20 of them = 150°
const SCROLL_PX = 2000; // wheel distance for the full 150° (pin length +=2000)
const LERP = 0.125; // Lenis smoothing factor, per 60fps frame
const TICKS_PER_NAME = 4; // round(tick multiplier 8 / 2)
const EDGE_PX = 32; // ruler inset from its edge
const DIM_OPACITY = 0.05; // every name but the active one
// Ruler: ticks swell in a smooth Gaussian around a marker that chases the drum
// on a slightly underdamped spring, so it lags fast scrolls and overshoots a hair.
// Widths in em at a 16px base; rest/peak match the reference's .75em/1.5em ticks.
const TICK = { rest: 0.75, peak: 1.5, restOpacity: 0.18, peakOpacity: 0.85 };
const SPRING = { stiffness: 170, damping: 20 }; // ζ ≈ 0.77
const FALLOFF = { sigma: 1.8, stretch: 0.06, maxStretch: 3 }; // in ticks; widens with speed

type NameWheelProps = {
  names?: string[];
  /** Index centred on mount. Defaults to the middle of the list. */
  initialIndex?: number;
  /** Edge the tick ruler sits on. */
  side?: "left" | "right";
  className?: string;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export default function NameWheel({
  names = DEFAULT_NAMES,
  initialIndex,
  side = "right",
  className,
}: NameWheelProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const drumRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const rulerRef = useRef<HTMLDivElement>(null);

  const count = names.length;
  const tickCount = Math.max(1, count * TICKS_PER_NAME);
  const start = initialIndex ?? Math.floor((count - 1) / 2);

  useEffect(() => {
    const root = rootRef.current;
    const drum = drumRef.current;
    if (!root || !drum || count === 0) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const startProgress = count > 1 ? clamp01(start / (count - 1)) : 0;
    let target = startProgress;
    let current = startProgress;
    let scale = 1;
    let radius = 0;
    let visible = true;
    let raf = 0;
    let last = 0;
    let activeIndex = -1;
    // Marker position and velocity, in ticks.
    let marker = startProgress * (tickCount - 1);
    let markerV = 0;

    const step = count > 1 ? SPREAD_DEG / (count - 1) : SPREAD_DEG;

    const layout = () => {
      const { width, height } = root.getBoundingClientRect();
      const min = Math.min(width, height);
      scale = min / REF_SIZE;
      radius = min * RADIUS;
      root.style.perspective = `${width * PERSPECTIVE}px`;
      root.style.setProperty("--nw-font", `${FONT_PX * scale}px`);
      root.style.setProperty("--nw-tick-em", `${Math.max(10, 16 * scale)}px`);
      root.style.setProperty("--nw-ruler", `${min * RADIUS}px`);
      root.style.setProperty("--nw-edge", `${Math.max(14, EDGE_PX * scale)}px`);
      itemRefs.current.forEach((el, i) => {
        if (!el) return;
        const deg = i * step;
        const rad = (deg * Math.PI) / 180;
        el.style.transform = `translate3d(-50%, -50%, 0) translate3d(0px, ${Math.sin(rad) * radius}px, ${Math.cos(rad) * radius}px) rotateX(${-deg}deg)`;
      });
    };

    const paint = () => {
      drum.style.transform = `rotateX(${current * SPREAD_DEG}deg)`;

      const active = Math.round(current * (count - 1));
      if (active !== activeIndex) {
        activeIndex = active;
        itemRefs.current.forEach((el, i) => {
          if (!el) return;
          el.style.opacity = i === active ? "1" : String(DIM_OPACITY);
          el.setAttribute("aria-selected", String(i === active));
        });
      }

      const ruler = rulerRef.current;
      if (!ruler) return;
      const sigma =
        FALLOFF.sigma + Math.min(FALLOFF.maxStretch, Math.abs(markerV) * FALLOFF.stretch);
      const minScale = TICK.rest / TICK.peak;
      Array.from(ruler.children).forEach((child, i) => {
        const d = (i - marker) / sigma;
        const w = Math.exp(-0.5 * d * d);
        const tick = child as HTMLElement;
        tick.style.transform = `translateY(-50%) scaleX(${minScale + (1 - minScale) * w})`;
        tick.style.opacity = String(TICK.restOpacity + (TICK.peakOpacity - TICK.restOpacity) * w);
      });
    };

    // Semi-implicit Euler in small substeps; returns true while still moving.
    const stepMarker = (dt: number) => {
      const goal = current * (tickCount - 1);
      if (reduceMotion.matches) {
        marker = goal;
        markerV = 0;
        return false;
      }
      const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / sub;
      for (let k = 0; k < sub; k++) {
        markerV += (SPRING.stiffness * (goal - marker) - SPRING.damping * markerV) * h;
        marker += markerV * h;
      }
      if (Math.abs(goal - marker) < 1e-3 && Math.abs(markerV) < 1e-2) {
        marker = goal;
        markerV = 0;
        return false;
      }
      return true;
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      if (reduceMotion.matches) {
        current = target;
      } else {
        // Frame-rate independent version of Lenis' lerp(current, target, 0.125).
        current += (target - current) * (1 - Math.exp(-LERP * 60 * dt));
      }
      if (Math.abs(target - current) < 1e-5) current = target;
      const springing = stepMarker(dt);
      paint();
      if ((current !== target || springing) && visible) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };

    const setTarget = (next: number) => {
      target = clamp01(next);
      wake();
    };

    // Wheel: the reference pins the section for 2000px of scroll, scaled to the box.
    const onWheel = (e: WheelEvent) => {
      const delta =
        e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      // At either end, let the page scroll on.
      if ((delta < 0 && target <= 0) || (delta > 0 && target >= 1)) return;
      e.preventDefault();
      setTarget(target + delta / (SCROLL_PX * Math.max(scale, 0.35)));
    };

    // Drag: the front of the drum follows the pointer one-to-one.
    let dragId: number | null = null;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    const arcPx = () => Math.max(1, radius * ((SPREAD_DEG * Math.PI) / 180));

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragId = e.pointerId;
      lastY = e.clientY;
      lastT = e.timeStamp;
      velocity = 0;
      root.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== dragId) return;
      const dy = e.clientY - lastY;
      const dt = Math.max(1, e.timeStamp - lastT);
      lastY = e.clientY;
      lastT = e.timeStamp;
      const dp = -dy / arcPx();
      velocity = velocity * 0.6 + (dp / dt) * 0.4;
      setTarget(target + dp);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== dragId) return;
      dragId = null;
      if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
      // A short fling, like Lenis' touch inertia.
      if (e.timeStamp - lastT < 80) setTarget(target + velocity * 180);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (count < 2) return;
      const one = 1 / (count - 1);
      const nearest = Math.round(target * (count - 1)) / (count - 1);
      if (e.key === "ArrowDown" || e.key === "ArrowRight") setTarget(nearest + one);
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") setTarget(nearest - one);
      else if (e.key === "Home") setTarget(0);
      else if (e.key === "End") setTarget(1);
      else return;
      e.preventDefault();
    };

    const resize = new ResizeObserver(() => {
      layout();
      paint();
    });
    resize.observe(root);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      }
    });
    io.observe(root);

    layout();
    paint();

    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerup", onPointerUp);
    root.addEventListener("pointercancel", onPointerUp);
    root.addEventListener("keydown", onKeyDown);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      resize.disconnect();
      io.disconnect();
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", onPointerUp);
      root.removeEventListener("pointercancel", onPointerUp);
      root.removeEventListener("keydown", onKeyDown);
    };
  }, [count, tickCount, start]);

  const minScale = TICK.rest / TICK.peak;
  const ruler = (
    <div
      ref={rulerRef}
      aria-hidden="true"
      className="pointer-events-none absolute w-0"
      style={{
        [side]: "var(--nw-edge)",
        top: "calc(50% - var(--nw-ruler) / 2)",
        height: "var(--nw-ruler)",
        fontSize: "var(--nw-tick-em)",
      }}
    >
      {Array.from({ length: tickCount }, (_, t) => (
        <div
          key={t}
          className="absolute bg-[#151515] will-change-transform"
          style={{
            [side]: 0,
            top: `${tickCount > 1 ? (t / (tickCount - 1)) * 100 : 50}%`,
            height: "max(1px, calc(var(--nw-tick-em) * 0.094))",
            width: `${TICK.peak}em`,
            opacity: TICK.restOpacity,
            transform: `translateY(-50%) scaleX(${minScale})`,
            transformOrigin: side,
          }}
        />
      ))}
    </div>
  );

  return (
    <div
      ref={rootRef}
      role="listbox"
      aria-label="Names"
      tabIndex={0}
      className={`relative h-full w-full cursor-grab touch-none overflow-hidden bg-white select-none outline-none active:cursor-grabbing ${font.className} ${className ?? ""}`}
    >
      {ruler}
      <div
        ref={drumRef}
        className="absolute inset-0"
        style={{ transformStyle: "preserve-3d", transformOrigin: "50% 50%" }}
      >
        {names.map((name, i) => (
          <span
            key={`${name}-${i}`}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            role="option"
            aria-selected={i === start}
            className="absolute top-1/2 left-1/2 block w-full text-center whitespace-nowrap text-[#151515]"
            style={{
              fontSize: "var(--nw-font)",
              lineHeight: 1,
              letterSpacing: "-0.0098em",
              backfaceVisibility: "hidden",
              opacity: DIM_OPACITY,
            }}
          >
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
