"use client";

/**
 * A drafting-table loader: an observatory elevation plots itself line by line while a red progress line fills to 100%, then splits open onto the inked, dimensioned drawing, with a crosshair that reads out pointer coordinates.
 */

import { useEffect, useRef } from "react";
import gsap from "gsap";

// ---------------------------------------------------------------------------
// Timing (seconds) and easing. These follow the reference loader:
// progress 0 -> 60 in 3s (power2.out), 60 -> 100 in 2.5s (power3.out); every
// line draws in 1.3s (power1.out) with starts spread over 3s; at 100% the
// line splits in 0.8s on cubic-bezier(1, 0, 0.44, 1).
// ---------------------------------------------------------------------------

const FADE_IN = 0.5;
const START = FADE_IN;
const PROGRESS_A = { value: 60, duration: 3, ease: "power2.out" };
const PROGRESS_B = { value: 100, duration: 2.5, ease: "power3.out" };
const DONE = START + PROGRESS_A.duration + PROGRESS_B.duration;
const DRAW = { duration: 1.3, ease: "power1.out", spread: 3 };
const SPLIT = 0.8;
const HOLD = 3.2;

// Crosshair: position eases 30% of the way to the pointer each frame; guide
// opacity eases 10%, the plus's scale and fade 8%.
const LERP_POS = 0.3;
const LERP_GUIDE = 0.1;
const LERP_PLUS = 0.08;
const GUIDE_OPACITY = 0.16;
const EDGE = 13; // px the crosshair is kept away from the card edge
const READ_GAP = 10; // px between the plus and the readout

const PAPER = "#f3f2ed";
const BORDER = "#b3b3af";
const MONO =
  'var(--font-geist-mono, "Geist Mono"), ui-monospace, SFMono-Regular, Menlo, monospace';

// One stroke width, four tones: silhouettes dark, secondary detail mid,
// frames dim, glazing bars and louvres faint.
type Ink = "edge" | "mid" | "dim" | "faint";
const INK: Record<Ink, string> = {
  edge: "#282828",
  mid: "#6a6964",
  dim: "#9c9a94",
  faint: "#c0beb7",
};

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .12 0 0 0 0 .12 0 0 0 0 .1 .45 0 0 0 -.2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

/** Solves CSS cubic-bezier(x1, y1, x2, y2) for a GSAP ease. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 24; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-5) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}

const SPLIT_EASE = cubicBezier(1, 0, 0.44, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------------------------------------------------------------------
// The drawing: an observatory front elevation in a 1344 x 752 unit space,
// ground line at y 730. Composition after a Higgsfield-generated reference;
// every coordinate here is computed so parallels, spacings and junctions are
// exact. Parts are drawn back to front: a "solid" part gets a paper fill so
// it hides whatever is behind it (hidden-line removal), and each stroke is
// its own path so the loader can plot them one after another.
// ---------------------------------------------------------------------------

type Part = { d: string; ink: Ink; solid?: boolean };
type Group = { name: string; parts: Part[] };

const CX = 686; // rotunda axis
const GROUND = 730;

const GROUPS: Group[] = (() => {
  const groups: Group[] = [];
  let g: Group = { name: "", parts: [] };
  const group = (name: string) => {
    g = { name, parts: [] };
    groups.push(g);
  };
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const add = (d: string, ink: Ink, solid = false) => g.parts.push({ d, ink, solid });
  const rect = (x: number, y: number, w: number, h: number) =>
    `M${r1(x)} ${r1(y)}H${r1(x + w)}V${r1(y + h)}H${r1(x)}Z`;
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    `M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}`;
  const poly = (pts: [number, number][]) =>
    `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L")}Z`;
  const rad = (deg: number) => (deg * Math.PI) / 180;

  /** A sash window: frame, reveal 5 in, two leaves with a transom, a sill. */
  const sashWindow = (x: number, y: number, w: number, h: number, lintel = false) => {
    if (lintel) add(rect(x - 4, y - 6, w + 8, 6), "mid", true);
    add(rect(x, y, w, h), "mid", true);
    add(rect(x + 5, y + 5, w - 10, h - 10), "dim");
    const leafW = (w - 10 - 4) / 2 - 4;
    const top = y + 9;
    const bot = y + h - 9;
    const transom = y + Math.round((h - 10) * 0.36);
    for (const lx of [x + 9, x + w / 2 + 2]) {
      add(rect(lx, top, leafW, bot - top), "dim");
      add(line(lx, transom, lx + leafW, transom), "faint");
    }
    add(rect(x - 5, y + h, w + 10, 6), "mid", true);
  };

  // --- Ground --------------------------------------------------------------
  group("ground");
  add(line(10, GROUND, 1335, GROUND), "edge");

  // --- Left wing: a low block and a taller block behind the stair -----------
  group("wing-low");
  add(rect(52, 501, 100, 202), "edge", true);
  add(rect(43, 489, 112, 12), "edge", true);
  add(line(48, 497, 150, 497), "dim");
  add(rect(46, 703, 110, 27), "edge", true);
  sashWindow(67, 520, 70, 104);

  group("wing-tall");
  add(rect(145, 485, 201, 218), "edge", true);
  add(rect(136, 467, 210, 10), "edge", true);
  add(rect(141, 477, 205, 8), "mid", true);
  add(rect(141, 703, 205, 27), "edge", true);
  sashWindow(163, 512, 66, 68, true);
  sashWindow(253, 512, 66, 68, true);

  // --- Right annex: louvred plant room and a framed door --------------------
  group("annex");
  add(rect(1056, 521, 248, 182), "edge", true);
  add(rect(1052, 504, 258, 10), "edge", true);
  add(rect(1058, 514, 246, 7), "mid", true);
  add(rect(1050, 703, 258, 27), "edge", true);
  for (const lx of [1068, 1128]) {
    add(rect(lx, 544, 50, 62), "mid", true);
    add(rect(lx + 4, 548, 42, 54), "dim");
    for (let y = 554; y <= 596; y += 6) add(line(lx + 4, y, lx + 46, y), "faint");
  }
  add(rect(1186, 536, 94, 6), "mid", true);
  add(rect(1192, 544, 82, 162), "mid", true);
  add(rect(1197, 549, 72, 157), "dim");
  add(rect(1207, 560, 52, 70), "dim");
  add(line(1233, 560, 1233, 630), "faint");
  add(line(1207, 595, 1259, 595), "faint");
  add(rect(1207, 642, 52, 52), "dim");
  add(line(1262, 610, 1262, 626), "mid");
  add(line(1262, 618, 1268, 618), "mid");
  add(rect(1185, 706, 96, 11), "mid", true);
  add(rect(1177, 717, 112, 13), "mid", true);

  // --- Lattice mast on the annex roof, dish on a bracket --------------------
  group("mast");
  add(rect(1084, 494, 74, 10), "mid", true);
  add(rect(1092, 484, 58, 10), "mid", true);
  for (const bx of [1090, 1152]) add(`M${bx - 1.5} 499A1.5 1.5 0 1 0 ${bx + 1.5} 499A1.5 1.5 0 1 0 ${bx - 1.5} 499Z`, "faint");
  const legL = (y: number) => 1100 + (12 * (484 - y)) / 334;
  const legR = (y: number) => 1142 - (12 * (484 - y)) / 334;
  add(line(1100, 484, 1112, 150), "mid");
  add(line(1142, 484, 1130, 150), "mid");
  const levels = 8;
  for (let i = 0; i <= levels; i++) {
    const y = 484 - (i * 334) / levels;
    if (i > 0 && i < levels) add(line(legL(y), y, legR(y), y), "dim");
    if (i < levels) {
      const y2 = 484 - ((i + 1) * 334) / levels;
      add(line(legL(y), y, legR(y2), y2), "faint");
      add(line(legR(y), y, legL(y2), y2), "faint");
    }
  }
  add(rect(1104, 142, 34, 8), "mid", true);
  add(rect(1117, 92, 8, 50), "mid", true);
  add(line(1121, 92, 1121, 46), "mid");
  add(line(1113, 64, 1129, 64), "dim");
  // Bracket from the right leg to the dish.
  add(rect(legR(204), 198, 1148 - legR(204), 6), "mid", true);
  add("M1162 169A14 32 0 1 0 1162 233A14 32 0 1 0 1162 169Z", "mid", true);
  add("M1162 187A6 14 0 1 0 1162 215A6 14 0 1 0 1162 187Z", "dim");
  add(line(1168, 201, 1186, 201), "mid");
  add(rect(1186, 197, 6, 8), "mid", true);

  // --- Podium: cornice, wall, plinth, six sash windows ----------------------
  group("podium");
  add(rect(328, 535, 722, 168), "edge", true);
  add(rect(320, 703, 738, 27), "edge", true);
  add(rect(313, 498, 750, 26), "edge", true);
  add(rect(319, 524, 738, 7), "mid", true);
  add(rect(325, 531, 726, 4), "dim", true);
  for (let i = 0; i < 6; i++) sashWindow(379 + i * 110, 553, 72, 92);

  // --- Entrance stair and landing balustrade --------------------------------
  group("stair");
  const steps = 7;
  const x0 = 98;
  const x1 = 234;
  const top = 645;
  const run = (x1 - x0) / steps;
  const rise = (GROUND - top) / steps;
  const profile: [number, number][] = [[x0, GROUND]];
  for (let i = 0; i < steps; i++) {
    const x = x0 + i * run;
    profile.push([x, GROUND - (i + 1) * rise], [x + run, GROUND - (i + 1) * rise]);
  }
  profile.push([330, top], [330, GROUND]);
  add(poly(profile), "edge", true);
  add(line(x1, top, x1, GROUND), "dim");
  // Nosing line through the tread fronts; rail and string run parallel to it.
  const nose = (x: number) => GROUND - rise - ((x - x0) * rise) / run;
  const railTop = (x: number) => nose(x) - 42;
  const railBot = (x: number) => nose(x) - 36;
  const string = (x: number) => nose(x) - 6;
  const nL = 106;
  const nR = 230;
  add(poly([[nL, railTop(nL)], [nR, railTop(nR)], [nR, railBot(nR)], [nL, railBot(nL)]]), "mid", true);
  add(line(nL, string(nL), nR, string(nR)), "dim");
  for (let x = nL + 10; x <= nR - 8; x += 12) add(line(x, railBot(x), x, string(x)), "dim");
  // Newel posts with caps, bottom and top.
  for (const [px, py, ph] of [
    [90, railTop(nL) - 8, GROUND - (railTop(nL) - 8)],
    [nR, railTop(nR) - 8, top - (railTop(nR) - 8)],
  ] as [number, number, number][]) {
    add(rect(px, py, 16, ph), "mid", true);
    add(rect(px - 3, py - 6, 22, 6), "mid", true);
    add(poly([[px - 3, py - 6], [px + 8, py - 14], [px + 19, py - 6]]), "mid", true);
  }
  // Landing balustrade, ending on the podium wall.
  add(rect(246, 594, 82, 6), "mid", true);
  add(rect(246, 637, 82, 4), "dim", true);
  for (let x = 256; x <= 320; x += 12) add(line(x, 600, x, 637), "dim");

  // --- Rotunda drum: wall, five pilasters, ribbon glazing --------------------
  group("drum");
  const R = 344;
  const X = (deg: number) => CX + R * Math.sin(rad(deg));
  add(rect(CX - R, 372, 2 * R, 126), "edge", true);
  const fins = [-54, -26, 0, 26, 54];
  const half = (deg: number) => 9 * Math.cos(rad(deg));
  const bays = [-80, -54, -26, 0, 26, 54, 80];
  for (let b = 0; b < bays.length - 1; b++) {
    const ta = bays[b];
    const tb = bays[b + 1];
    const xa = (fins.includes(ta) ? X(ta) + half(ta) : X(ta)) + 5;
    const xb = (fins.includes(tb) ? X(tb) - half(tb) : X(tb)) - 5;
    add(rect(xa, 386, xb - xa, 80), "mid", true);
    add(rect(xa + 4, 390, xb - xa - 8, 72), "dim");
    for (const k of [1, 2]) {
      const x = X(ta + ((tb - ta) * k) / 3);
      add(line(x, 390, x, 462), "dim");
    }
    add(line(xa + 4, 414, xb - 4, 414), "faint");
    add(rect(xa - 3, 466, xb - xa + 6, 5), "mid", true);
  }
  for (const t of fins) add(rect(X(t) - half(t), 372, 2 * half(t), 126), "mid", true);

  // --- Telescope: pier, equatorial mount, counterweight, tube ----------------
  group("telescope");
  const tc = (c: [number, number], u: [number, number], s0: number, s1: number, hw: number) => {
    const n: [number, number] = [-u[1], u[0]];
    return poly([
      [c[0] + u[0] * s0 + n[0] * hw, c[1] + u[1] * s0 + n[1] * hw],
      [c[0] + u[0] * s1 + n[0] * hw, c[1] + u[1] * s1 + n[1] * hw],
      [c[0] + u[0] * s1 - n[0] * hw, c[1] + u[1] * s1 - n[1] * hw],
      [c[0] + u[0] * s0 - n[0] * hw, c[1] + u[1] * s0 - n[1] * hw],
    ]);
  };
  add(rect(CX - 50, 306, 40, 52), "mid", true);
  add(rect(CX - 44, 314, 28, 30), "faint");
  add(rect(CX - 56, 300, 52, 6), "mid", true);
  add(rect(CX - 46, 292, 32, 8), "mid", true);
  const polar: [number, number] = [Math.cos(rad(40)), -Math.sin(rad(40))];
  const dec: [number, number] = [Math.sin(rad(40)), Math.cos(rad(40))];
  const base: [number, number] = [CX - 30, 292];
  const E: [number, number] = [base[0] + polar[0] * 46, base[1] + polar[1] * 46];
  add(tc(base, polar, 0, 46, 12), "mid", true);
  add(tc(E, dec, 8, 64, 2.5), "mid", true);
  add(tc(E, dec, 44, 62, 12), "mid", true);
  add(tc(E, dec, 62, 66, 5), "mid", true);
  const tube: [number, number] = [Math.cos(rad(66)), -Math.sin(rad(66))];
  const C: [number, number] = [E[0] - dec[0] * 16, E[1] - dec[1] * 16];
  add(tc(C, tube, -42, -30, 6), "mid", true);
  add(tc(C, tube, -30, 120, 13), "mid", true);
  for (const s of [6, 60]) add(tc(C, tube, s, s + 6, 15), "dim", true);
  add(tc(C, tube, 120, 150, 15), "mid", true);
  const nrm: [number, number] = [-tube[1], tube[0]];
  const F: [number, number] = [C[0] + nrm[0] * 22, C[1] + nrm[1] * 22];
  for (const s of [52, 84]) {
    const a: [number, number] = [C[0] + tube[0] * s + nrm[0] * 13, C[1] + tube[1] * s + nrm[1] * 13];
    add(line(a[0], a[1], a[0] + nrm[0] * 4, a[1] + nrm[1] * 4), "dim");
  }
  add(tc(F, tube, 40, 96, 5), "dim", true);
  add(`M${r1(E[0] - 9)} ${r1(E[1])}A9 9 0 1 0 ${r1(E[0] + 9)} ${r1(E[1])}A9 9 0 1 0 ${r1(E[0] - 9)} ${r1(E[1])}Z`, "mid", true);
  add(`M${r1(E[0] - 3.5)} ${r1(E[1])}A3.5 3.5 0 1 0 ${r1(E[0] + 3.5)} ${r1(E[1])}A3.5 3.5 0 1 0 ${r1(E[0] - 3.5)} ${r1(E[1])}Z`, "dim");

  // --- Dome: silhouette, ribs, seams, shutter rails, base rings --------------
  group("dome");
  const RD = 330;
  const BASE = 352;
  const SLIT = 94; // rail outer half-width; rails are 14 wide
  const yAt = (r: number, dx: number) => BASE - Math.sqrt(r * r - dx * dx);
  add(`M${CX - RD} ${BASE}A${RD} ${RD} 0 0 1 ${CX - SLIT} ${r1(yAt(RD, SLIT))}`, "edge");
  add(`M${CX + SLIT} ${r1(yAt(RD, SLIT))}A${RD} ${RD} 0 0 1 ${CX + RD} ${BASE}`, "edge");
  const RI = 322;
  add(`M${CX - RI} ${BASE}A${RI} ${RI} 0 0 1 ${CX - SLIT} ${r1(yAt(RI, SLIT))}`, "dim");
  add(`M${CX + SLIT} ${r1(yAt(RI, SLIT))}A${RI} ${RI} 0 0 1 ${CX + RI} ${BASE}`, "dim");
  for (const phi of [24, 40, 56]) {
    const rx = r1(RD * Math.sin(rad(phi)));
    const yEnd = r1(BASE - RD * Math.sqrt(1 - (SLIT / rx) ** 2));
    add(`M${r1(CX - rx)} ${BASE}A${rx} ${RD} 0 0 1 ${CX - SLIT} ${yEnd}`, "mid");
    add(`M${CX + SLIT} ${yEnd}A${rx} ${RD} 0 0 1 ${r1(CX + rx)} ${BASE}`, "mid");
  }
  for (const lat of [30, 55]) {
    const y = r1(BASE - RD * Math.sin(rad(lat)));
    const hw = RI * Math.cos(rad(lat));
    add(line(CX - hw, y, CX - SLIT, y), "faint");
    add(line(CX + SLIT, y, CX + hw, y), "faint");
  }
  for (const side of [-1, 1]) {
    const xo = CX + side * SLIT;
    const xi = CX + side * (SLIT - 14);
    add(
      poly([
        [xo, BASE],
        [xo, yAt(RD, SLIT) - 6],
        [xi, yAt(RD, SLIT - 14) - 6],
        [xi, BASE],
      ]),
      "mid",
      true,
    );
    add(line(CX + side * (SLIT - 7), yAt(RD, SLIT - 7) - 2, CX + side * (SLIT - 7), BASE), "faint");
  }
  add(rect(CX - 338, BASE, 676, 11), "mid", true);
  add(rect(CX - 350, 362, 700, 10), "edge", true);

  return groups;
})();

// Room around the art for the dimension annotations.
const VB = { x: 0, y: -48, w: 1344, h: 852 };

/** Architectural dimension line: extension lines, 45° ticks, mono label. */
function Dim({
  x1,
  y1,
  x2,
  y2,
  label,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
}) {
  const vertical = x1 === x2;
  const t = 7; // tick half-length
  const e = 10; // extension half-length
  const d = vertical
    ? `M${x1} ${y1}V${y2}M${x1 - e} ${y1}H${x1 + e}M${x1 - e} ${y2}H${x1 + e}M${x1 - t} ${y1 + t}L${x1 + t} ${y1 - t}M${x1 - t} ${y2 + t}L${x1 + t} ${y2 - t}`
    : `M${x1} ${y1}H${x2}M${x1} ${y1 - e}V${y1 + e}M${x2} ${y1 - e}V${y1 + e}M${x1 - t} ${y1 + t}L${x1 + t} ${y1 - t}M${x2 - t} ${y1 + t}L${x2 + t} ${y1 - t}`;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  return (
    <g>
      <path d={d} fill="none" />
      <text
        x={vertical ? x1 - 9 : cx}
        y={vertical ? cy : y1 - 9}
        transform={vertical ? `rotate(-90 ${x1 - 9} ${cy})` : undefined}
        textAnchor="middle"
        fontSize={13}
        letterSpacing={1.5}
        stroke="none"
      >
        {label}
      </text>
    </g>
  );
}

function Drawing({
  inked,
  accent,
  svgRef,
}: {
  inked?: boolean;
  accent: string;
  svgRef?: React.Ref<SVGSVGElement>;
}) {
  return (
    <svg
      ref={svgRef}
      viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
      preserveAspectRatio="xMidYMid meet"
      className="absolute inset-0 h-full w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ strokeWidth: "var(--sw, 1.4)" }}
      aria-hidden
    >
      {GROUPS.map((g) => (
        <g key={g.name} data-part={g.name}>
          {g.parts.map((p, i) =>
            inked ? (
              <path key={i} d={p.d} stroke={INK[p.ink]} fill={p.solid ? PAPER : "none"} />
            ) : (
              <path
                key={i}
                d={p.d}
                stroke={INK[p.ink]}
                fill={p.solid ? PAPER : "none"}
                data-draw=""
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1}
              />
            ),
          )}
        </g>
      ))}
      {inked && (
        <g
          data-part="dimensions"
          stroke={accent}
          fill={accent}
          opacity={0.85}
          style={{ fontFamily: MONO }}
        >
          <Dim x1={354} y1={-20} x2={1018} y2={-20} label="DOME Ø 21.0 M" />
          <Dim x1={22} y1={13} x2={22} y2={730} label="H 29.4 M" />
          <Dim x1={313} y1={766} x2={1062} y2={766} label="PODIUM 31.2 M" />
        </g>
      )}
    </svg>
  );
}

export default function ElevationLoader({
  accent = "#fa3600",
  className,
}: {
  /** Colour of the progress line, percentage, crosshair and dimensions. */
  accent?: string;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const lineSvgRef = useRef<SVGSVGElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const lineTopRef = useRef<HTMLDivElement>(null);
  const lineBotRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);

  const rulerRef = useRef<HTMLDivElement>(null);
  const vLineRef = useRef<HTMLDivElement>(null);
  const hLineRef = useRef<HTMLDivElement>(null);
  const plusRef = useRef<HTMLDivElement>(null);
  const coordiRef = useRef<HTMLDivElement>(null);
  const xRef = useRef<HTMLSpanElement>(null);
  const yRef = useRef<HTMLSpanElement>(null);

  // Loader timeline: plot, fill, split, hold, repeat.
  useEffect(() => {
    const root = rootRef.current;
    const loader = loaderRef.current;
    const lineSvg = lineSvgRef.current;
    const bar = barRef.current;
    const lineTop = lineTopRef.current;
    const lineBot = lineBotRef.current;
    const label = labelRef.current;
    const pct = pctRef.current;
    if (!root || !loader || !lineSvg || !bar || !lineTop || !lineBot || !label || !pct) return;

    // Keep strokes at 1 CSS px whatever the card size.
    const ro = new ResizeObserver(() => {
      const scale = Math.min(lineSvg.clientWidth / VB.w, lineSvg.clientHeight / VB.h) || 1;
      root.style.setProperty("--sw", String(1 / scale));
    });
    ro.observe(lineSvg);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const paths = lineSvg.querySelectorAll<SVGPathElement>("[data-draw]");
    const lines = [lineTop, lineBot];
    const progress = { v: 0 };
    const split = { p: 0 };

    const renderProgress = () => {
      const v = Math.round(progress.v);
      bar.style.width = `${v}%`;
      pct.textContent = String(v);
    };
    const renderSplit = () => {
      const p = split.p;
      const half = (loader.offsetHeight / 2) * p;
      const t = 50 - 50 * p;
      const b = 50 + 50 * p;
      loader.style.clipPath =
        p <= 0
          ? "none"
          : `polygon(0% 0%, 100% 0%, 100% ${t}%, 0% ${t}%, 0% ${b}%, 100% ${b}%, 100% 100%, 0% 100%)`;
      lineTop.style.transform = `translate3d(0, ${-half}px, 0)`;
      lineBot.style.transform = `translate3d(0, ${half}px, 0)`;
    };

    const ctx = gsap.context(() => {
      // Tweens later in the timeline don't rewind on repeat, so reset the
      // proxies (and with them the clip and the line) at the top of each loop.
      const reset = () => {
        progress.v = 0;
        split.p = 0;
        renderProgress();
        renderSplit();
      };
      const tl = gsap.timeline({ repeat: -1, paused: true, onRepeat: reset });
      tl.fromTo(loader, { autoAlpha: 0 }, { autoAlpha: 1, duration: FADE_IN, ease: "power1.out" }, 0)
        .fromTo(lines, { autoAlpha: 1, backgroundColor: accent }, { autoAlpha: 1, duration: 0.01 }, 0)
        .fromTo(
          paths,
          { attr: { "stroke-dashoffset": 1 } },
          {
            attr: { "stroke-dashoffset": 0 },
            duration: DRAW.duration,
            ease: DRAW.ease,
            stagger: { amount: DRAW.spread, from: "start" },
          },
          START,
        )
        .fromTo(label, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: "power2.out" }, START)
        .fromTo(
          progress,
          { v: 0 },
          {
            v: PROGRESS_A.value,
            duration: PROGRESS_A.duration,
            ease: PROGRESS_A.ease,
            onUpdate: renderProgress,
          },
          START,
        )
        .to(
          progress,
          {
            v: PROGRESS_B.value,
            duration: PROGRESS_B.duration,
            ease: PROGRESS_B.ease,
            onUpdate: renderProgress,
          },
          START + PROGRESS_A.duration,
        )
        // 100%: the readout fades, the line splits to the card edges and greys out.
        .to(label, { autoAlpha: 0, duration: 0.4, ease: "power2.out" }, DONE)
        .to(lines, { backgroundColor: BORDER, duration: SPLIT, ease: SPLIT_EASE }, DONE)
        .fromTo(
          split,
          { p: 0 },
          { p: 1, duration: SPLIT, ease: SPLIT_EASE, onUpdate: renderSplit },
          DONE,
        )
        .set([loader, ...lines], { autoAlpha: 0 }, DONE + SPLIT)
        .to({}, { duration: HOLD }, DONE + SPLIT);

      renderProgress();
      renderSplit();

      if (reduce) {
        tl.seek(DONE + SPLIT + 0.01).pause();
        return;
      }

      const io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) tl.resume();
        else tl.pause();
      });
      io.observe(root);
      return () => io.disconnect();
    }, root);

    return () => {
      ro.disconnect();
      ctx.revert();
    };
  }, [accent]);

  // Crosshair: eased toward the pointer, clamped inside the card; the guide
  // on an axis fades when clamped on that axis, and the plus grows and fades
  // in a corner. Runs only while the pointer is inside.
  useEffect(() => {
    const root = rootRef.current;
    const ruler = rulerRef.current;
    const vLine = vLineRef.current;
    const hLine = hLineRef.current;
    const plus = plusRef.current;
    const coordi = coordiRef.current;
    const xs = xRef.current;
    const ys = yRef.current;
    if (!root || !ruler || !vLine || !hLine || !plus || !coordi || !xs || !ys) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const kPos = reduce ? 1 : LERP_POS;
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let scale = 1;
    let vOp = GUIDE_OPACITY;
    let hOp = GUIDE_OPACITY;
    let fade = 0;
    let raf = 0;
    let rect = root.getBoundingClientRect();

    const frame = () => {
      const w = root.clientWidth;
      const h = root.clientHeight;
      const minX = EDGE;
      const maxX = w - EDGE;
      const minY = EDGE;
      const maxY = h - EDGE;
      cur.x = Math.max(minX, Math.min(lerp(cur.x, target.x, kPos), maxX));
      cur.y = Math.max(minY, Math.min(lerp(cur.y, target.y, kPos), maxY));

      const atX = cur.x === minX || cur.x === maxX;
      const atY = cur.y === minY || cur.y === maxY;
      scale = lerp(scale, atX || atY ? 1.2 : 1, LERP_PLUS);
      vOp = lerp(vOp, atX ? 0 : GUIDE_OPACITY, LERP_GUIDE);
      hOp = lerp(hOp, atY ? 0 : GUIDE_OPACITY, LERP_GUIDE);
      fade = lerp(fade, atX && atY ? 1 : 0, LERP_PLUS);

      vLine.style.transform = `translate3d(${cur.x}px, 0, 0)`;
      vLine.style.opacity = String(vOp);
      hLine.style.transform = `translate3d(0, ${cur.y}px, 0)`;
      hLine.style.opacity = String(hOp);
      plus.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0) translate(-50%, -50%) scale(${scale})`;
      plus.style.opacity = String(1 - fade);

      // Readout sits on the side of the crosshair with more room, offset so
      // it never covers the plus; a paper backing keeps it legible.
      const u = coordi.offsetWidth;
      const a = coordi.offsetHeight;
      const cx = cur.x < w / 2 ? cur.x + READ_GAP : cur.x - READ_GAP - u;
      const cy = cur.y < h / 2 ? cur.y + READ_GAP : cur.y - READ_GAP - a;
      coordi.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      coordi.style.opacity = String(1 - fade);

      xs.textContent = target.x.toFixed(0);
      ys.textContent = target.y.toFixed(0);
      raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      target.x = e.clientX - rect.left;
      target.y = e.clientY - rect.top;
    };
    const onEnter = (e: PointerEvent) => {
      rect = root.getBoundingClientRect();
      onMove(e);
      if (!raf) {
        cur.x = target.x;
        cur.y = target.y;
        raf = requestAnimationFrame(frame);
      }
      ruler.style.opacity = "1";
    };
    const onLeave = () => {
      ruler.style.opacity = "0";
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onScroll = () => {
      rect = root.getBoundingClientRect();
    };

    root.addEventListener("pointerenter", onEnter);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const paper = { backgroundColor: PAPER };
  // Art box: a little bottom room for the card's own name overlay.
  const artBox = "absolute inset-x-4 top-3 bottom-12";

  return (
    <div
      ref={rootRef}
      className={`relative h-full w-full touch-none select-none overflow-hidden ${className ?? ""}`}
      style={paper}
    >
      {/* Inked drawing with dimensions, revealed when the line splits. */}
      <div className={artBox}>
        <Drawing inked accent={accent} />
      </div>

      {/* Loader sheet: the drawing being plotted. */}
      <div ref={loaderRef} className="absolute inset-0" style={paper}>
        <div className={artBox}>
          <Drawing accent={accent} svgRef={lineSvgRef} />
        </div>
      </div>

      {/* Paper grain over everything, so paper-filled solids share it. */}
      <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: GRAIN }} />

      {/* Progress line across the middle, and its percentage. */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2">
        <div ref={barRef} className="relative h-px" style={{ width: 0 }}>
          <div ref={lineTopRef} className="absolute inset-x-0 top-0 h-px" style={{ background: accent }} />
          <div ref={lineBotRef} className="absolute inset-x-0 top-0 h-px" style={{ background: accent }} />
        </div>
        <div
          ref={labelRef}
          className="absolute bottom-[6px] left-4 text-[11px] leading-none"
          style={{ color: accent, fontFamily: MONO, fontWeight: 500 }}
        >
          <span ref={pctRef}>0</span>%
        </div>
      </div>

      {/* Crosshair ruler. */}
      <div
        ref={rulerRef}
        className="pointer-events-none absolute inset-0 z-10"
        style={{ opacity: 0, transition: "opacity 0.25s cubic-bezier(0.33, 1, 0.68, 1)" }}
      >
        <div ref={vLineRef} className="absolute left-0 top-0 h-full w-px" style={{ background: BORDER, opacity: GUIDE_OPACITY }} />
        <div ref={hLineRef} className="absolute left-0 top-0 h-px w-full" style={{ background: BORDER, opacity: GUIDE_OPACITY }} />
        <div ref={plusRef} className="absolute left-0 top-0 size-[10px]">
          <div className="absolute left-1/2 top-0 h-full w-[1.5px] -translate-x-1/2" style={{ background: accent }} />
          <div className="absolute left-0 top-1/2 h-[1.5px] w-full -translate-y-1/2" style={{ background: accent }} />
        </div>
        <div
          ref={coordiRef}
          className="absolute left-0 top-0 whitespace-nowrap px-1 py-px text-[9px] uppercase leading-[1.3]"
          style={{
            color: "#282828b8",
            background: "rgba(243, 242, 237, 0.9)",
            fontFamily: MONO,
            fontWeight: 500,
          }}
        >
          <div>
            X:<span ref={xRef}>0</span>PX
          </div>
          <div>
            Y:<span ref={yRef}>0</span>PX
          </div>
        </div>
      </div>
    </div>
  );
}
