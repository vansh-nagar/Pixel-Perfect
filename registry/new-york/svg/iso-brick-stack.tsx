/**
 * An isometric brick logo: baseplate studs pop up in a scatter, then bricks drop in and snap down with a squash, hold, and lift away to loop.
 */
"use client";

import { useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";

/* ---------- isometric projection ---------- */
const U = 26; // one stud pitch in px
const H = 22; // brick height in px
const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);
const iso = (x: number, y: number, z = 0) => [(x - y) * COS * U, (x + y) * SIN * U - z] as const;
const pts = (list: (readonly [number, number])[]) => list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

type Tone = { top: string; left: string; right: string; line: string; stud: string };
const TONES: Record<string, Tone> = {
  plate: { top: "#6a6a6a", left: "#4c4c4c", right: "#575757", line: "#1d1d1d", stud: "#777" },
  black: { top: "#111", left: "#050505", right: "#0a0a0a", line: "#4a4a4a", stud: "#161616" },
  blue: { top: "#3d72ee", left: "#2a55c2", right: "#3262d6", line: "#13265c", stud: "#4a7ff5" },
  white: { top: "#f1f0ea", left: "#c9c7bf", right: "#dcdad2", line: "#5a5a5a", stud: "#fafaf6" },
};

type Brick = { id: string; x: number; y: number; w: number; d: number; z: number; tone: string; drop: number };

// The plate, then bricks in landing order. z is the resting height (in brick layers).
const PLATE = { x: 0, y: 0, w: 7, d: 6, h: 7 };
const BRICKS: Brick[] = [
  { id: "black", x: 1, y: 3, w: 3, d: 3, z: 0, tone: "black", drop: 700 },
  { id: "blue", x: 4, y: 0, w: 3, d: 3, z: 0, tone: "blue", drop: 1250 },
  { id: "white", x: 4, y: 0, w: 2, d: 2, z: 1, tone: "white", drop: 1850 },
];

const FALL = 620; // ms from release to contact
const SETTLE = 380; // squash + rebound after contact
const HOLD_UNTIL = 4300;
const LIFT = 700;
const LOOP = 5400;
const DROP_HEIGHT = 230;

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const easeInQuad = (t: number) => t * t;
const easeInBack = (t: number) => 2.2 * t * t * t - 1.2 * t * t;

/** One stud: a short cylinder on the top face, drawn so its height can animate. */
function Stud({ cx, cy, tone, sref }: { cx: number; cy: number; tone: Tone; sref?: (el: SVGGElement | null) => void }) {
  const rx = U * 0.3 * 1.2247;
  const ry = U * 0.3 * 0.7071;
  return (
    <g ref={sref} transform={`translate(${cx.toFixed(2)},${cy.toFixed(2)})`}>
      <ellipse cx={0} cy={0} rx={rx} ry={ry} fill={tone.left} stroke={tone.line} strokeWidth={0.7} />
      <rect data-side x={-rx} y={-6} width={rx * 2} height={6} fill={tone.right} />
      <line data-l x1={-rx} y1={0} x2={-rx} y2={-6} stroke={tone.line} strokeWidth={0.7} />
      <line data-r x1={rx} y1={0} x2={rx} y2={-6} stroke={tone.line} strokeWidth={0.7} />
      <ellipse data-top cx={0} cy={-6} rx={rx} ry={ry} fill={tone.stud} stroke={tone.line} strokeWidth={0.7} />
    </g>
  );
}

/** A box with studs, built at z = 0; animation moves the whole group. */
function Box({ x, y, w, d, h, tone, studs = true, studRefs }: {
  x: number; y: number; w: number; d: number; h: number; tone: Tone; studs?: boolean;
  studRefs?: (i: number) => (el: SVGGElement | null) => void;
}) {
  const a = iso(x, y, h), b = iso(x + w, y, h), c = iso(x + w, y + d, h), e = iso(x, y + d, h);
  const c0 = iso(x + w, y + d, 0), e0 = iso(x, y + d, 0), b0 = iso(x + w, y, 0);
  const studList: [number, number][] = [];
  if (studs) for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) studList.push([x + i + 0.5, y + j + 0.5]);
  // Back-to-front so nearer studs overlap farther ones.
  studList.sort((p, q) => p[0] + p[1] - (q[0] + q[1]));
  return (
    <g>
      <polygon points={pts([e, c, c0, e0])} fill={tone.left} stroke={tone.line} strokeWidth={0.8} strokeLinejoin="round" />
      <polygon points={pts([c, b, b0, c0])} fill={tone.right} stroke={tone.line} strokeWidth={0.8} strokeLinejoin="round" />
      <polygon points={pts([a, b, c, e])} fill={tone.top} stroke={tone.line} strokeWidth={0.8} strokeLinejoin="round" />
      {studList.map(([sx, sy], i) => {
        const [px, py] = iso(sx, sy, h);
        return <Stud key={i} cx={px} cy={py} tone={tone} sref={studRefs?.(i)} />;
      })}
    </g>
  );
}

export default function IsoBrickStack({ background = "#1a1a1a", className }: { background?: string; className?: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const plateStuds = useRef<(SVGGElement | null)[]>([]);
  const brickRefs = useRef<(SVGGElement | null)[]>([]);
  const guideRefs = useRef<(SVGLineElement | null)[]>([]);
  const shadowRefs = useRef<(SVGPolygonElement | null)[]>([]);

  // Scattered pop-in order for the plate studs (deterministic hash, so render stays pure).
  const studDelays = useMemo(
    () =>
      Array.from({ length: PLATE.w * PLATE.d }, (_, i) => {
        const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
        return (x - Math.floor(x)) * 520;
      }),
    [],
  );

  // Fit the scene: corners of the plate plus headroom for the drop.
  const view = useMemo(() => {
    const left = iso(0, PLATE.d)[0] - 20;
    const right = iso(PLATE.w, 0)[0] + 20;
    const top = iso(0, 0, H * 3)[1] - 60;
    const bottom = iso(PLATE.w, PLATE.d)[1] + 30;
    return `${left} ${top} ${right - left} ${bottom - top}`;
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const studs = plateStuds.current;

    const setStud = (g: SVGGElement | null, p: number) => {
      if (!g) return;
      const h = 6 * p;
      g.style.opacity = String(clamp(p * 3));
      (g.querySelector("[data-top]") as SVGEllipseElement).setAttribute("cy", (-h).toFixed(2));
      const side = g.querySelector("[data-side]") as SVGRectElement;
      side.setAttribute("y", (-h).toFixed(2));
      side.setAttribute("height", h.toFixed(2));
      g.querySelectorAll("line").forEach((l) => l.setAttribute("y2", (-h).toFixed(2)));
    };

    const frame = (t: number) => {
      // Plate studs: pop up with an overshoot, then sink back during the lift-off.
      studs.forEach((g, i) => {
        const pin = clamp((t - 120 - studDelays[i]) / 260);
        const pout = clamp((t - HOLD_UNTIL - LIFT * 0.6 - studDelays[i] * 0.5) / 220);
        const up = pin === 0 ? 0 : pin < 1 ? 1 + Math.sin(pin * Math.PI) * 0.45 : 1;
        setStud(g, up * (1 - pout));
      });

      BRICKS.forEach((b, i) => {
        const g = brickRefs.current[i];
        const guide = guideRefs.current[i];
        const shadow = shadowRefs.current[i];
        if (!g) return;
        const rest = b.z * H;
        let lift = DROP_HEIGHT;
        let sy = 1;
        let alpha = 0;
        const tf = t - b.drop;
        if (t < HOLD_UNTIL) {
          if (tf < 0) {
            lift = DROP_HEIGHT;
            alpha = 0;
          } else if (tf < FALL) {
            const p = tf / FALL;
            lift = DROP_HEIGHT * (1 - easeInQuad(p));
            alpha = clamp(p * 4);
          } else {
            const s = clamp((tf - FALL) / SETTLE);
            lift = 0;
            alpha = 1;
            // Squash on contact, then a small damped rebound.
            sy = 1 - Math.sin(s * Math.PI) * 0.12 * (1 - s);
          }
        } else {
          // Lift away in reverse order of landing.
          const order = BRICKS.length - 1 - i;
          const p = clamp((t - HOLD_UNTIL - order * 120) / LIFT);
          lift = DROP_HEIGHT * 1.2 * easeInBack(p);
          alpha = 1 - clamp((p - 0.4) / 0.6);
        }
        // Squash around the brick's bottom edge so it compresses onto the surface.
        const [, baseY] = iso(b.x + b.w, b.y + b.d, PLATE.h + rest);
        g.setAttribute(
          "transform",
          `translate(0 ${(-lift).toFixed(2)}) translate(0 ${baseY.toFixed(2)}) scale(1 ${sy.toFixed(3)}) translate(0 ${(-baseY).toFixed(2)})`,
        );
        g.style.opacity = alpha.toFixed(3);

        // Shadow on the landing spot grows as the brick nears it.
        const near = lift > 0 ? 1 - clamp(lift / DROP_HEIGHT) : alpha;
        if (shadow) shadow.style.opacity = (near * 0.35 * (t < HOLD_UNTIL ? 1 : alpha)).toFixed(3);
        // Dashed drop guide while falling.
        if (guide) guide.style.opacity = (lift > 4 && alpha > 0 ? Math.min(1, lift / 60) * 0.55 * alpha : 0).toFixed(3);
      });
    };

    if (reduced) {
      frame(HOLD_UNTIL - 1);
      return;
    }

    let raf = 0;
    let start = performance.now();
    let visible = true;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) {
        start = now - ((now - start) % LOOP);
        return;
      }
      frame((now - start) % LOOP);
    };
    raf = requestAnimationFrame(loop);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(svg);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [studDelays]);

  const plateTone = TONES.plate;

  return (
    <div className={cn("grid h-full w-full place-items-center overflow-hidden", className)} style={{ background }}>
      <svg ref={svgRef} viewBox={view} className="h-[82%] w-[82%]" role="img" aria-label="Isometric bricks snapping onto a baseplate">
        {/* Baseplate */}
        <Box
          {...PLATE}
          tone={plateTone}
          studRefs={(i) => (el) => {
            plateStuds.current[i] = el;
          }}
        />

        {/* Bricks, back to front; each group is built at its resting height. */}
        {BRICKS.map((b, i) => {
          const [gx, gy] = iso(b.x + b.w / 2, b.y + b.d / 2, PLATE.h + b.z * H + H);
          return (
            <g key={b.id}>
              {/* Landing shadow, drawn just before its brick so it sits on whatever is below. */}
              <polygon
                ref={(el) => {
                  shadowRefs.current[i] = el;
                }}
                points={pts([
                  iso(b.x, b.y, PLATE.h + b.z * H),
                  iso(b.x + b.w, b.y, PLATE.h + b.z * H),
                  iso(b.x + b.w, b.y + b.d, PLATE.h + b.z * H),
                  iso(b.x, b.y + b.d, PLATE.h + b.z * H),
                ])}
                fill="#000"
                opacity={0}
              />
              <line
                ref={(el) => {
                  guideRefs.current[i] = el;
                }}
                x1={gx}
                y1={gy - DROP_HEIGHT}
                x2={gx}
                y2={gy}
                stroke="#9a9a9a"
                strokeWidth={1}
                strokeDasharray="2 4"
                opacity={0}
              />
              <g
                ref={(el) => {
                  brickRefs.current[i] = el;
                }}
                opacity={0}
              >
                <g transform={`translate(0 ${-(PLATE.h + b.z * H)})`}>
                  <Box x={b.x} y={b.y} w={b.w} d={b.d} h={H} tone={TONES[b.tone]} />
                </g>
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
