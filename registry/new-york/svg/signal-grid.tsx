/**
 * A dot grid where signals glide from node to node: each line eases across and the dot it reaches floods with light from the exact point the line touches it. Click any dot to send a new signal from it.
 */
"use client";

import { useEffect, useId, useRef } from "react";

import { cn } from "@/lib/utils";

const COLS = 7;
const ROWS = 4;
const GAP = 100;
/** Dot radius. */
const R = 15;
/** Space between a line's end and the dot's edge. */
const LINE_GAP = 9;
/** How many segments a signal keeps behind it. */
const TRAIL = 5;
const MAX_SIGNALS = 4;

/** ms for a line to travel one hop. */
const HOP = 1150;
/** ms for a dot to flood once the line touches it. */
const FILL = 650;
/** ms a signal rests on a dot before moving on. */
const DWELL = 380;
const RIPPLE = 900;

const SVG_NS = "http://www.w3.org/2000/svg";

const col = (i: number) => i % COLS;
const row = (i: number) => Math.floor(i / COLS);
const px = (i: number) => col(i) * GAP;
const py = (i: number) => row(i) * GAP;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

function neighbours(i: number) {
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const c = col(i) + dc;
      const r = row(i) + dr;
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) out.push(r * COLS + c);
    }
  return out;
}

type Segment = { el: SVGLineElement; a: number; b: number; opacity: number; dead: boolean };
type Signal = {
  /** Nodes it has lit, oldest first; the last one is where it stands. */
  trail: number[];
  segments: Segment[];
  next: number;
  /** Time the current hop started; the hop waits for DWELL after the fill. */
  hopStart: number;
  dying: boolean;
};
type Dot = {
  fill: SVGCircleElement;
  ripple: SVGCircleElement;
  ring: SVGCircleElement;
  lit: boolean;
  fillStart: number;
  cx: number;
  cy: number;
  opacity: number;
};

export default function SignalGrid({
  className,
  background = "#0a0a0a",
  color = "#ff5a1f",
}: {
  className?: string;
  /** Canvas background. */
  background?: string;
  /** Colour of the dots, lines and fills. */
  color?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const linesRef = useRef<SVGGElement>(null);
  const spawnRef = useRef<(node: number) => void>(() => {});

  useEffect(() => {
    const svg = svgRef.current;
    const lines = linesRef.current;
    if (!svg || !lines) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const dots: Dot[] = Array.from({ length: COLS * ROWS }, (_, n) => ({
      fill: svg.querySelector<SVGCircleElement>(`[data-fill="${n}"]`)!,
      ripple: svg.querySelector<SVGCircleElement>(`[data-ripple="${n}"]`)!,
      ring: svg.querySelector<SVGCircleElement>(`[data-ring="${n}"]`)!,
      lit: false,
      fillStart: 0,
      cx: px(n),
      cy: py(n),
      opacity: 0,
    }));

    let time = 0;
    const signals: Signal[] = [];

    const held = () => {
      const s = new Set<number>();
      for (const sig of signals) if (!sig.dying) sig.trail.forEach((n) => s.add(n));
      return s;
    };

    // Light a dot, flooding from (cx, cy): the point where the line touched it.
    const light = (n: number, cx: number, cy: number) => {
      const d = dots[n];
      d.lit = true;
      d.fillStart = time;
      d.cx = cx;
      d.cy = cy;
      d.opacity = 1;
      d.ripple.dataset.start = String(time);
    };

    const pickNext = (sig: Signal) => {
      const head = sig.trail[sig.trail.length - 1];
      const prev = sig.trail[sig.trail.length - 2];
      const taken = held();
      for (const s of signals) if (s !== sig && s.next >= 0) taken.add(s.next);
      let options = neighbours(head).filter((n) => !taken.has(n));
      if (!options.length) options = neighbours(head).filter((n) => !sig.trail.includes(n));
      if (!options.length) return -1;
      // prefer to keep heading the same way, so paths read as journeys
      const weights = options.map((n) => {
        if (prev === undefined) return 1;
        const dot = (col(head) - col(prev)) * (col(n) - col(head)) + (row(head) - row(prev)) * (row(n) - row(head));
        return 1 + Math.max(0, dot) * 1.6;
      });
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      for (let k = 0; k < options.length; k++) {
        r -= weights[k];
        if (r <= 0) return options[k];
      }
      return options[options.length - 1];
    };

    const addSignal = (start: number, delay = 0) => {
      const sig: Signal = { trail: [start], segments: [], next: -1, hopStart: time + delay, dying: false };
      light(start, px(start), py(start));
      signals.push(sig);
      sig.next = pickNext(sig);
      const live = signals.filter((s) => !s.dying);
      if (live.length > MAX_SIGNALS) live[0].dying = true;
    };
    spawnRef.current = (n: number) => {
      if (held().has(n)) return;
      addSignal(n);
    };

    const makeLine = (a: number, b: number): Segment => {
      const el = document.createElementNS(SVG_NS, "line");
      el.style.stroke = "var(--sg-ink)";
      el.setAttribute("stroke-width", "3");
      el.setAttribute("stroke-linecap", "round");
      lines.appendChild(el);
      return { el, a, b, opacity: 1, dead: false };
    };

    const geometry = (a: number, b: number) => {
      const dx = px(b) - px(a);
      const dy = py(b) - py(a);
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      const inset = R + LINE_GAP;
      return {
        x1: px(a) + ux * inset,
        y1: py(a) + uy * inset,
        x2: px(b) - ux * inset,
        y2: py(b) - uy * inset,
        // where the line meets the target dot's edge
        cx: px(b) - ux * R,
        cy: py(b) - uy * R,
      };
    };

    [0, 2 * COLS + 3, COLS - 1].forEach((n, k) => addSignal(n, k * 500));

    let raf = 0;
    let visible = true;
    let last = performance.now();

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      const dt = Math.min(now - last, 50);
      last = now;
      if (!visible || document.hidden) return;
      time += dt;
      const k = 1 - Math.exp(-dt / 220);

      for (const sig of signals) {
        if (sig.dying) continue;
        if (sig.next < 0) {
          sig.next = pickNext(sig);
          if (sig.next < 0) {
            // boxed in: let this trail fade and start fresh somewhere free
            sig.dying = true;
            const taken = held();
            const free = dots.map((_, i) => i).filter((i) => !taken.has(i));
            if (free.length) addSignal(free[Math.floor(Math.random() * free.length)], 400);
            continue;
          }
        }
        const t = (time - sig.hopStart) / HOP;
        if (t <= 0) continue;
        const head = sig.trail[sig.trail.length - 1];
        let seg = sig.segments[sig.segments.length - 1];
        if (!seg || seg.b !== sig.next || seg.a !== head) {
          seg = makeLine(head, sig.next);
          sig.segments.push(seg);
        }
        const g = geometry(head, sig.next);
        const e = easeInOut(clamp01(t));
        seg.el.setAttribute("x1", String(g.x1));
        seg.el.setAttribute("y1", String(g.y1));
        seg.el.setAttribute("x2", String(g.x1 + (g.x2 - g.x1) * e));
        seg.el.setAttribute("y2", String(g.y1 + (g.y2 - g.y1) * e));

        if (t >= 1) {
          // the line has arrived: flood the dot from where it touched
          light(sig.next, g.cx, g.cy);
          sig.trail.push(sig.next);
          if (sig.trail.length > TRAIL + 1) sig.trail.shift();
          if (sig.segments.filter((s) => !s.dead).length > TRAIL) {
            const oldest = sig.segments.find((s) => !s.dead);
            if (oldest) oldest.dead = true;
          }
          sig.hopStart = time + FILL * 0.6 + DWELL;
          sig.next = pickNext(sig);
        }
      }

      // trails: newer segments brighter, retired ones fade then leave the DOM
      const keep = held();
      for (const sig of signals) {
        const live = sig.segments.filter((s) => !s.dead);
        sig.segments.forEach((s) => {
          const idx = live.indexOf(s);
          const target = s.dead || sig.dying ? 0 : 0.35 + 0.65 * ((idx + 1) / Math.max(1, live.length));
          s.opacity += (target - s.opacity) * k;
          s.el.setAttribute("opacity", s.opacity.toFixed(3));
        });
        sig.segments = sig.segments.filter((s) => {
          if ((s.dead || sig.dying) && s.opacity < 0.01) {
            s.el.remove();
            return false;
          }
          return true;
        });
      }
      for (let i = signals.length - 1; i >= 0; i--)
        if (signals[i].dying && !signals[i].segments.length) signals.splice(i, 1);

      // dots: brightness follows trail age; released dots fade back to rings
      const bright = new Map<number, number>();
      for (const sig of signals) {
        if (sig.dying) continue;
        sig.trail.forEach((n, i) => {
          const v = 0.45 + 0.55 * ((i + 1) / sig.trail.length);
          bright.set(n, Math.max(bright.get(n) ?? 0, v));
        });
      }
      dots.forEach((d, n) => {
        const target = d.lit && keep.has(n) ? (bright.get(n) ?? 0) : 0;
        d.opacity += (target - d.opacity) * k;
        if (d.lit && !keep.has(n) && d.opacity < 0.01) d.lit = false;
        const f = easeOut(clamp01((time - d.fillStart) / FILL));
        d.fill.setAttribute("cx", String(d.cx));
        d.fill.setAttribute("cy", String(d.cy));
        d.fill.setAttribute("r", d.lit ? String(f * R * 2.05) : "0");
        d.fill.setAttribute("opacity", d.opacity.toFixed(3));

        const rs = Number(d.ripple.dataset.start ?? -1e9);
        const rt = (time - rs) / RIPPLE;
        if (rt >= 0 && rt <= 1) {
          d.ripple.setAttribute("r", String(R + easeOut(rt) * R * 1.3));
          d.ripple.setAttribute("opacity", String(0.5 * (1 - rt)));
        } else d.ripple.setAttribute("opacity", "0");
      });
    };

    if (reduced) {
      // a still frame: rings only, no wandering
      dots.forEach((d) => d.fill.setAttribute("r", "0"));
    } else {
      raf = requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(svg);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      lines.replaceChildren();
      spawnRef.current = () => {};
    };
  }, []);

  return (
    <div className={cn("relative grid h-full w-full place-items-center overflow-hidden select-none", className)}
      style={{ background, ["--sg-ink" as string]: color }}
    >
      {/* faint dot texture */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{ backgroundImage: "radial-gradient(white 1px, transparent 1.2px)", backgroundSize: "6px 6px" }}
      />
      <style>{`
        .sg-node .sg-ring { transition: opacity 300ms ease, transform 400ms cubic-bezier(.3,.7,.2,1); transform-box: fill-box; transform-origin: center; }
        .sg-node:hover .sg-ring { opacity: .8; transform: scale(1.18); }
      `}</style>
      <svg
        ref={svgRef}
        viewBox={`-60 -60 ${(COLS - 1) * GAP + 120} ${(ROWS - 1) * GAP + 120}`}
        className="relative h-[78%] w-[86%]"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          {Array.from({ length: COLS * ROWS }, (_, n) => (
            <clipPath key={n} id={`${uid}-c${n}`}>
              <circle cx={px(n)} cy={py(n)} r={R} />
            </clipPath>
          ))}
        </defs>
        <g ref={linesRef} />
        {Array.from({ length: COLS * ROWS }, (_, n) => (
          <g key={n} className="sg-node cursor-pointer" onClick={() => spawnRef.current(n)}>
            <circle cx={px(n)} cy={py(n)} r={GAP / 2} fill="transparent" />
            <circle data-ring={n} className="sg-ring" cx={px(n)} cy={py(n)} r={R - 0.75} fill="none" style={{ stroke: "var(--sg-ink)" }} strokeWidth={1.5} opacity={0.3} />
            <circle data-fill={n} clipPath={`url(#${uid}-c${n})`} cx={px(n)} cy={py(n)} r={0} style={{ fill: "var(--sg-ink)" }} />
            <circle data-ripple={n} cx={px(n)} cy={py(n)} r={R} fill="none" style={{ stroke: "var(--sg-ink)" }} strokeWidth={1.5} opacity={0} className="pointer-events-none" />
          </g>
        ))}
      </svg>
    </div>
  );
}
