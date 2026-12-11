/**
 * A set of 24 dot-matrix icons on a 5×5 grid: each rests as a dim glyph and comes alive in colour, looping continuously while hovered or focused (radar, scan, route, pulse, loader, heartbeat, equalizer, rain, check, terminal and more).
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const N = 5; // 5×5 matrix
const CELL = 4; // viewBox units per cell
const DOT = 2.5;

type Pattern = {
  name: string;
  /** Resting glyph (0..1 per dot). */
  idle: (x: number, y: number) => number;
  /** Animated intensity (0..1) for dot x,y at time t in seconds. */
  live: (x: number, y: number, t: number) => number;
};

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const mod = (n: number, m: number) => ((n % m) + m) % m;
const hash = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};
const TAU = Math.PI * 2;

// Angular wake behind a rotating beam (0 = on the beam).
const wake = (x: number, y: number, a: number, len: number) => {
  const d = mod(a - Math.atan2(y - 2, x - 2), TAU);
  return clamp(1 - d / len);
};

// Cell lists for the path-based glyphs.
const ROUTE: [number, number][] = [
  [0, 4], [0, 3], [1, 3], [1, 2], [2, 2], [3, 2], [3, 1], [3, 0], [4, 0],
];
// Perimeter, clockwise from the top-left corner.
const RING: [number, number][] = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3],
  [4, 4], [3, 4], [2, 4], [1, 4], [0, 4], [0, 3], [0, 2], [0, 1],
];
const CHECK: [number, number][] = [[0, 2], [1, 3], [2, 2], [3, 1], [4, 0]];
const BOLT: [number, number][] = [[3, 0], [2, 1], [1, 2], [2, 2], [3, 2], [2, 3], [1, 4]];
const HEART = [".X.X.", "XXXXX", "XXXXX", ".XXX.", "..X.."];
const at = (list: [number, number][], x: number, y: number) =>
  list.findIndex(([px, py]) => px === x && py === y);

const PATTERNS: Pattern[] = [
  {
    name: "Search",
    idle: (x, y) => ((x + y) % 2 === 0 && Math.hypot(x - 2, y - 2) < 2.3 ? 0.55 : 0.18),
    live: (x, y, t) => {
      if (x === 2 && y === 2) return 1;
      const ring = Math.abs(Math.hypot(x - 2, y - 2) - ((t * 2) % 3)) < 0.5 ? 0.35 : 0;
      return Math.max(0.12, wake(x, y, t * 2.4, 2.2), ring);
    },
  },
  {
    name: "Scrape",
    idle: () => 0.32,
    live: (x, y, t) => {
      const dist = ((t * 1.1) % 1.6) * N - y;
      if (dist < 0) return 0.14;
      if (dist < 1) return 1;
      return clamp(0.75 - (dist - 1) * 0.06) * (x % 2 === 0 || dist > 2 ? 1 : 0.8);
    },
  },
  {
    name: "Map",
    idle: (x, y) => (at(ROUTE, x, y) >= 0 ? 0.5 : 0.12),
    live: (x, y, t) => {
      const i = at(ROUTE, x, y);
      if (i < 0) return 0.1;
      const behind = ((t * 7) % (ROUTE.length + 4)) - i;
      if (behind < 0) return 0.18;
      if (behind < 1) return 1;
      return clamp(0.85 - behind * 0.12, 0.3);
    },
  },
  {
    name: "Crawl",
    idle: (x, y) => (x === y || x + y === 4 ? 0.6 : 0.1),
    live: (x, y, t) => {
      const onX = x === y || x + y === 4;
      const hit = Math.abs(Math.max(Math.abs(x - 2), Math.abs(y - 2)) - ((t * 3.2) % 4)) < 0.6;
      if (onX) return hit ? 1 : 0.45;
      return hit && (x + y) % 2 === 1 ? 0.35 : 0.08;
    },
  },
  {
    name: "Pulse",
    idle: (x, y) => (x === 2 && y === 2 ? 0.7 : Math.abs(x - 2) + Math.abs(y - 2) === 2 ? 0.45 : 0.1),
    live: (x, y, t) => {
      const d = Math.abs(x - 2) + Math.abs(y - 2);
      if (d === 0) return 0.6 + 0.4 * Math.cos(t * 7);
      const gap = Math.abs(d - ((t * 5) % 6));
      return gap < 0.6 ? 1 : gap < 1.4 ? 0.3 : 0.08;
    },
  },
  {
    name: "Loader",
    idle: (x, y) => (at(RING, x, y) >= 0 ? (at(RING, x, y) % 2 ? 0.2 : 0.45) : 0.06),
    live: (x, y, t) => {
      const i = at(RING, x, y);
      if (i < 0) return x === 2 && y === 2 ? 0.2 : 0.05;
      const behind = mod((t * 12) % 16 - i, 16);
      return behind < 1 ? 1 : clamp(1 - behind * 0.13, 0.1);
    },
  },
  {
    name: "Spinner",
    idle: (x, y) => (x === 2 || y === 2 ? 0.5 : 0.08),
    live: (x, y, t) => {
      if (x === 2 && y === 2) return 1;
      if (Math.hypot(x - 2, y - 2) > 2.3) return 0.05;
      // Both arms of the bar: fold the angle to half a turn.
      const d = mod(t * 5 - Math.atan2(y - 2, x - 2), Math.PI);
      return Math.max(0.08, clamp(1 - d / 1.1));
    },
  },
  {
    name: "Heart",
    idle: (x, y) => (HEART[y][x] === "X" ? 0.5 : 0.06),
    live: (x, y, t) => {
      const b = t % 1.1;
      const beat = clamp(Math.exp(-((b - 0.1) ** 2) / 0.003) + 0.7 * Math.exp(-((b - 0.32) ** 2) / 0.003));
      if (HEART[y][x] === "X") return 0.3 + 0.7 * beat;
      return 0.05 + beat * 0.12;
    },
  },
  {
    name: "Equalizer",
    idle: (x, y) => (4 - y < [2, 4, 3, 5, 2][x] ? 0.45 : 0.08),
    live: (x, y, t) => {
      const h = 1 + 4 * (0.5 + 0.5 * Math.sin(t * (3 + x * 0.9) + x * 1.7));
      const level = 4 - y;
      return level < h - 1 ? 0.7 : level < h ? 1 : 0.08;
    },
  },
  {
    name: "Rain",
    idle: (x, y) => ((x + 2 * y) % 3 === 0 ? 0.4 : 0.08),
    live: (x, y, t) => {
      const speed = 5 + hash(x + 1) * 4;
      const dist = mod(t * speed + hash(x + 7) * 7, 7) - 1 - y;
      if (dist >= 0 && dist < 1) return 1;
      if (dist >= 1 && dist < 3) return 0.5 - (dist - 1) * 0.2;
      return 0.08;
    },
  },
  {
    name: "Wave",
    idle: (x, y) => clamp(1 - Math.abs(y - (2 + 1.8 * Math.sin(x * 1.1))) * 0.9, 0.08) * 0.5,
    live: (x, y, t) => clamp(1 - Math.abs(y - (2 + 1.8 * Math.sin(x * 1.1 - t * 4.5))) * 0.9, 0.08),
  },
  {
    name: "Forward",
    idle: (x, y) => (x - Math.abs(y - 2) === 2 ? 0.55 : 0.08),
    live: (x, y, t) => {
      const s = mod(x - Math.abs(y - 2) - t * 6, 4);
      return s < 1 ? 1 : s < 2 ? 0.3 : 0.07;
    },
  },
  {
    name: "Upload",
    idle: (x, y) => (4 - y - Math.abs(x - 2) === 2 ? 0.55 : 0.08),
    live: (x, y, t) => {
      const s = mod(4 - y - Math.abs(x - 2) - t * 6, 4);
      return s < 1 ? 1 : s < 2 ? 0.3 : 0.07;
    },
  },
  {
    name: "Download",
    idle: (x, y) => (y === 4 ? 0.5 : y - Math.abs(x - 2) === 1 ? 0.55 : 0.08),
    live: (x, y, t) => {
      const phase = t * 5;
      // The tray flashes each time a chevron lands on it.
      if (y === 4) return 0.45 + 0.55 * Math.exp(-mod(phase - 4, 4) * 2.2);
      const s = mod(y - Math.abs(x - 2) - phase, 4);
      return s < 1 ? 1 : s < 2 ? 0.3 : 0.07;
    },
  },
  {
    name: "Check",
    idle: (x, y) => (at(CHECK, x, y) >= 0 ? 0.55 : 0.07),
    live: (x, y, t) => {
      const i = at(CHECK, x, y);
      const c = t % 1.8;
      const fade = c > 1.45 ? clamp(1 - (c - 1.45) / 0.3) : 1;
      if (i < 0) return 0.06 + (c > 0.7 && c < 1.45 ? 0.06 : 0);
      const drawn = (c / 0.7) * CHECK.length;
      return (i < drawn ? 1 : 0.12) * fade + (1 - fade) * 0.12;
    },
  },
  {
    name: "Terminal",
    idle: (x, y) => ((x === 0 && (y === 1 || y === 3)) || (x === 1 && y === 2) ? 0.6 : x === 3 && y === 3 ? 0.45 : 0.07),
    live: (x, y, t) => {
      if ((x === 0 && (y === 1 || y === 3)) || (x === 1 && y === 2)) return 0.9;
      if (y !== 3 || x < 2) return 0.06;
      const c = t % 2.4;
      const typed = Math.min(3, Math.floor(c * 2.2));
      if (x - 2 < typed) return c > 2.1 ? 0.15 : 0.75;
      if (x - 2 === typed) return Math.floor(t * 3) % 2 ? 1 : 0.15; // blinking cursor
      return 0.06;
    },
  },
  {
    name: "Bolt",
    idle: (x, y) => (at(BOLT, x, y) >= 0 ? 0.55 : 0.07),
    live: (x, y, t) => {
      const c = t % 1.6;
      const strike = c < 0.06 || (c > 0.12 && c < 0.2);
      if (at(BOLT, x, y) >= 0) return strike ? 1 : 0.4 + 0.08 * Math.sin(t * 20);
      return strike ? 0.22 : 0.05;
    },
  },
  {
    name: "Orbit",
    idle: (x, y) => {
      const r = Math.hypot(x - 2, y - 2);
      return r === 0 ? 0.6 : r > 1.6 && r < 2.5 ? 0.3 : 0.06;
    },
    live: (x, y, t) => {
      const r = Math.hypot(x - 2, y - 2);
      if (r === 0) return 0.8;
      if (r < 1.6 || r > 2.5) return 0.05;
      return Math.max(0.1, wake(x, y, t * 3.6, 2.4));
    },
  },
  {
    name: "Sparkle",
    idle: (x, y) => {
      if ((x === 2 && y !== 1 && y !== 3) || (y === 2 && x !== 1 && x !== 3)) return 0.5;
      return Math.abs(x - 2) === 1 && Math.abs(y - 2) === 1 ? 0.25 : 0.06;
    },
    live: (x, y, t) => {
      const k = x * 5 + y;
      const v = 0.5 + 0.5 * Math.sin(t * (2.5 + hash(k) * 4) + hash(k + 40) * TAU);
      return Math.max(0.07, v ** 6);
    },
  },
  {
    name: "Snake",
    idle: (x, y) => {
      const i = y * 5 + (y % 2 ? 4 - x : x);
      return i < 6 ? 0.5 - i * 0.05 : 0.07;
    },
    live: (x, y, t) => {
      const i = y * 5 + (y % 2 ? 4 - x : x);
      const behind = mod((t * 10) % 25 - i, 25);
      return behind < 1 ? 1 : behind < 6 ? 0.8 - behind * 0.12 : 0.07;
    },
  },
  {
    name: "Progress",
    idle: (x, y) => (y === 0 || y === 4 ? 0.15 : x < 2 ? 0.5 : 0.1),
    live: (x, y, t) => {
      const c = (t * 0.8) % 1.4;
      const done = c > 1;
      if (y === 0 || y === 4) return done ? 0.3 + 0.3 * Math.cos(t * 18) : 0.15;
      const fill = c * N;
      return x < Math.floor(fill) ? 0.95 : x < fill ? 0.3 + 0.65 * (fill - x) : 0.1;
    },
  },
  {
    name: "Bounce",
    idle: (x, y) => (y === 4 ? 0.25 : x === 2 && y === 0 ? 0.55 : 0.06),
    live: (x, y, t) => {
      if (y === 4) return 0.2;
      const bx = 2 + 2 * Math.sin(t * 2.2);
      const by = 3 - 3 * Math.abs(Math.sin(t * 4.4));
      return clamp(1 - Math.hypot(x - bx, y - by) * 0.85, 0.06);
    },
  },
  {
    name: "Signal",
    idle: (x, y) => (band(x, y) >= 0 ? 0.4 : 0.05),
    live: (x, y, t) => {
      const b = band(x, y);
      const stage = Math.floor(t * 3) % 5;
      if (b < 0) return 0.04;
      return b <= stage ? 1 - b * 0.1 : 0.12;
    },
  },
  {
    name: "Plus",
    idle: (x, y) => (x === 2 || y === 2 ? 0.5 : 0.07),
    live: (x, y, t) => {
      const plus = x === 2 || y === 2 ? 1 : 0;
      const cross = x === y || x + y === 4 ? 1 : 0;
      const m = 0.5 - 0.5 * Math.cos(t * 3);
      return Math.max(0.07, plus * (1 - m) + cross * m);
    },
  },
];

// Broadcast arcs radiating from the bottom-left corner.
function band(x: number, y: number) {
  const r = Math.hypot(x, 4 - y);
  return r < 0.5 ? 0 : r < 2.3 ? 1 : r < 3.7 ? 2 : r < 5 ? 3 : -1;
}

function MatrixIcon({ pattern, active, color, dim }: { pattern: Pattern; active: boolean; color: string; dim: string }) {
  const ref = useRef<SVGGElement>(null);

  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const dots = [...g.children] as SVGRectElement[];
    const paint = (fn: (x: number, y: number) => number, fill: string) => {
      dots.forEach((d, i) => {
        d.setAttribute("fill", fill);
        d.setAttribute("opacity", fn(i % N, Math.floor(i / N)).toFixed(3));
      });
    };
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paint(pattern.idle, active ? color : dim);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      // Pop in along the diagonal over the first ~250ms.
      const intro = (x: number, y: number) => clamp((t - (x + y) * 0.03) / 0.15);
      paint((x, y) => pattern.live(x, y, t) * intro(x, y), color);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active, pattern, color, dim]);

  return (
    <svg viewBox={`0 0 ${N * CELL} ${N * CELL}`} className="size-full" aria-hidden>
      <g ref={ref}>
        {Array.from({ length: N * N }, (_, i) => (
          <rect
            key={i}
            x={(i % N) * CELL + (CELL - DOT) / 2}
            y={Math.floor(i / N) * CELL + (CELL - DOT) / 2}
            width={DOT}
            height={DOT}
            rx={0.45}
          />
        ))}
      </g>
    </svg>
  );
}

export default function DotMatrixIcons({
  accent = "#ff5f1f",
  className,
}: {
  /** Colour of an icon while it animates. */
  accent?: string;
  className?: string;
}) {
  const [active, setActive] = useState<number | null>(null);

  return (
    <div className={cn("grid h-full w-full place-items-center bg-[#0e0e0e] p-6", className)}>
      <div className="grid w-full max-w-[640px] grid-cols-4 gap-2.5 sm:grid-cols-6 sm:gap-3">
        {PATTERNS.map((p, i) => {
          const on = active === i;
          return (
            <button
              key={p.name}
              type="button"
              aria-label={p.name}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive((a) => (a === i ? null : a))}
              onFocus={() => setActive(i)}
              onBlur={() => setActive((a) => (a === i ? null : a))}
              className={cn(
                "grid aspect-square cursor-pointer place-items-center rounded-2xl bg-[#171717] p-[22%] shadow-[inset_0_0_0_1px_rgba(255,255,255,.05)] outline-none transition-[background-color,box-shadow,transform] duration-300 focus-visible:shadow-[inset_0_0_0_1px_rgba(255,255,255,.25)]",
                on && "bg-[#232323] shadow-[inset_0_0_0_1px_rgba(255,255,255,.09),0_1px_2px_rgba(0,0,0,.5)]",
              )}
            >
              <MatrixIcon pattern={p} active={on} color={accent} dim="#8a8a8a" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
