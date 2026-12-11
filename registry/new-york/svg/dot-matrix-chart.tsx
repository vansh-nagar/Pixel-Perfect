/**
 * A dot-matrix growth chart: a rising trend lights up column by column across a faint dot grid, twinkles, then clears and redraws.
 */
"use client";

import { useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";

const COLS = 26;
const ROWS = 21;
const GAP = 20;
const R = 6.6; // lit dot radius
const BASE_R = 2; // faint grid dot radius

const BUILD = 2600; // left-to-right sweep
const HOLD = 2600;
const CLEAR = 1100;

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const easeOutBack = (t: number) => {
  const c = 1.9;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};

type Cell = { on: boolean; ring: boolean; delay: number };
type Chart = { cells: Cell[] };


/** A noisy upward walk; each column lights a band of cells around it. */
function makeChart(): Chart {
  const cells: Cell[] = Array.from({ length: COLS * ROWS }, () => ({ on: false, ring: false, delay: 0 }));
  let y = ROWS - 2 - Math.random();
  // Average rise per column, tuned so the walk ends near the top.
  const climb = ((ROWS - 4) / COLS) * 1.25;
  for (let c = 0; c < COLS; c++) {
    // Mostly climbs, with dips and plateaus so it reads like real data.
    y -= climb * (0.3 + Math.random() * 1.4) - (Math.random() < 0.12 ? 1.2 : 0);
    y = clamp(y, 1, ROWS - 2);
    const spread = 1 + Math.floor(Math.random() * (1 + c / 7));
    const top = Math.round(y - Math.random() * spread);
    const bottom = Math.round(y + Math.random() * spread);
    for (let r = Math.max(0, top); r <= Math.min(ROWS - 1, bottom); r++) {
      if (Math.random() < 0.12) continue; // a few holes keep it from looking solid
      const cell = cells[r * COLS + c];
      cell.on = true;
      cell.ring = Math.random() < 0.26;
      cell.delay = (c / COLS) * BUILD + Math.random() * 160;
    }
    // Stray outliers near the trend.
    if (Math.random() < 0.35) {
      const r = Math.round(y + (Math.random() < 0.5 ? -1 : 1) * (spread + 2));
      if (r >= 0 && r < ROWS) {
        const cell = cells[r * COLS + c];
        cell.on = true;
        cell.ring = Math.random() < 0.6;
        cell.delay = (c / COLS) * BUILD + 120 + Math.random() * 200;
      }
    }
  }
  return { cells };
}

export default function DotMatrixChart({
  background = "#2b3df0",
  color = "#ffffff",
  className,
}: {
  background?: string;
  color?: string;
  className?: string;
}) {
  const litRef = useRef<SVGGElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const width = COLS * GAP;
  const height = ROWS * GAP;
  const cx = (i: number) => (i % COLS) * GAP + GAP / 2;
  const cy = (i: number) => Math.floor(i / COLS) * GAP + GAP / 2;
  const indices = useMemo(() => Array.from({ length: COLS * ROWS }, (_, i) => i), []);

  useEffect(() => {
    const g = litRef.current;
    const svg = svgRef.current;
    if (!g || !svg) return;
    const dots = [...g.children] as SVGCircleElement[];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let chart = makeChart();
    let start = performance.now();
    let raf = 0;
    let visible = true;
    let lastTwinkle = 0;
    // Current drawn state per dot, so writes only happen on change.
    const drawn = dots.map(() => ({ s: -1, ring: false }));

    const paint = (i: number, s: number, ring: boolean) => {
      const d = drawn[i];
      const q = Math.round(s * 100) / 100;
      const first = d.s === -1;
      if (q === d.s && ring === d.ring) return;
      const el = dots[i];
      if (first || ring !== d.ring) {
        el.setAttribute("fill", ring ? "none" : color);
        el.setAttribute("stroke", ring ? color : "none");
      }
      d.s = q;
      d.ring = ring;
      el.setAttribute("r", (Math.max(0, q) * (ring ? R - 0.8 : R)).toFixed(2));
    };

    if (reduced) {
      chart.cells.forEach((c, i) => paint(i, c.on ? 1 : 0, c.ring));
      return;
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const t = now - start;

      if (t > BUILD + HOLD + CLEAR + 300) {
        chart = makeChart();
        start = now;
        return;
      }

      // Twinkle while holding: a few dots swap between ring and filled.
      if (t > BUILD && t < BUILD + HOLD && now - lastTwinkle > 140) {
        lastTwinkle = now;
        for (let k = 0; k < 3; k++) {
          const i = (Math.random() * chart.cells.length) | 0;
          if (chart.cells[i].on) chart.cells[i].ring = !chart.cells[i].ring;
        }
      }

      const clearing = t > BUILD + HOLD;
      for (let i = 0; i < chart.cells.length; i++) {
        const c = chart.cells[i];
        if (!c.on) {
          if (drawn[i].s !== 0) paint(i, 0, false);
          continue;
        }
        let s: number;
        if (!clearing) {
          const p = clamp((t - c.delay) / 380);
          s = p === 0 ? 0 : easeOutBack(p);
        } else {
          // Clear right-to-left, a touch faster than the build.
          const col = i % COLS;
          const outDelay = ((COLS - 1 - col) / COLS) * (CLEAR * 0.6);
          s = 1 - clamp((t - BUILD - HOLD - outDelay) / 260);
        }
        paint(i, s, c.ring);
      }
    };
    raf = requestAnimationFrame(frame);

    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting;
      if (visible && !was) start = performance.now() - Math.min(performance.now() - start, BUILD);
    });
    io.observe(svg);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [color]);

  return (
    <div className={cn("grid h-full w-full place-items-center overflow-hidden", className)} style={{ background }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="h-[84%] w-[84%]"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Dot matrix chart of a rising trend"
      >
        <g fill={color} opacity={0.32}>
          {indices.map((i) => (
            <circle key={i} cx={cx(i)} cy={cy(i)} r={BASE_R} />
          ))}
        </g>
        <g ref={litRef} strokeWidth={1.6}>
          {indices.map((i) => (
            <circle key={i} cx={cx(i)} cy={cy(i)} r={0} />
          ))}
        </g>
      </svg>


    </div>
  );
}
