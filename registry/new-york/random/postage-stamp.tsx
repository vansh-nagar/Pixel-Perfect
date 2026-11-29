"use client";

/**
 * A set of postage stamps dealt onto a wheel one by one with an elastic pop, the fan counter-rotating to stay centred.
 */

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useId, useRef } from "react";

gsap.registerPlugin(useGSAP);

// Stamp geometry, in SVG units. The perforation, print and type all scale together.
const SW = 300;
const SH = 400;
const HOLE_R = 4.2;
const PITCH = 11.6;
const ART = { x: 17, y: 17, w: 266, h: 292 };

const PAPER = "#fbfaf6";
const CREAM = "#ebe4d4";
const BLACK = "#141313";

// Holes sit on the edge line, one on every corner, at one shared pitch.
function perforation() {
  const holes: [number, number][] = [];
  const nx = Math.round(SW / PITCH);
  const ny = Math.round(SH / PITCH);
  for (let i = 0; i <= nx; i++) {
    const x = (SW / nx) * i;
    holes.push([x, 0], [x, SH]);
  }
  for (let i = 1; i < ny; i++) {
    const y = (SH / ny) * i;
    holes.push([0, y], [SW, y]);
  }
  return holes;
}
const HOLES = perforation();

// Print: looping ribbons drawn ink-then-paper one strand at a time, so each new
// strand passes over the ones before it, like a printed textile.
type Ribbon = {
  y: number;
  drift: number;
  radius: number;
  wobble: number;
  phase: number;
};
const RIBBONS: Ribbon[] = [
  { y: 30, drift: 15, radius: 30, wobble: 18, phase: 0.3 },
  { y: 95, drift: 13, radius: 36, wobble: 26, phase: 1.9 },
  { y: 160, drift: 16, radius: 32, wobble: 22, phase: 3.4 },
  { y: 225, drift: 12, radius: 38, wobble: 20, phase: 5.1 },
  { y: 285, drift: 14, radius: 30, wobble: 16, phase: 2.6 },
];

function ribbonPath(
  { y, drift, radius, wobble, phase: base }: Ribbon,
  seed: number,
) {
  const phase = base + seed;
  const pts: string[] = [];
  let x0 = ART.x - radius * 2;
  for (let t = 0; x0 < ART.x + ART.w + radius * 2; t += 0.06) {
    const r = radius * (0.7 + 0.35 * Math.sin(t * 0.5 + phase * 1.3));
    x0 += drift * 0.06 * (0.75 + 0.5 * Math.sin(t * 0.31 + phase));
    const x = x0 + r * Math.cos(t + phase);
    const py =
      ART.y +
      y +
      r * 0.9 * Math.sin(t + phase) +
      wobble * Math.sin(t * 0.2 + phase);
    pts.push(`${x.toFixed(1)},${py.toFixed(1)}`);
  }
  return `M${pts.join("L")}`;
}

// One series: same motif and title, a different value and ink per stamp.
type StampData = { value: string; ink: string; seed: number };
const SET: StampData[] = [
  { value: "05", ink: "#1f6b4f", seed: 0.0 },
  { value: "12", ink: "#5a4bb0", seed: 1.3 },
  { value: "26", ink: "#2f77b5", seed: 2.6 },
  { value: "40", ink: "#1d1b1a", seed: 3.9 },
  { value: "75", ink: "#b8323f", seed: 5.2 },
];
const TITLE = "Loop Whirl";
const DATE = "28.–30. NOVEMBER 2026";

// pathLength 1 normalises every loop, so one dash offset tween (1 → 0) draws any of
// them from start to end regardless of real length.
const DRAWABLE = { pathLength: 1, strokeDasharray: 1, "data-draw": "" };

function Stamp({ value, ink, seed }: StampData) {
  const ribbons = RIBBONS.map((r) => ribbonPath(r, seed));
  const id = useId().replace(/:/g, "");

  return (
    <svg
      viewBox={`0 0 ${SW} ${SH}`}
      className="block w-full drop-shadow-[0_10px_18px_rgba(90,25,0,0.3)]"
      role="img"
      aria-label={`${TITLE} ${value} postage stamp`}
    >
      <defs>
        <mask id={`${id}-perf`}>
          <rect width={SW} height={SH} fill="white" />
          {HOLES.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={HOLE_R} fill="black" />
          ))}
        </mask>
        <clipPath id={`${id}-art`}>
          <rect x={ART.x} y={ART.y} width={ART.w} height={ART.h} />
        </clipPath>
        {/* Paper grain multiplied over the print so the flat colour reads as ink. */}
        <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            seed="7"
          />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.05" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>

      <g mask={`url(#${id}-perf)`}>
        <rect width={SW} height={SH} fill={PAPER} />

        <g clipPath={`url(#${id}-art)`}>
          <rect x={ART.x} y={ART.y} width={ART.w} height={ART.h} fill={CREAM} />
          {ribbons.map((d, i) => (
            <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d={d} stroke={ink} strokeWidth={17} {...DRAWABLE} />
              <path d={d} stroke={CREAM} strokeWidth={3.2} {...DRAWABLE} />
            </g>
          ))}
          <rect
            x={ART.x}
            y={ART.y}
            width={ART.w}
            height={ART.h}
            fill="black"
            opacity={0.1}
            filter={`url(#${id}-grain)`}
          />
        </g>

        {/* Caption: heavy mark left; serif title and bold date right. */}
        <g fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif">
          <text
            x={ART.x - 1}
            y={378}
            fontSize={62}
            fontWeight={800}
            letterSpacing={-4}
            fill={BLACK}
          >
            {value}
          </text>
          <text
            x={ART.x + ART.w}
            y={352}
            textAnchor="end"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize={22}
            fill={ink}
          >
            {TITLE}
          </text>
          <text
            x={ART.x + ART.w}
            y={376}
            textAnchor="end"
            fontSize={11.5}
            fontWeight={700}
            fill={BLACK}
          >
            {DATE}
          </text>
        </g>
      </g>
    </svg>
  );
}

// Background: white trochoid ribbons at ~6% on flat orange.
// Each strand drifts forward while circling, which makes the loops.

const W = 1440;
const H = 900;

type Strand = {
  y: number; // baseline
  drift: number; // forward speed per radian; loops appear when drift < radius
  radius: number;
  wobble: number; // slow vertical wave on top of the loops
  phase: number;
};

const STRANDS: Strand[] = [
  { y: 150, drift: 70, radius: 150, wobble: 120, phase: 0.4 },
  { y: 560, drift: 85, radius: 190, wobble: 170, phase: 2.6 },
];

// Loop size and forward speed both breathe along the strand, so no two loops match.
function strandPath({ y, drift, radius, wobble, phase }: Strand) {
  const pts: string[] = [];
  let x0 = -radius * 3;
  for (let t = 0; ; t += 0.05) {
    const r = radius * (0.65 + 0.4 * Math.sin(t * 0.43 + phase * 1.7));
    x0 += drift * 0.05 * (0.7 + 0.6 * Math.sin(t * 0.29 + phase));
    const x = x0 + r * Math.cos(t + phase);
    const py =
      y + r * 0.85 * Math.sin(t + phase) + wobble * Math.sin(t * 0.17 + phase);
    pts.push(`${x.toFixed(1)},${py.toFixed(1)}`);
    if (x0 > W + radius * 3) break;
  }
  return `M${pts.join("L")}`;
}

const PATHS = STRANDS.map(strandPath);

function LoopBackground() {
  return (
    <div
      className="pointer-events-none absolute inset-0 bg-[#ff5400]"
      aria-hidden
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
        fill="none"
      >
        {PATHS.map((d, i) => (
          <path
            key={i}
            d={d}
            data-loop
            {...DRAWABLE}
            stroke="white"
            strokeOpacity={0.06}
            strokeWidth={46}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
    </div>
  );
}

// Fan motion, after madewithgsap.com: every stamp is pinned to the top of a large
// wheel and rotated about its centre, so neighbours spread along an arc. A new stamp
// pops in from a slightly smaller wheel (scale 0.94, elastic), which reads as a dip
// and bounce, and the wheel turns back half a step so the fan stays centred.
const STEP = 6.2; // degrees between stamps
const EASE = "elastic.out(0.6, 0.3)";

export default function PostageStamp() {
  const root = useRef<HTMLDivElement>(null);
  const wheel = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const arms = gsap.utils.toArray<HTMLElement>("[data-arm]");
      const last = arms.length - 1;

      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      if (reduce) {
        arms.forEach((arm, i) => gsap.set(arm, { rotation: i * STEP }));
        gsap.set(wheel.current, { rotation: (-last * STEP) / 2 });
        return;
      }

      // Tween the SVG attribute, not the CSS property: GSAP rounds CSS px values,
      // and on a 0–1 path length that snaps the line from hidden to drawn.
      // Background loops draw in once, one strand after another.
      gsap.fromTo(
        "[data-loop]",
        { attr: { "stroke-dashoffset": 1 } },
        {
          attr: { "stroke-dashoffset": 0 },
          duration: 4,
          ease: "sine.inOut",
          stagger: 0.6,
        },
      );

      gsap.set(arms, { autoAlpha: 0 });
      let shown = -1;
      const showUpTo = (t: number) => {
        if (t > shown) {
          gsap.set(arms[t], { autoAlpha: 1, rotation: t * STEP });
          gsap.from(arms[t], { scale: 0.94, ease: EASE, duration: 0.5 });
          // The stamp's print draws on as it lands.
          gsap.fromTo(
            arms[t].querySelectorAll("[data-draw]"),
            { attr: { "stroke-dashoffset": 1 } },
            {
              attr: { "stroke-dashoffset": 0 },
              duration: 1.4,
              ease: "sine.inOut",
              // Ink and cream paths come in pairs; each strand starts a beat after the last.
              stagger: (i) => Math.floor(i / 2) * 0.18,
            },
          );
        } else if (t < shown) {
          gsap.set(arms[shown], { autoAlpha: 0 });
        }
        gsap.to(wheel.current, {
          rotation: (-Math.max(t, 0) * STEP) / 2,
          ease: EASE,
          duration: 0.5,
        });
        shown = t;
      };

      // Deal the set in, hold, gather it back, repeat.
      const tl = gsap.timeline({ repeat: -1, delay: 0.4 });
      arms.forEach((_, t) => tl.call(showUpTo, [t], t * 0.9));
      for (let t = last - 1; t >= -1; t--) {
        tl.call(showUpTo, [t], `+=${t === last - 1 ? 2.6 : 0.3}`);
      }
      tl.to({}, { duration: 0.8 });

      // Only run while the card is on screen.
      const io = new IntersectionObserver(([entry]) =>
        entry.isIntersecting ? tl.play() : tl.pause(),
      );
      if (root.current) io.observe(root.current);
      return () => io.disconnect();
    },
    { scope: root },
  );

  return (
    <div
      ref={root}
      className="relative size-full min-h-[320px] overflow-hidden"
      style={{ containerType: "size" }}
    >
      <LoopBackground />
      {/* Wheel: radius about 5.4 stamp widths, its top edge at the vertical centre. */}
      <div
        ref={wheel}
        className="absolute left-1/2 top-[50%] aspect-square [--s:min(19cqw,calc(40cqh*0.75))]"
        style={{
          width: "calc(var(--s) * 10.8)",
          marginLeft: "calc(var(--s) * -5.4)",
        }}
      >
        {SET.map((stamp) => (
          <div key={stamp.value} data-arm className="absolute inset-0">
            <div className="absolute left-1/2 top-0 w-(--s) -translate-x-1/2 -translate-y-[54%]">
              <Stamp {...stamp} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
