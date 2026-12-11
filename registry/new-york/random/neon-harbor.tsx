/**
 * A pixel-art isometric island city at sunset: neon towers with floor-lit windows, glass elevators and humming signs; helicopters that take off, circle and land on lit helipads while a patrol chopper sweeps its searchlight; elevated highways ramping out across the bay; a wide beach with lapping shallows, swimmers, cafés with string-lit seating, umbrellas and lifeguard towers; a marina with boat slips, a boatyard with a travel lift, and yachts with lit cabins — rendered into a tiny depth-buffered pixel canvas and scaled up crisp.
 */
"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// ─── Canvas + projection ────────────────────────────────────────────────────
const S = 1.5; // pixel density: canvas pixels per scene unit (raise for more detail)
const W = 384 * S;
const H = 216 * S;
const N = W * H;
const HORIZON = 88 * S;
const G = 30; // island size in tiles
const OX = 192 * S; // screen x of the island's top corner
const OY = 88 * S; // screen y of the island's top corner
const SLAB = 7; // island thickness in z units (water level is z = -SLAB)
const EMPTY = -1e9;
const SUN_X = 46 * S;
const DECK = 11.5; // highway deck height (top surface)
const MID = 15; // centre line of both highways
const RAMP_FOOT = G - 5.2; // where the ramps touch the ring road

// Ring bands, measured in tiles in from the island edge.
const R_SHALLOW = 0.5;
const R_WET = 0.95;
const R_SAND = 3.2;
const R_GRASS = 4.2;
const R_ROAD = 6.2;
const R_WALK = 7.5;

// 2:1 isometric: +x runs right-down, +y runs left-down, one tile = 8×4 px.
// Depth is x + y of the 3D point: on any screen ray a larger x + y is nearer.
const isoX = (x: number, y: number) => OX + (x - y) * 4 * S;
const isoY = (x: number, y: number, z = 0) => OY + ((x + y) * 2 - z) * S;

// ─── Colour helpers ─────────────────────────────────────────────────────────
type RGB = [number, number, number];
const rgb = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const pack = (c: RGB) => (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
const unpack = (p: number): RGB => [p & 255, (p >>> 8) & 255, (p >>> 16) & 255];
const hex = (h: string) => pack(rgb(h));
const lerpRGB = (a: RGB, b: RGB, t: number): RGB => [
  (a[0] + (b[0] - a[0]) * t) | 0,
  (a[1] + (b[1] - a[1]) * t) | 0,
  (a[2] + (b[2] - a[2]) * t) | 0,
];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];
const hash = (x: number, y: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const smooth = (t: number) => t * t * (3 - 2 * t);

// ─── Palette ────────────────────────────────────────────────────────────────
const SKY: [number, RGB][] = [
  [0, rgb("#120a2a")],
  [0.32, rgb("#2b1a5c")],
  [0.58, rgb("#64297c")],
  [0.78, rgb("#c0437a")],
  [0.91, rgb("#ff7658")],
  [1, rgb("#ffb46a")],
];
const WATER_TOP = rgb("#3a2270");
const WATER_BOT = rgb("#0f0a28");
const SHALLOW = rgb("#3f8fb0");
const SHALLOW2 = rgb("#4fa7c4");
const SAND = rgb("#c99e7c");
const SAND2 = rgb("#b98d70");
const WET = rgb("#8e6c6a");
const GRASS = rgb("#2f5f4f");
const GRASS2 = rgb("#27503f");
const ROAD = rgb("#2b2838");
const ROAD_EDGE = rgb("#5d5873");
const LINE = rgb("#f2cf62");
const ZEBRA = rgb("#d9d3ea");
const WALK = rgb("#7b7194");
const WALK_LINE = rgb("#665d80");
const PLAZA = rgb("#5a4f78");
const PLAZA2 = rgb("#544a71");
const PLAZA_LINE = rgb("#463d60");
const CONCRETE = rgb("#6b6688");
const CONCRETE2 = rgb("#625d7e");
const LAMP_GLOW = rgb("#ffcf7a");
const NIGHT: RGB = [12, 6, 30];
const RIM: RGB = [255, 150, 110];
const LIGHT: RGB = [255, 244, 212];

type Style = {
  top: number; topEdge: number; left: number; right: number; corner: number; trim?: number;
  leftRGB: RGB; rightRGB: RGB; win: [number, number]; lit: number; lobby?: number;
};
const style = (s: { top: string; left: string; right: string; trim?: string; win?: [string, string]; lit?: number; lobby?: string }): Style => {
  const top = rgb(s.top);
  return {
    top: pack(top),
    topEdge: pack(lerpRGB(top, [255, 255, 255], 0.35)),
    left: hex(s.left),
    right: hex(s.right),
    leftRGB: rgb(s.left),
    rightRGB: rgb(s.right),
    corner: pack(lerpRGB(rgb(s.right), [255, 255, 255], 0.25)),
    trim: s.trim ? hex(s.trim) : undefined,
    win: s.win ? [hex(s.win[0]), hex(s.win[1])] : [0, 0],
    lit: s.lit ?? 0.55,
    lobby: s.lobby ? hex(s.lobby) : undefined,
  };
};
const ST = {
  glass: style({ top: "#9ee6e0", left: "#2c5d78", right: "#3f84a0", trim: "#7ff7ff", win: ["#c4f9ff", "#7fe9ff"], lobby: "#7ff7ff" }),
  pink: style({ top: "#ffd0e0", left: "#a85a7a", right: "#e08cae", trim: "#ff6ec7", win: ["#ffe3a1", "#fff3c4"], lobby: "#ff9ad6" }),
  white: style({ top: "#f2ecff", left: "#857da7", right: "#bfb7dc", win: ["#ffd27a", "#ffe9a8"], lobby: "#ffd27a" }),
  purple: style({ top: "#b9a3ff", left: "#463786", right: "#6a58bc", trim: "#c58bff", win: ["#ff9de6", "#ffd27a"], lit: 0.6 }),
  mint: style({ top: "#c8ffe6", left: "#4b8a7b", right: "#73bea9", trim: "#5effc8", win: ["#fff1b8", "#ffd9a0"], lobby: "#5effc8" }),
  peach: style({ top: "#ffe0c2", left: "#a8684f", right: "#e09878", trim: "#ffb36b", win: ["#fff1b8", "#ffd27a"], lobby: "#ffb36b" }),
  unit: style({ top: "#a49ec0", left: "#4c4668", right: "#6f6994" }),
  tank: style({ top: "#c08a62", left: "#6b4334", right: "#8f5d45" }),
  deck: style({ top: "#3a3550", left: "#4f4870", right: "#6a6390" }),
  wall: style({ top: "#a9a2c9", left: "#6a6390", right: "#8a83b0" }),
  pillar: style({ top: "#8a83b0", left: "#4a4468", right: "#615a86" }),
  plank: style({ top: "#9a6f52", left: "#5a3b2c", right: "#76503b" }),
  steel: style({ top: "#ffd166", left: "#a8782a", right: "#d9a23a" }),
  lhWhite: style({ top: "#f4f1ff", left: "#a9a2c9", right: "#e6e0f8" }),
  lhRed: style({ top: "#ff6a7a", left: "#9a2a3e", right: "#d4485c" }),
  cafeA: style({ top: "#ff8fb8", left: "#c9b8a8", right: "#f2e6d8" }),
  cafeB: style({ top: "#5ff2ff", left: "#b8a8c9", right: "#e6d8f2" }),
  guard: style({ top: "#ff5a5a", left: "#c9c3e6", right: "#f4f1ff" }),
  planter: style({ top: "#4fbf7a", left: "#6b4334", right: "#8f5d45" }),
  hull: style({ top: "#f4f1ff", left: "#b4adcf", right: "#e6e0f8" }),
  teak: style({ top: "#c79a6e", left: "#c9c3e6", right: "#efeafc" }),
  stripe: style({ top: "#3b6bff", left: "#2648b8", right: "#3b6bff" }),
  band: style({ top: "#ffd27a", left: "#ffcf6a", right: "#ffe9a8" }),
  tint: style({ top: "#2a2647", left: "#1d1a33", right: "#3a3560" }),
  pool: style({ top: "#3fd2f2", left: "#c9c3e6", right: "#efeafc" }),
  speedHull: style({ top: "#ff5fa8", left: "#a8306a", right: "#e0558f" }),
};
const POOL = hex("#3fd2f2");
const POOL_HI = hex("#bff6ff");

type Box = {
  x0: number; y0: number; x1: number; y1: number; zb: number; h: number; st: Style; id: number;
  pool?: boolean; plain?: boolean; sign?: string; balcony?: boolean;
};
type Writer = (px: number, py: number, col: number, depth: number) => void;
type WindowHit = (key: string, idx: number, depth: number, lit: number, dark: number) => void;

/** Rasterise an isometric box pixel by pixel, with per-pixel depth. */
function rasterBox(b: Box, write: Writer, onWindow?: WindowHit, onSign?: (idx: number) => void) {
  const { x0, y0, x1, y1, zb, h, st } = b;
  const top = zb + h;
  const sxA = Math.floor(isoX(x0, y1));
  const sxB = Math.ceil(isoX(x1, y0));
  const sxFront = isoX(x1, y1);
  for (let sx = sxA; sx < sxB; sx++) {
    const u = (sx + 0.5 - OX) / (4 * S);
    const smin = Math.max(2 * x0 - u, 2 * y0 + u);
    const smax = Math.min(2 * x1 - u, 2 * y1 + u);
    if (smin > smax) continue;
    const yTop0 = Math.round(OY + (2 * smin - top) * S);
    const yTop1 = Math.round(OY + (2 * smax - top) * S);
    for (let sy = yTop0; sy < yTop1; sy++) {
      const s = (sy + 0.5 - OY + top * S) / (2 * S);
      let col = st.top;
      if (!b.plain && (sy === yTop0 || sy === yTop1 - 1 || sx === sxA || sx === sxB - 1)) col = st.trim ?? st.topEdge;
      if (b.pool) {
        const wx = (s + u) / 2, wy = (s - u) / 2;
        if (wx > x0 + 0.55 && wx < x1 - 0.55 && wy > y0 + 0.55 && wy < y1 - 0.55) col = (sx + sy) % 5 === 0 ? POOL_HI : POOL;
      }
      write(sx, sy, col, s);
    }
    const rightFace = 2 * x1 - u < 2 * y1 + u;
    const yBase = Math.round(OY + (2 * smax - zb) * S);
    const faceStart = rightFace ? sxFront : isoX(x0, y1);
    const faceW = rightFace ? isoX(x1, y0) - sxFront : sxFront - isoX(x0, y1);
    const c = Math.floor(sx - faceStart);
    for (let sy = yTop1; sy < yBase; sy++) {
      const rz = sy - yTop1; // px below the roof
      const above = yBase - sy; // px above the base
      let c3 = rightFace ? st.rightRGB : st.leftRGB;
      if (!b.plain) {
        // Darker toward the street; the sun-facing (left) faces catch a warm rim.
        if (zb === 0) c3 = lerpRGB(c3, NIGHT, clamp((12 * S - above) / (12 * S)) * 0.4);
        if (!rightFace) c3 = lerpRGB(c3, RIM, rz < 2 ? 0.35 : 0.07);
      }
      let col = pack(c3);
      if (Math.abs(sx + 0.5 - sxFront) < 0.6) col = st.corner;
      if (!b.plain) {
        // Vertical neon sign: stacked 2px "letters" down the right face.
        if (b.sign && rightFace && c >= faceW - 4 && c <= faceW - 3 && rz >= 4 * S && rz < 30 * S) {
          const letter = (rz - 4 * S) % 5 !== 4;
          write(sx, sy, letter ? hex(b.sign) : hex("#2a1030"), smax + 0.001);
          if (letter) onSign?.(sy * W + sx);
          continue;
        }
        // Smaller buildings: a balcony slab under every floor, railings, plants,
        // and a striped shop awning over the street.
        if (b.balcony && zb === 0 && above > 3 * S && above <= 4 * S) {
          write(sx, sy, hex(c % 4 < 2 ? "#ff6ec7" : "#f4f1ff"), smax + 0.001);
          continue;
        }
        if (b.balcony && rz >= 2 && above > 4 * S) {
          const fr = (rz - 2) % 4;
          if (fr === 3) {
            const plant = hash(sx * 0.7, sy) < 0.1;
            write(sx, sy, plant ? hex("#4fbf7a") : pack(lerpRGB(c3, [255, 255, 255], 0.45)), smax + 0.001);
            continue;
          }
          if (fr === 2 && c % 2 === 0) {
            write(sx, sy, pack(lerpRGB(c3, [255, 255, 255], 0.3)), smax + 0.001);
            continue;
          }
        }
        const inCol = c % 3 !== 2 && c >= 1 && c <= faceW - 2;
        const inRow = rz >= 2 && (rz - 2) % 4 < 2 && above > 4 * S;
        if (inCol && inRow) {
          const cx = Math.floor(c / 3);
          const row = Math.floor((rz - 2) / 4);
          // Lights go on by floor: a lit floor is mostly lit, a dark floor mostly dark.
          const fk = b.id * 13.7 + (rightFace ? 5.1 : 0);
          const floorLit = hash(fk, row * 1.7 + zb) < st.lit;
          const lit = hash(fk + cx * 3.3, row * 2.3) < (floorLit ? 0.85 : 0.08);
          const litCol = hash(fk + 9.1, row) < 0.75 ? st.win[0] : st.win[1];
          const dark = pack(lerpRGB(c3, NIGHT, 0.5));
          write(sx, sy, lit ? litCol : dark, smax);
          onWindow?.(`${b.id}${rightFace ? "r" : "l"}${cx}_${row}`, sy * W + sx, smax, litCol, dark);
          continue;
        }
        if (above <= 3 * S && above >= 1 && zb === 0 && st.lobby && c % 4 !== 3) col = st.lobby;
      }
      write(sx, sy, col, smax);
    }
  }
}

/** Bresenham line. */
function line(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let i = 0; i < 600; i++) {
    fn(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** A point on a square loop `L` tiles in from the island edge. */
function loopPoint(L: number, p: number) {
  const a = L, len = G - 2 * L, per = len * 4;
  p = ((p % per) + per) % per;
  if (p < len) return { x: a + p, y: a, dx: 1, dy: 0 };
  if (p < 2 * len) return { x: a + len, y: a + p - len, dx: 0, dy: 1 };
  if (p < 3 * len) return { x: a + len - (p - 2 * len), y: a + len, dx: -1, dy: 0 };
  return { x: a, y: a + len - (p - 3 * len), dx: 0, dy: -1 };
}

// ─── City layout ────────────────────────────────────────────────────────────
type Rect = { x0: number; y0: number; x1: number; y1: number };
const inRect = (x: number, y: number, r: Rect) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1;
const PARK: Rect = { x0: 11.5, y0: 19.5, x1: 14.5, y1: 22.5 };
const LOT: Rect = { x0: 15.5, y0: 19.5, x1: 18.5, y1: 22.5 };
const BOATYARD: Rect = { x0: 18, y0: G - 3.1, x1: 27.6, y1: G - 0.95 };
const PAD = { x: G - 2, y: 23 }; // beach helipad
const PAD_AREA: Rect = { x0: PAD.x - 1.2, y0: PAD.y - 1.4, x1: PAD.x + 1.0, y1: PAD.y + 1.4 };
const ROOF_PAD = { x: 13, y: 13, z: 60 }; // helipad on the mid glass tower

type Plot = { x: number; y: number; h: number; st: Style; crown?: number; antenna?: number; sign?: string; helipad?: boolean; pool?: boolean; units?: number; tank?: boolean; lift?: boolean };
const P = [7.5, 11.5, 15.5, 19.5];
const PLOTS: Plot[] = [
  { x: P[0], y: P[0], h: 82, st: ST.glass, crown: 18, antenna: 11, lift: true },
  { x: P[1], y: P[0], h: 76, st: ST.pink, crown: 6, sign: "#ff6ec7" },
  { x: P[2], y: P[0], h: 66, st: ST.white, units: 2 },
  { x: P[3], y: P[0], h: 56, st: ST.peach, units: 1, lift: true },
  { x: P[0], y: P[1], h: 78, st: ST.purple, crown: 10, antenna: 7 },
  { x: P[1], y: P[1], h: 60, st: ST.glass, helipad: true },
  { x: P[2], y: P[1], h: 50, st: ST.mint, units: 2 },
  { x: P[3], y: P[1], h: 40, st: ST.white, sign: "#ffd166" },
  { x: P[0], y: P[2], h: 58, st: ST.white, tank: true },
  { x: P[1], y: P[2], h: 46, st: ST.pink, units: 1 },
  { x: P[2], y: P[2], h: 36, st: ST.glass, units: 1, lift: true },
  { x: P[3], y: P[2], h: 26, st: ST.peach, units: 2 },
  { x: P[0], y: P[3], h: 40, st: ST.white, sign: "#5ff2ff" },
  { x: P[3], y: P[3], h: 12, st: ST.mint, pool: true },
];
const GAPS = [11, 15, 19]; // plaza gap centres
const LAMPS: [number, number][] = [];
for (const t of GAPS) {
  LAMPS.push([t, R_WALK - 0.6], [R_WALK - 0.6, t]);
  if (t !== MID) LAMPS.push([t, G - R_WALK + 0.6], [G - R_WALK + 0.6, t]);
}
const CAFES: { x: number; y: number; front: "left" | "right"; st: Style }[] = [
  { x: 5, y: G - 2.5, front: "left", st: ST.cafeA },
  { x: 10, y: G - 2.5, front: "left", st: ST.cafeB },
  { x: G - 2.5, y: 5, front: "right", st: ST.cafeB },
  { x: G - 2.5, y: 10, front: "right", st: ST.cafeA },
];
const nearRamp = (x: number, y: number) => (Math.abs(y - MID) < 1.8 && x > G - 7) || (Math.abs(x - MID) < 1.8 && y > G - 7);
const nearCafe = (x: number, y: number) => CAFES.some((c) => Math.hypot(x - c.x, y - c.y) < 2.4);
const busyBeach = (x: number, y: number) =>
  nearRamp(x, y) || nearCafe(x, y) || inRect(x, y, { x0: BOATYARD.x0 - 0.5, y0: BOATYARD.y0 - 0.5, x1: BOATYARD.x1 + 0.5, y1: G }) ||
  inRect(x, y, { x0: PAD_AREA.x0 - 0.6, y0: PAD_AREA.y0 - 0.6, x1: G, y1: PAD_AREA.y1 + 0.6 }) || (x < 3.5 && y > G - 3.5) || (x > G - 5 && y < 4.5);

const CAR_COLORS = ["#ff5fa8", "#5ff2ff", "#ffe066", "#f4f1ff", "#ff8a3d", "#b47bff", "#7dff9e", "#ff3d6e", "#9ad0ff", "#ffd1e8"];
const SHIRTS = ["#ff6ec7", "#5ff2ff", "#ffffff", "#ffd166", "#ff8a3d", "#9dff7a", "#c58bff", "#ff5a5a"];
const SKINS = ["#f1c7a5", "#d79b74", "#a8694a", "#7a4a33", "#f6d9c2"];
const UMBRELLAS: [string, string][] = [["#ff6ec7", "#ffffff"], ["#5ff2ff", "#ffffff"], ["#ffd166", "#ff8a3d"], ["#9dff7a", "#ffffff"], ["#ff5a5a", "#ffd166"]];

type BoatKind = "super" | "yacht" | "speed";

export default function NeonHarbor({ className }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = rng(7);

    const image = ctx.createImageData(W, H);
    const buf = new Uint32Array(image.data.buffer);
    const dep = new Float32Array(N);
    const sky = new Uint32Array(N);
    const sceneCol = new Uint32Array(N);
    const sceneDep = new Float32Array(N).fill(EMPTY);

    const writeStatic: Writer = (px, py, col, d) => {
      px = Math.round(px); py = Math.round(py);
      if (px < 0 || py < 0 || px >= W || py >= H) return;
      const i = py * W + px;
      if (d >= sceneDep[i]) { sceneCol[i] = col; sceneDep[i] = d; }
    };
    const put: Writer = (px, py, col, d) => {
      px = Math.round(px); py = Math.round(py);
      if (px < 0 || py < 0 || px >= W || py >= H) return;
      const i = py * W + px;
      if (d >= dep[i]) { buf[i] = col; dep[i] = d; }
    };
    const mixPx = (i: number, c: RGB, a: number) => {
      const p = buf[i];
      const r = p & 255, g = (p >>> 8) & 255, b = (p >>> 16) & 255;
      buf[i] = (0xff000000 | ((b + (c[2] - b) * a) << 16) | ((g + (c[1] - g) * a) << 8) | (r + (c[0] - r) * a)) >>> 0;
    };
    const glow = (cx: number, cy: number, rx0: number, ry0: number, c: RGB, amount: number, maxDepth = Infinity) => {
      const rx = rx0 * S, ry = ry0 * S;
      for (let py = Math.floor(cy - ry); py <= cy + ry; py++) {
        if (py < 0 || py >= H) continue;
        for (let px = Math.floor(cx - rx); px <= cx + rx; px++) {
          if (px < 0 || px >= W) continue;
          const e = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2;
          if (e >= 1) continue;
          const i = py * W + px;
          if (dep[i] > maxDepth) continue;
          const a = Math.floor((1 - e) * amount * 5 + bayer(px, py)) / 5; // stepped, dithered falloff
          if (a > 0) mixPx(i, c, a);
        }
      }
    };
    // Same, but baked into the static scene (for fixed lights).
    const glowStatic = (cx: number, cy: number, rx0: number, ry0: number, c: RGB, amount: number) => {
      const rx = rx0 * S, ry = ry0 * S;
      for (let py = Math.floor(cy - ry); py <= cy + ry; py++) {
        for (let px = Math.floor(cx - rx); px <= cx + rx; px++) {
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const e = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2;
          const i = py * W + px;
          if (e >= 1 || sceneCol[i] === 0) continue;
          const a = Math.floor((1 - e) * amount * 5 + bayer(px, py)) / 5;
          if (a > 0) sceneCol[i] = pack(lerpRGB(unpack(sceneCol[i]), c, a));
        }
      }
    };

    // ─── Sky, sun, clouds, distant skyline, water ──────────────────────────
    const skyRGB = (py: number): RGB => {
      const t = py / HORIZON;
      let k = 0;
      while (k < SKY.length - 2 && t > SKY[k + 1][0]) k++;
      return lerpRGB(SKY[k][1], SKY[k + 1][1], clamp((t - SKY[k][0]) / (SKY[k + 1][0] - SKY[k][0])));
    };
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        let c: RGB;
        if (py < HORIZON) {
          const t = py / HORIZON;
          let k = 0;
          while (k < SKY.length - 2 && t > SKY[k + 1][0]) k++;
          const [t0, c0] = SKY[k];
          const [t1, c1] = SKY[k + 1];
          c = lerpRGB(c0, c1, clamp(Math.floor(((t - t0) / (t1 - t0)) * 4 + bayer(px, py)) / 4));
        } else if (py === HORIZON) {
          c = rgb("#f39a86");
        } else {
          const t = (py - HORIZON) / (H - HORIZON);
          c = lerpRGB(WATER_TOP, WATER_BOT, Math.floor(Math.sqrt(t) * 6 + bayer(px, py)) / 6);
          const span = (26 - ((py - HORIZON) / S) * 0.45) * S;
          if (Math.abs(px - SUN_X) < span && py % 2 === 0 && hash(px >> 1, py) < 0.4) {
            c = lerpRGB(c, rgb("#ff9a6a"), clamp(0.65 * (1 - (py - HORIZON) / (60 * S))));
          }
        }
        sky[py * W + px] = pack(c);
      }
    }
    // Sun with synthwave slats, plus a halo.
    const SUN_R = 25 * S;
    for (let py = HORIZON - 44 * S; py < HORIZON; py++) {
      for (let px = SUN_X - 44 * S; px <= SUN_X + 44 * S; px++) {
        if (px < 0 || px >= W) continue;
        const d = Math.hypot(px - SUN_X, py - HORIZON);
        const i = py * W + px;
        if (d < SUN_R) {
          const fromBottom = HORIZON - py;
          const fb = Math.floor(fromBottom / S);
          if (fb < 16 && fb % 4 < Math.ceil((16 - fb) / 5)) continue;
          const t = 1 - fromBottom / SUN_R;
          sky[i] = pack(lerpRGB(rgb("#ffe27a"), rgb("#ff4f8b"), Math.floor(t * 5 + bayer(px, py)) / 5));
        } else if (d < SUN_R + 14 * S) {
          const a = Math.floor((1 - (d - SUN_R) / (14 * S)) * 0.45 * 4 + bayer(px, py)) / 4;
          sky[i] = pack(lerpRGB(unpack(sky[i]), rgb("#ff9a6a"), a));
        }
      }
    }
    for (const [cx0, cy0, len0] of [[150, 28, 46], [310, 42, 60], [40, 52, 30], [230, 60, 30], [110, 68, 22]] as const) {
      const cx = cx0 * S, cy = cy0 * S, len = len0 * S;
      for (let px = cx - len; px <= cx + len; px++) {
        if (px < 0 || px >= W) continue;
        const k = 1 - Math.abs(px - cx) / len;
        const thick = Math.round((k * 3 + hash(px, cy) * 1.2) * S * 0.75);
        for (let r = 0; r < thick; r++) {
          const py = cy + r - (thick >> 1);
          if (bayer(px, py) > k + 0.3) continue;
          sky[py * W + px] = r === thick - 1 ? hex("#ff9ec0") : hex("#b8508f");
        }
      }
    }
    const stars: { i: number; ph: number; sp: number }[] = [];
    for (let k = 0; k < 160; k++) {
      const px = (rand() * W) | 0, py = (rand() * 42 * S) | 0;
      if (Math.hypot(px - SUN_X, py - HORIZON) < 52 * S) continue;
      stars.push({ i: py * W + px, ph: rand() * 6.3, sp: 1 + rand() * 3 });
    }
    // Distant shores: skyline clusters across the bay, two haze layers deep.
    const SILHOUETTE = rgb("#24163f");
    const CLUSTERS = [
      { from: 0, to: 40, h: 8 },
      { from: 90, to: 140, h: 11 },
      { from: 236, to: 300, h: 15 },
      { from: 300, to: 384, h: 22 },
    ].map((c) => ({ from: c.from * S, to: c.to * S, h: c.h * S }));
    const heights = new Int16Array(W);
    const lights: [number, number][] = [];
    const skyline = (haze: number, scale: number, near: boolean) => {
      const tint = (y: number) => lerpRGB(SILHOUETTE, skyRGB(y), haze);
      for (let x = 0; x < W; x++) {
        sky[(HORIZON - 1) * W + x] = pack(tint(HORIZON - 1));
        if (near) heights[x] = Math.max(heights[x], 1);
      }
      for (const cl of CLUSTERS) {
        for (let px = cl.from + ((rand() * 3) | 0); px < cl.to; ) {
          const w = (3 + ((rand() * 5) | 0)) * S;
          const prof = Math.sin(Math.PI * clamp((px + w / 2 - cl.from) / (cl.to - cl.from))) ** 0.7;
          const h = Math.max(2, Math.round(cl.h * scale * prof * (0.45 + rand() * 0.55)));
          const kind = rand();
          const top = HORIZON - h;
          for (let x = px; x < Math.min(W, px + w); x++) {
            const step = kind < 0.25 && (x - px < S || px + w - 1 - x < S) ? 2 * S : 0;
            for (let y = top + step; y < HORIZON; y++) {
              let c = tint(y);
              if (near && (x - px) % 2 === 1 && (y - top) % 3 === 2 && y < HORIZON - 2 && hash(x * 1.7, y) < 0.13) {
                c = lerpRGB(c, rgb(hash(y, x) < 0.7 ? "#ffcf8a" : "#ff9ad6"), 0.65);
                if (hash(x, y * 3.1) < 0.4) lights.push([x, y]);
              }
              sky[y * W + x] = pack(c);
            }
            if (near) heights[x] = Math.max(heights[x], h);
          }
          const mid = px + (w >> 1);
          if (kind > 0.25 && kind < 0.4) {
            for (let k = 1; k <= (2 + ((rand() * 4) | 0)) * S; k++) sky[(top - k) * W + mid] = pack(tint(top - k));
          } else if (kind > 0.4 && kind < 0.5) {
            const len = (3 + ((rand() * 3) | 0)) * S;
            for (let k = 1; k < len; k++) sky[(top - k) * W + mid] = pack(tint(top - k));
            if (near) sky[(top - len) * W + mid] = hex("#ff4a6a");
          }
          px += w + ((rand() * 2.2) | 0) * S;
        }
      }
    };
    skyline(0.74, 1.4, false);
    skyline(0.3, 1, true);
    for (let x = 0; x < W; x++) {
      const len = Math.min(16 * S, Math.round(heights[x] * 0.6));
      for (let k = 1; k <= len; k++) {
        const y = HORIZON + k;
        if (hash(x, y) > 0.75 - (k / S) * 0.02) continue;
        sky[y * W + x] = pack(lerpRGB(unpack(sky[y * W + x]), SILHOUETTE, 0.4));
      }
    }
    for (const [x, ly] of lights) {
      const len = 3 + Math.round((HORIZON - ly) * 0.5);
      for (let k = 1; k <= len; k += 2) {
        const i = (HORIZON + k) * W + x;
        sky[i] = pack(lerpRGB(unpack(sky[i]), rgb("#ffb37a"), 0.45 * (1 - k / (len + 1))));
      }
    }

    // ─── Island: slab sides and ground ─────────────────────────────────────
    const ROCK = [rgb("#e3bb93"), rgb("#c69772"), rgb("#6b3f63"), rgb("#593359"), rgb("#4a2b4e"), rgb("#3b2242"), rgb("#2a1834")];
    const foam: { i: number; k: number }[] = [];
    for (let sx = OX - G * 4 * S; sx < OX + G * 4 * S; sx++) {
      const u = (sx + 0.5 - OX) / (4 * S);
      const left = u < 0;
      const s = left ? u + 2 * G : 2 * G - u;
      const top = Math.round(OY + 2 * s * S);
      for (let k = 0; k < SLAB * S; k++) {
        const band = Math.floor(k / S);
        let c = ROCK[Math.min(band, ROCK.length - 1)];
        if (band >= 2 && band < SLAB - 1 && bayer(sx, top + k) < 0.35) c = ROCK[band + 1] ?? c;
        if (!left) c = lerpRGB(c, [255, 200, 170], 0.08);
        writeStatic(sx, top + k, pack(c), s);
      }
      foam.push({ i: (top + SLAB * S) * W + sx, k: sx });
    }
    // The whole diamond: s = x + y runs 0..2G, so screen rows span 4G.
    const shore: { i: number; r: number; a: number; d: number }[] = [];
    for (let sy = OY; sy < OY + 4 * G * S; sy++) {
      for (let sx = OX - 4 * G * S; sx < OX + 4 * G * S; sx++) {
        const u = (sx + 0.5 - OX) / (4 * S);
        const s = (sy + 0.5 - OY) / (2 * S);
        const x = (s + u) / 2;
        const y = (s - u) / 2;
        if (x < 0 || y < 0 || x >= G || y >= G) continue;
        const r = Math.min(x, y, G - x, G - y);
        const along = Math.min(x, G - x) <= Math.min(y, G - y) ? y : x;
        const fx = x - Math.floor(x), fy = y - Math.floor(y);
        let c: RGB;
        if (r < R_SHALLOW) {
          c = bayer(sx, sy) < r / R_SHALLOW ? SHALLOW2 : SHALLOW;
        } else if (r < R_WET) {
          c = WET;
        } else if (inRect(x, y, BOATYARD)) {
          c = (Math.floor(x) + Math.floor(y)) & 1 ? CONCRETE : CONCRETE2;
          if (fx < 0.06) c = PLAZA_LINE;
        } else if (inRect(x, y, PAD_AREA)) {
          const d = Math.hypot((x - PAD.x) * 1.0, y - PAD.y);
          c = CONCRETE;
          if (Math.abs(d - 1.0) < 0.1) c = LINE;
          const dx = x - PAD.x, dy = y - PAD.y;
          if (Math.abs(dx) < 0.55 && Math.abs(dy) < 0.6 && (Math.abs(dy) > 0.42 || Math.abs(dx) < 0.1)) c = ZEBRA;
        } else if (r < R_SAND) {
          c = hash(sx, sy) < 0.5 ? SAND : SAND2;
        } else if (r < R_GRASS) {
          c = hash(sx * 1.3, sy) < 0.55 ? GRASS : GRASS2;
          if (Math.abs(r - 3.7) < 0.14) c = SAND2; // promenade path
        } else if (r < R_ROAD) {
          c = ROAD;
          const gap = (along - 10.5) % 4;
          if (r < R_GRASS + 0.14 || r > R_ROAD - 0.14) c = ROAD_EDGE;
          else if (along > 10.5 && along < 19.5 && gap >= 0 && gap < 1 && Math.abs(along - MID) > 0.6) c = Math.floor(r * 5) % 2 === 0 ? ZEBRA : ROAD;
          else if (Math.abs(r - 5.2) < 0.14 && Math.floor(along * 1.6) % 2 === 0) c = LINE;
        } else if (r < R_WALK) {
          c = fx < 0.1 || fy < 0.1 ? WALK_LINE : WALK;
        } else if (inRect(x, y, PARK)) {
          const path = Math.abs(x - 13) < 0.25 || Math.abs(y - 21) < 0.25;
          c = path ? SAND2 : hash(sx * 1.3, sy) < 0.55 ? GRASS : GRASS2;
        } else if (inRect(x, y, LOT)) {
          const stall = fx < 0.09 && (y - LOT.y0 < 1.2 || y - LOT.y0 > 1.8);
          c = stall ? ZEBRA : ROAD;
        } else {
          c = (Math.floor(x) + Math.floor(y)) & 1 ? PLAZA : PLAZA2;
          if (fx < 0.08 || fy < 0.08) c = PLAZA_LINE;
        }
        if (r >= R_SAND) {
          // Contact shadow around tower bases.
          for (const p of PLOTS) {
            const dx = Math.max(p.x - x, 0, x - p.x - 3);
            const dy = Math.max(p.y - y, 0, y - p.y - 3);
            const d = Math.hypot(dx, dy);
            if (d > 0 && d < 0.6) c = lerpRGB(c, NIGHT, Math.floor((1 - d / 0.6) * 0.45 * 4 + bayer(sx, sy)) / 4);
          }
          let best = 0;
          for (const [lx, ly] of LAMPS) {
            const d = Math.hypot(x - lx, y - ly);
            if (d < 1.6) best = Math.max(best, (1 - d / 1.6) * 0.5);
          }
          if (best > 0) c = lerpRGB(c, LAMP_GLOW, Math.floor(best * 5 + bayer(sx, sy)) / 5);
        }
        if (r < 0.85) shore.push({ i: sy * W + sx, r, a: along, d: s });
        writeStatic(sx, sy, pack(c), s);
      }
    }

    // ─── Buildings and rooftop clutter ─────────────────────────────────────
    type Unit = { idx: number[]; depth: number; lit: number; dark: number; on: boolean };
    const unitMap = new Map<string, Unit>();
    const signs: { idx: number[]; color: RGB; cx: number; cy: number }[] = [];
    const beacons: [number, number][] = [];
    const lifts: { x: number; y: number; h: number; sp: number; ph: number }[] = [];
    let id = 1;
    const addBox = (b: Omit<Box, "id">) => {
      const box = { ...b, id: id++ };
      const sign = box.sign ? { idx: [] as number[], color: rgb(box.sign), cx: 0, cy: 0 } : null;
      rasterBox(
        box,
        writeStatic,
        (key, idx, depth, lit, dark) => {
          let unit = unitMap.get(key);
          if (!unit) {
            unit = { idx: [], depth, lit, dark, on: sceneCol[idx] === lit };
            unitMap.set(key, unit);
          }
          unit.idx.push(idx);
        },
        (idx) => sign?.idx.push(idx),
      );
      if (sign && sign.idx.length) {
        sign.cx = sign.idx.reduce((a, i) => a + (i % W), 0) / sign.idx.length;
        sign.cy = sign.idx.reduce((a, i) => a + Math.floor(i / W), 0) / sign.idx.length;
        signs.push(sign);
      }
    };
    const padLights: { cx: number; cy: number; z: number; r: number; d: number }[] = [];
    for (const p of PLOTS) {
      const { x, y, h, st } = p;
      addBox({ x0: x, y0: y, x1: x + 3, y1: y + 3, zb: 0, h, st, pool: p.pool, sign: p.sign, balcony: h <= 46 && st !== ST.glass });
      if (h <= 30 && !p.pool) {
        // Rooftop terrace: planters and a couple of parasols.
        for (const [dx, dy] of [[0.4, 0.4], [2.1, 0.4], [0.4, 2.1]]) {
          addBox({ x0: x + dx, y0: y + dy, x1: x + dx + 0.5, y1: y + dy + 0.5, zb: h, h: 1.5, st: ST.planter, plain: true });
        }
        for (const [dx, dy, col] of [[1.6, 1.6, "#ff6ec7"], [2.2, 2.2, "#5ff2ff"]] as const) {
          const px = Math.round(isoX(x + dx, y + dy)), py = Math.round(isoY(x + dx, y + dy, h));
          for (let q = 1; q <= 3 * S; q++) writeStatic(px, py - q, hex("#e8e0f0"), x + y + dx + dy + 0.03);
          for (let j = -2 * S; j <= 2 * S; j++) writeStatic(px + j, py - 3 * S - 1, hex(col), x + y + dx + dy + 0.03);
          for (let j = -S; j <= S; j++) writeStatic(px + j, py - 3 * S - 2, hex(col), x + y + dx + dy + 0.03);
        }
      }
      let roof = h;
      if (p.crown) {
        addBox({ x0: x + 0.5, y0: y + 0.5, x1: x + 2.5, y1: y + 2.5, zb: h, h: p.crown, st });
        roof += p.crown;
      }
      if (p.lift) {
        // Glass elevator shaft on the front corner of the right face.
        const sx = Math.round(isoX(x + 3, y + 3)) + 1;
        for (let z = 2; z < h - 2; z += 1 / S) {
          writeStatic(sx, isoY(x + 3, y + 3, z) - 1, hex("#1d1a33"), x + y + 6 + 0.002);
          writeStatic(sx + 1, isoY(x + 3, y + 3, z) - 1, hex("#2c2850"), x + y + 6 + 0.002);
        }
        lifts.push({ x: x + 3, y: y + 3, h, sp: 0.25 + hash(x, y) * 0.2, ph: hash(y, x) * 6.3 });
      }
      if (p.antenna) {
        const ax = x + 1.5, ay = y + 1.5;
        const px = Math.round(isoX(ax, ay));
        for (let z = 0; z < p.antenna; z += 1 / S) writeStatic(px, isoY(ax, ay, roof + z), hex("#8a84b0"), ax + ay + 0.02);
        beacons.push([px, Math.round(isoY(ax, ay, roof + p.antenna))]);
      }
      for (let k = 0; k < (p.units ?? 0); k++) {
        const ux = x + 0.5 + hash(x + k, y) * 1.6, uy = y + 0.5 + hash(y + k, x) * 1.6;
        addBox({ x0: ux, y0: uy, x1: ux + 0.8, y1: uy + 0.7, zb: roof, h: 2 + k, st: ST.unit, plain: true });
      }
      if (p.tank) {
        const tx = x + 1.2, ty = y + 0.6;
        addBox({ x0: tx, y0: ty, x1: tx + 0.1, y1: ty + 0.1, zb: roof, h: 3, st: ST.unit, plain: true });
        addBox({ x0: tx + 0.7, y0: ty + 0.7, x1: tx + 0.8, y1: ty + 0.8, zb: roof, h: 3, st: ST.unit, plain: true });
        addBox({ x0: tx - 0.05, y0: ty - 0.05, x1: tx + 0.85, y1: ty + 0.85, zb: roof + 3, h: 5, st: ST.tank, plain: true });
      }
      if (p.helipad) {
        const hx = ROOF_PAD.x, hy = ROOF_PAD.y;
        for (let a = 0; a < Math.PI * 2; a += 0.06) {
          const wx = hx + 1.05 * Math.cos(a), wy = hy + 1.05 * Math.sin(a);
          writeStatic(isoX(wx, wy), isoY(wx, wy, roof), hex("#ffd27a"), wx + wy + 0.01);
        }
        const cx = Math.round(isoX(hx, hy)), cy = Math.round(isoY(hx, hy, roof));
        for (const [dx, dy] of [[-2, -1], [-2, 0], [-2, 1], [-1, 0], [0, 0], [1, 0], [2, -1], [2, 0], [2, 1]]) {
          for (let q = 0; q < S * S; q++) writeStatic(cx + dx * S + (q % S), cy + dy * S + Math.floor(q / S), hex("#f4f1ff"), hx + hy + 0.02);
        }
        padLights.push({ cx: isoX(hx, hy), cy: isoY(hx, hy, roof), z: roof, r: 1.3, d: hx + hy + 1.4 });
      }
    }
    padLights.push({ cx: isoX(PAD.x, PAD.y), cy: isoY(PAD.x, PAD.y), z: 0, r: 1.3, d: PAD.x + PAD.y + 1.4 });
    const units = [...unitMap.values()];

    // Park: round trees and a fountain basin.
    const fountain = { x: 13, y: 21 };
    for (const [tx, ty] of [[12.1, 20.1], [13.9, 20.2], [12.2, 21.9], [14, 22], [13, 19.8]] as const) {
      const bx = Math.round(isoX(tx, ty)), by = Math.round(isoY(tx, ty));
      const d = tx + ty + 0.05;
      for (let q = 1; q <= 2 * S; q++) writeStatic(bx, by - q, hex("#5a3b20"), d);
      for (let dy = -2 * S; dy <= 2 * S; dy++) {
        for (let dx = -2 * S; dx <= 2 * S; dx++) {
          if (dx * dx + dy * dy > 5 * S * S) continue;
          const shade = dx + dy < -S ? "#6fd896" : dx + dy < 0 ? "#4fbf7a" : dx + dy < S ? "#38955f" : "#2e7a50";
          writeStatic(bx + dx, by - 5 * S + dy, hex(shade), d);
        }
      }
    }
    {
      const cx = isoX(fountain.x, fountain.y), cy = isoY(fountain.x, fountain.y);
      for (let a = 0; a < Math.PI * 2; a += 0.06) writeStatic(cx + Math.cos(a) * 4 * S, cy + Math.sin(a) * 2 * S, hex("#cfc8ea"), fountain.x + fountain.y);
      for (let dy = -S; dy <= S; dy++) for (let dx = -3 * S; dx <= 3 * S; dx++) if (dx * dx / (9 * S * S) + (dy * dy) / (S * S) < 1) writeStatic(cx + dx, cy + dy, POOL, fountain.x + fountain.y - 0.01);
    }
    const carStyle = (col: RGB) => ({
      ...ST.unit,
      top: pack(col),
      leftRGB: lerpRGB(col, [20, 10, 40], 0.45),
      rightRGB: lerpRGB(col, [20, 10, 40], 0.25),
      corner: pack(lerpRGB(col, [255, 255, 255], 0.2)),
    });
    // Parking lot: parked cars in two rows.
    for (const [px, py, k] of [[16, 20.1, 0], [17, 20.1, 1], [18, 20.1, 2], [16, 21.9, 3], [18, 21.9, 4], [17, 21.9, 5]] as const) {
      if (k === 5) continue;
      addBox({ x0: px - 0.24, y0: py - 0.4, x1: px + 0.24, y1: py + 0.4, zb: 0, h: 2, st: carStyle(rgb(CAR_COLORS[(k * 3 + 1) % 10])), plain: true });
      addBox({ x0: px - 0.18, y0: py - 0.2, x1: px + 0.18, y1: py + 0.2, zb: 2, h: 1, st: ST.unit, plain: true });
    }

    // ─── Highways: elevated decks on pillars, ramping down onto the ring road ──
    const deckTop = (along: number) => clamp((along - RAMP_FOOT) / 6) * DECK;
    const highwayLights: [number, number][] = [];
    const buildBridge = (alongX: boolean) => {
      const box = (a0: number, a1: number, c0: number, c1: number, zb: number, h: number, st: Style) =>
        addBox(alongX ? { x0: a0, x1: a1, y0: c0, y1: c1, zb, h, st, plain: true } : { x0: c0, x1: c1, y0: a0, y1: a1, zb, h, st, plain: true });
      const c0 = MID - 0.9, c1 = MID + 0.9;
      for (let a = RAMP_FOOT; a < RAMP_FOOT + 6; a += 0.5) {
        const top = deckTop(a + 0.25);
        box(a, a + 0.5, c0, c1, Math.max(0, top - 1.5), Math.min(1.5, top), ST.deck);
      }
      const end = 78;
      box(RAMP_FOOT + 6, end, c0, c1, DECK - 1.5, 1.5, ST.deck);
      box(RAMP_FOOT + 6, end, c0, c0 + 0.2, DECK, 1, ST.wall);
      box(RAMP_FOOT + 6, end, c1 - 0.2, c1, DECK, 1, ST.wall);
      for (let a = G + 2.5; a < end; a += 3.5) box(a - 0.3, a + 0.3, MID - 0.3, MID + 0.3, -SLAB, DECK - 1.5 + SLAB, ST.pillar);
      for (let a = RAMP_FOOT + 0.5; a < end; a += 0.75) for (let da = 0; da < 0.3; da += 0.12) {
        const aa = a + da;
        const z = deckTop(aa);
        const [x, y] = alongX ? [aa, MID] : [MID, aa];
        writeStatic(isoX(x, y), isoY(x, y, z), pack(LINE), x + y + 0.02);
      }
      for (let a = G + 2; a < end; a += 5) {
        const [x, y] = alongX ? [a, c0 + 0.1] : [c0 + 0.1, a];
        const px = Math.round(isoX(x, y)), py = Math.round(isoY(x, y, DECK + 1));
        for (let k = 0; k < 6 * S; k++) writeStatic(px, py - k, hex("#4a4560"), x + y + 0.02);
        writeStatic(px, py - 6 * S, hex("#fff1c2"), x + y + 0.02);
        writeStatic(px + 1, py - 6 * S, hex("#ffd27a"), x + y + 0.02);
        highwayLights.push([px, py - 6 * S]);
      }
    };
    buildBridge(true);
    buildBridge(false);
    for (const [px, py] of highwayLights) glowStatic(px, py + 7 * S, 7, 3.5, LAMP_GLOW, 0.5);

    // ─── Marina slips and the boatyard ─────────────────────────────────────
    const slipX = [19, 21.5, 24, 26.5];
    addBox({ x0: 18, x1: 28, y0: G + 1.2, y1: G + 1.6, zb: -4, h: 1, st: ST.plank, plain: true }); // main walkway
    addBox({ x0: 18, x1: 18.4, y0: G - 0.3, y1: G + 1.2, zb: -3, h: 1, st: ST.plank, plain: true }); // gangway
    for (const fx of slipX) {
      addBox({ x0: fx - 0.15, x1: fx + 0.15, y0: G + 1.6, y1: G + 3.6, zb: -4, h: 1, st: ST.plank, plain: true });
      for (let a = G + 1.8; a < G + 3.6; a += 0.9) addBox({ x0: fx - 0.1, x1: fx + 0.05, y0: a, y1: a + 0.1, zb: -SLAB, h: SLAB - 2, st: ST.plank, plain: true });
      const px = Math.round(isoX(fx, G + 3.6)), py = Math.round(isoY(fx, G + 3.6, -3));
      writeStatic(px, py, hex("#fff1c2"), fx + G + 3.6 + 0.02);
      highwayLights.push([px, py]);
    }
    // Travel lift: four posts and two beams over a boat bay.
    const LIFT = { x: 26.2, y: G - 2 };
    for (const [dx, dy] of [[-0.8, -0.9], [0.8, -0.9], [-0.8, 0.9], [0.8, 0.9]]) {
      addBox({ x0: LIFT.x + dx - 0.1, x1: LIFT.x + dx + 0.1, y0: LIFT.y + dy - 0.1, y1: LIFT.y + dy + 0.1, zb: 0, h: 14, st: ST.steel, plain: true });
    }
    addBox({ x0: LIFT.x - 0.9, x1: LIFT.x + 0.9, y0: LIFT.y - 1, y1: LIFT.y - 0.8, zb: 14, h: 1.5, st: ST.steel, plain: true });
    addBox({ x0: LIFT.x - 0.9, x1: LIFT.x + 0.9, y0: LIFT.y + 0.8, y1: LIFT.y + 1, zb: 14, h: 1.5, st: ST.steel, plain: true });
    // Boat stands for the hulls on the hard.
    const hardBoats = [{ x: 19.6, y: G - 2.1 }, { x: 22.6, y: G - 2.1 }];
    for (const hb of hardBoats) {
      for (const dx of [-0.6, 0.6]) addBox({ x0: hb.x + dx - 0.08, x1: hb.x + dx + 0.08, y0: hb.y - 0.08, y1: hb.y + 0.08, zb: 0, h: 3, st: ST.unit, plain: true });
    }

    // Lighthouse on the front-left corner.
    const LH = { x: 1.8, y: G - 1.8 };
    addBox({ x0: LH.x - 0.5, x1: LH.x + 0.5, y0: LH.y - 0.5, y1: LH.y + 0.5, zb: 0, h: 3, st: ST.unit, plain: true });
    for (let k = 0; k < 5; k++) {
      addBox({ x0: LH.x - 0.35, x1: LH.x + 0.35, y0: LH.y - 0.35, y1: LH.y + 0.35, zb: 3 + k * 4, h: 4, st: k % 2 ? ST.lhRed : ST.lhWhite, plain: true });
    }
    addBox({ x0: LH.x - 0.3, x1: LH.x + 0.3, y0: LH.y - 0.3, y1: LH.y + 0.3, zb: 23, h: 3, st: style({ top: "#ff6a7a", left: "#ffd27a", right: "#fff1c2" }), plain: true });
    const lhLamp: [number, number] = [isoX(LH.x, LH.y), isoY(LH.x, LH.y, 24.5)];

    // Lamp posts along the sidewalks.
    for (const [lx, ly] of LAMPS) {
      const px = Math.round(isoX(lx, ly)), py = Math.round(isoY(lx, ly));
      for (let k = 1; k <= 7 * S; k++) writeStatic(px, py - k, hex("#4a4560"), lx + ly + 0.02);
      for (let j = -1; j <= 2; j++) writeStatic(px + j, py - 8 * S, hex(j === 0 || j === 1 ? "#fff1c2" : "#ffd27a"), lx + ly + 0.02);
      writeStatic(px, py - 8 * S + 1, hex("#ffe9a8"), lx + ly + 0.02);
    }

    // ─── Beach: cafés with seating, umbrellas, lifeguards, volleyball, benches ──
    const seated: { x: number; y: number; skin: number; shirt: number; ph: number }[] = [];
    CAFES.forEach((cf, k) => {
      const { x, y, st } = cf;
      addBox({ x0: x - 0.7, x1: x + 0.7, y0: y - 0.7, y1: y + 0.7, zb: 0, h: 6, st, plain: true });
      // Striped awning along the two visible faces.
      const stripeA = hex(k % 2 ? "#5ff2ff" : "#ff6ec7"), stripeB = hex("#f4f1ff");
      for (let a = -0.7; a <= 0.7; a += 0.125 / S) {
        const n = Math.round((a + 0.7) * 8);
        for (const [ax, ay] of [[x + a, y + 0.8], [x + 0.8, y + a]]) {
          for (let z = 4; z <= 5.01; z += 1 / S) writeStatic(isoX(ax, ay), isoY(ax, ay, z), n % 2 ? stripeA : stripeB, ax + ay + 0.01);
        }
      }
      // Lit counter window and a little neon sign on the roof.
      for (let a = -0.4; a <= 0.4; a += 0.125 / S) {
        const [ax, ay] = cf.front === "left" ? [x + a, y + 0.7] : [x + 0.7, y + a];
        for (let z = 2; z <= 3.01; z += 1 / S) writeStatic(isoX(ax, ay), isoY(ax, ay, z), hex(z < 2.5 ? "#ffd27a" : "#ffe9a8"), ax + ay + 0.005);
      }
      const sx = Math.round(isoX(x, y)), sy = Math.round(isoY(x, y, 6));
      for (let j = -2 * S; j <= 2 * S; j++) for (let q = 0; q < S; q++) writeStatic(sx + j, sy - 2 * S - q, hex(k % 2 ? "#5ff2ff" : "#ff6ec7"), x + y + 1);
      glowStatic(sx, sy - 2 * S, 6, 3, k % 2 ? [95, 242, 255] : [255, 110, 199], 0.35);
      // Seating area toward the water: tables, chairs, people, string lights.
      const tables: [number, number][] = cf.front === "left"
        ? [[x - 0.9, y + 1.3], [x, y + 1.6], [x + 0.9, y + 1.3]]
        : [[x + 1.3, y - 0.9], [x + 1.6, y], [x + 1.3, y + 0.9]];
      tables.forEach(([tx, ty], j) => {
        const px = Math.round(isoX(tx, ty)), py = Math.round(isoY(tx, ty));
        const d = tx + ty + 0.02;
        writeStatic(px, py - 1, hex("#4a3a30"), d);
        writeStatic(px - 1, py - 2, hex("#e8dccc"), d);
        writeStatic(px, py - 2, hex("#e8dccc"), d);
        writeStatic(px + 1, py - 2, hex("#e8dccc"), d);
        for (let q = 3; q <= 4; q++) writeStatic(px, py - q, hex("#cfc8ea"), d);
        for (let q = -2; q <= 2; q++) writeStatic(px + q, py - 5, hex(UMBRELLAS[(k + j) % 5][q % 2 ? 1 : 0]), d);
        for (const side of [-2, 2]) {
          writeStatic(px + side, py - 1, hex("#6a4a3a"), d);
          if (hash(k * 3 + j, side) < 0.75) seated.push({ x: px + side, y: py - 2, skin: hex(SKINS[(k + j + side + 9) % 5]), shirt: hex(SHIRTS[(k * 2 + j + side + 8) % 8]), ph: hash(j, k) * 6.3 });
        }
      });
      const poleA: [number, number] = cf.front === "left" ? [x - 1.6, y + 2.1] : [x + 2.1, y - 1.6];
      const poleB: [number, number] = cf.front === "left" ? [x + 1.6, y + 2.1] : [x + 2.1, y + 1.6];
      const roofCorner: [number, number] = [x + 0.7, y + 0.7];
      for (const pole of [poleA, poleB]) {
        const px = Math.round(isoX(pole[0], pole[1])), py = Math.round(isoY(pole[0], pole[1]));
        for (let q = 1; q <= 6 * S; q++) writeStatic(px, py - q, hex("#4a4560"), pole[0] + pole[1] + 0.02);
        // Sagging string of bulbs from the café roof to each pole.
        const [ax, ay] = [isoX(roofCorner[0], roofCorner[1]), isoY(roofCorner[0], roofCorner[1], 6)];
        for (let s = 1; s < 20; s++) {
          const p = s / 20;
          const bx = ax + (px - ax) * p, by = ay + (py - 6 * S - ay) * p + Math.sin(p * Math.PI) * 2 * S;
          writeStatic(bx, by, hex("#3a3550"), pole[0] + pole[1] + 0.49);
          if (s % 3 === 0) {
            writeStatic(bx, by, hex("#fff1c2"), pole[0] + pole[1] + 0.5);
            glowStatic(bx, by + 2, 3, 2, LAMP_GLOW, 0.35);
          }
        }
      }
    });
    // Umbrellas, towels and sunbathers along the sand.
    const beachSpots: [number, number][] = [];
    for (let a = 3; a < G - 3; a += 2.2) beachSpots.push([a, 1.6], [1.6, a], [a, 2.5], [2.5, a + 1.1]);
    for (let a = 3; a < G - 2; a += 2.4) beachSpots.push([a, G - 1.6], [G - 1.6, a]);
    beachSpots.forEach(([bx0, by0], k) => {
      if (busyBeach(bx0, by0)) return;
      const px = Math.round(isoX(bx0, by0)), py = Math.round(isoY(bx0, by0));
      const d = bx0 + by0 + 0.03;
      const [c1, c2] = UMBRELLAS[k % UMBRELLAS.length];
      for (let j = 1; j <= 3; j++) writeStatic(px, py - j, hex("#e8e0f0"), d);
      for (let j = -2; j <= 2; j++) writeStatic(px + j, py - 4, hex(j % 2 ? c2 : c1), d);
      for (let j = -1; j <= 1; j++) writeStatic(px + j, py - 5, hex(c1), d);
      const tc = hex(UMBRELLAS[(k + 2) % UMBRELLAS.length][0]);
      for (let j = 2; j <= 4; j++) writeStatic(px + j, py + 1, tc, d);
      if (k % 2 === 0) {
        writeStatic(px + 2, py, hex(SKINS[k % SKINS.length]), d + 0.01);
        writeStatic(px + 3, py, hex(SHIRTS[k % SHIRTS.length]), d + 0.01);
        writeStatic(px + 4, py, hex(SKINS[k % SKINS.length]), d + 0.01);
      }
    });
    // Lifeguard towers.
    for (const [gx, gy] of [[1.4, 9], [9, 1.4], [1.4, 20]] as const) {
      for (const [dx, dy] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
        addBox({ x0: gx + dx - 0.05, x1: gx + dx + 0.05, y0: gy + dy - 0.05, y1: gy + dy + 0.05, zb: 0, h: 5, st: ST.plank, plain: true });
      }
      addBox({ x0: gx - 0.4, x1: gx + 0.4, y0: gy - 0.4, y1: gy + 0.4, zb: 5, h: 3, st: ST.guard, plain: true });
    }
    // Volleyball net.
    {
      const [ax, ay, bx, by] = [2.2, 12.5, 2.2, 14.5];
      for (const [vx, vy] of [[ax, ay], [bx, by]]) {
        const px = Math.round(isoX(vx, vy)), py = Math.round(isoY(vx, vy));
        for (let q = 1; q <= 6 * S; q++) writeStatic(px, py - q, hex("#f4f1ff"), vx + vy + 0.02);
      }
      line(isoX(ax, ay), isoY(ax, ay, 6), isoX(bx, by), isoY(bx, by, 6), (x, y) => writeStatic(x, y, hex("#e8e0f0"), ax + ay + 1));
      line(isoX(ax, ay), isoY(ax, ay, 4), isoX(bx, by), isoY(bx, by, 4), (x, y) => writeStatic(x, y, hex("#9f97c7"), ax + ay + 1));
    }
    // Benches on the promenade, facing the water.
    for (let a = 4; a < G - 4; a += 3) {
      for (const [bx, by] of [[a, 3.5], [3.5, a], [a, G - 3.5], [G - 3.5, a]] as const) {
        if (busyBeach(bx, by) || nearRamp(bx, by)) continue;
        const px = Math.round(isoX(bx, by)), py = Math.round(isoY(bx, by));
        for (let j = -1; j <= 1; j++) writeStatic(px + j, py - 1, hex("#8a5a3a"), bx + by + 0.01);
        writeStatic(px - 1, py, hex("#4a3a30"), bx + by + 0.01);
        writeStatic(px + 1, py, hex("#4a3a30"), bx + by + 0.01);
      }
    }

    // ─── Moving things ─────────────────────────────────────────────────────
    const palms: { x: number; y: number; lean: number; ph: number }[] = [];
    for (let t = 2.5; t <= G - 2; t += 2.5) {
      for (const [x, y] of [[t, 2.9], [t, G - 2.9], [2.9, t], [G - 2.9, t], [t + 1.2, 3.9], [3.9, t + 1.2], [t + 1.2, G - 3.9], [G - 3.9, t + 1.2]] as const) {
        if (busyBeach(x, y) || nearRamp(x, y)) continue;
        palms.push({ x, y, lean: rand() < 0.5 ? -1 : 1, ph: rand() * 6.3 });
      }
    }
    for (const t1 of GAPS) for (const t2 of GAPS) if (!(t1 === 15 && t2 === 15)) palms.push({ x: t1, y: t2, lean: 1, ph: rand() * 6.3 });

    type Car = { kind: "ring" | "hwyA" | "hwyB"; lane: number; dir: number; p: number; speed: number; color: RGB; police: boolean };
    const cars: Car[] = [];
    for (let k = 0; k < 7; k++) cars.push({ kind: "ring", lane: R_GRASS + 0.5, dir: 1, p: (k / 7) * 82 + rand() * 4, speed: 2.2, color: rgb(CAR_COLORS[k]), police: k === 2 });
    for (let k = 0; k < 6; k++) cars.push({ kind: "ring", lane: R_ROAD - 0.5, dir: -1, p: (k / 6) * 74 + rand() * 4, speed: 1.8, color: rgb(CAR_COLORS[(k + 5) % 10]), police: false });
    for (const kind of ["hwyA", "hwyB"] as const) {
      for (let k = 0; k < 4; k++) cars.push({ kind, lane: 1, dir: 1, p: k * 11 + rand() * 3, speed: 3.2, color: rgb(CAR_COLORS[(k * 3) % 10]), police: false });
      for (let k = 0; k < 4; k++) cars.push({ kind, lane: -1, dir: -1, p: k * 11 + rand() * 3, speed: 3, color: rgb(CAR_COLORS[(k * 3 + 4) % 10]), police: false });
    }

    const people: { L: number; p: number; speed: number; shirt: number; skin: number; hair: number }[] = [];
    for (let k = 0; k < 34; k++) {
      const L = k < 14 ? R_WALK - 0.65 : k < 24 ? 3.7 : 1.6 + rand() * 0.8;
      people.push({
        L, p: rand() * 90,
        speed: (0.35 + rand() * 0.35) * (rand() < 0.5 ? -1 : 1),
        shirt: hex(SHIRTS[k % SHIRTS.length]),
        skin: hex(SKINS[k % SKINS.length]),
        hair: hex(rand() < 0.5 ? "#2a1a1a" : "#e8c06a"),
      });
    }
    const swimmers = Array.from({ length: 10 }, (_, k) => ({ p: rand() * 110, sp: (rand() - 0.5) * 0.3, skin: hex(SKINS[k % 5]), ph: rand() * 6.3 }));

    const boats = [
      { from: [-3.2, -4], to: [-3.2, 34], speed: 0.7, off: 0, kind: "super" },
      { from: [34, -3], to: [-4, -3], speed: 0.9, off: 12, kind: "yacht" },
      { from: [-8, G + 7], to: [17, G + 7], speed: 0.7, off: 4, kind: "super" },
      { from: [G + 6, -4], to: [G + 6, G + 2], speed: 1.6, off: 8, kind: "speed" },
      { from: [G + 4, G + 9], to: [-4, G + 9], speed: 2.2, off: 20, kind: "speed" },
      { from: [G + 11, 2], to: [G + 11, 40], speed: 1.9, off: 2, kind: "speed" },
    ] as const;
    const docked = slipX.slice(0, 3).map((fx, k) => ({ x: fx + 1.25, y: G + 2.7, kind: (k === 1 ? "yacht" : "speed") as BoatKind }));
    const buoys = [[G + 2, 4, 0], [G + 2.5, 26, 1], [-1.5, 8, 0], [-1.5, 22, 1], [4, G + 8, 1], [27, G + 6, 0]] as const;

    // Helicopters: a patrol chopper sweeping its searchlight, and two that
    // take off from and land on their pads on a loop.
    const patrol = { cx: 15, cy: 15, r: 14, z: 74, w: 0.2, spot: { x: 15, y: 15 } };
    const shuttles = [
      { pad: { x: ROOF_PAD.x, y: ROOF_PAD.y, z: ROOF_PAD.z }, R: 9, period: 26, off: 0, dir: 1 },
      { pad: { x: PAD.x, y: PAD.y, z: 0 }, R: 10, period: 28, off: 13, dir: 1 },
    ];
    const gulls = Array.from({ length: 10 }, () => ({ x: rand() * W, y: (18 + rand() * 50) * S, sp: (6 + rand() * 8) * S, ph: rand() * 6.3 }));

    let flickerAt = 0;
    const flickers: { u: Unit; until: number }[] = [];
    const frand = rng(99);

    type Cone = { x: number; y: number; z: number; dx: number; dy: number; d: number };
    const drawCar = (x: number, y: number, dx: number, dy: number, z: number, color: RGB, police: boolean, t: number, cones: Cone[]) => {
      const alongX = dx !== 0;
      const hl = 0.42, hw = 0.24;
      const body: Box = {
        x0: x - (alongX ? hl : hw), x1: x + (alongX ? hl : hw),
        y0: y - (alongX ? hw : hl), y1: y + (alongX ? hw : hl),
        zb: z, h: 2, id: 0, plain: true,
        st: police ? { ...ST.unit, top: hex("#f4f1ff"), leftRGB: [29, 29, 46], rightRGB: [40, 40, 62], corner: hex("#3c3c5a") } : carStyle(color),
      };
      rasterBox(body, put);
      rasterBox({
        ...body,
        x0: body.x0 + (alongX ? 0.14 : 0.06), x1: body.x1 - (alongX ? 0.14 : 0.06),
        y0: body.y0 + (alongX ? 0.06 : 0.14), y1: body.y1 - (alongX ? 0.06 : 0.14),
        zb: z + 2, h: 1,
        st: { ...body.st, top: hex("#2a2647"), leftRGB: rgb("#1d1a33"), rightRGB: rgb("#3a3560"), corner: hex("#4a4575") },
      }, put);
      const d = x + y + 0.3;
      const px = (wx: number, wy: number, wz: number, col: number) => put(isoX(wx, wy), isoY(wx, wy, wz), col, d + 0.2);
      const ox = -dy * 0.14, oy = dx * 0.14;
      px(x + dx * hl + ox, y + dy * hl + oy, z + 1, hex("#fff4c8"));
      px(x + dx * hl - ox, y + dy * hl - oy, z + 1, hex("#fff4c8"));
      px(x - dx * hl + ox, y - dy * hl + oy, z + 1, hex("#ff3355"));
      px(x - dx * hl - ox, y - dy * hl - oy, z + 1, hex("#ff3355"));
      if (police) px(x, y, z + 4, hex(Math.floor(t * 8) % 2 ? "#ff3355" : "#3b6bff"));
      cones.push({ x, y, z, dx, dy, d });
    };

    // A boat built from isometric boxes along its heading (dx, dy), bow forward.
    const drawBoat = (kind: BoatKind, x: number, y: number, dx: number, dy: number, zb: number, t: number, moving: boolean) => {
      const ax = dx !== 0;
      const part = (off: number, len: number, wid: number, z: number, h: number, st: Style) => {
        const cx = x + dx * off, cy = y + dy * off;
        rasterBox({
          x0: cx - (ax ? len : wid) / 2, x1: cx + (ax ? len : wid) / 2,
          y0: cy - (ax ? wid : len) / 2, y1: cy + (ax ? wid : len) / 2,
          zb: z, h, st, id: 0, plain: true,
        }, put);
      };
      const at = (off: number, side: number, z: number): [number, number] => {
        const wx = x + dx * off - dy * side, wy = y + dy * off + dx * side;
        return [isoX(wx, wy), isoY(wx, wy, z)];
      };
      const d = x + y;
      const L = kind === "super" ? 5 : kind === "yacht" ? 3.2 : 1.6;
      const Wd = kind === "super" ? 1.2 : kind === "yacht" ? 0.9 : 0.55;
      // Wake: a V of foam opening behind the stern, plus a churned centre line.
      if (moving) {
        const n = Math.round(L * 7);
        for (let k = 1; k <= n; k++) {
          const back = L / 2 + k * 0.16;
          const spread = Wd / 2 + k * 0.07;
          const fade = 1 - k / (n + 1);
          for (const side of [-1, 1, 0]) {
            const [px, py] = at(-back, side * (side ? spread : 0) + Math.sin(t * 6 + k) * 0.05, -SLAB);
            const i = Math.round(py) * W + Math.round(px);
            if (i < 0 || i >= N || dep[i] !== EMPTY) continue;
            mixPx(i, [232, 222, 255], (side ? 0.7 : 0.45) * fade);
            if (side && i + 1 < N && dep[i + 1] === EMPTY) mixPx(i + 1, [200, 180, 255], 0.4 * fade);
          }
        }
        // Bow spray.
        for (const side of [-1, 1]) {
          const [px, py] = at(L / 2 + 0.6, side * 0.25, -SLAB);
          if (Math.floor(t * 10 + side) % 2) put(px, py, hex("#ffffff"), d + 2);
        }
        const [gx, gy] = at(0, 0, -SLAB);
        glow(gx, gy + 2 * S, L * 2.4, L * 0.7, [255, 226, 180], kind === "speed" ? 0.15 : 0.32);
      }
      if (kind === "speed") {
        part(0, L, Wd, zb, 1.4, ST.speedHull);
        part(L / 2 + 0.2, 0.4, Wd * 0.55, zb, 1.4, ST.speedHull);
        part(0.05, L * 0.55, Wd * 0.9, zb + 1.4, 0.3, ST.hull);
        part(0.15, 0.3, Wd * 0.8, zb + 1.7, 0.9, ST.tint);
        const [px, py] = at(-0.25, 0, zb + 2.6);
        put(px, py, hex("#f1c7a5"), d + 1);
        put(px, py + 1, hex("#ff6ec7"), d + 1);
        const [lx, ly] = at(L / 2 + 0.3, 0, zb + 1.6);
        put(lx, ly, hex("#fff4c8"), d + 1);
        return;
      }
      // Hull, stripe, tapered bow.
      part(0, L, Wd, zb, 2.6, ST.hull);
      part(0, L + 0.02, Wd + 0.02, zb + 0.5, 0.55, ST.stripe);
      part(L / 2 + 0.3, 0.6, Wd * 0.62, zb, 2.6, ST.hull);
      part(L / 2 + 0.75, 0.3, Wd * 0.3, zb + 0.7, 1.9, ST.hull);
      // Teak main deck with a lit cabin band, then the glass bridge deck.
      part(-0.2, L * 0.64, Wd * 0.82, zb + 2.6, 2.8, ST.teak);
      part(-0.2, L * 0.64 + 0.02, Wd * 0.82 + 0.02, zb + 3.4, 1.1, ST.band);
      part(-0.45, L * 0.38, Wd * 0.62, zb + 5.4, 2.2, ST.hull);
      part(-0.45, L * 0.38 + 0.02, Wd * 0.62 + 0.02, zb + 6, 0.9, ST.tint);
      if (kind === "super") {
        part(-0.7, L * 0.2, Wd * 0.45, zb + 7.6, 1.6, ST.hull);
        part(-L / 2 + 0.55, 0.8, Wd * 0.55, zb + 2.6, 0.3, ST.pool);
      }
      // Radar mast with a turning scanner, nav lights, people on deck.
      const mz = zb + (kind === "super" ? 9.2 : 7.6);
      const [mx, my] = at(-0.5, 0, mz);
      for (let k = 0; k < 4 * S; k++) put(mx, my - k, hex("#cfc8ea"), d + 1.5);
      const sweep = Math.round(Math.cos(t * 4) * 2 * S);
      for (let k = -Math.abs(sweep); k <= Math.abs(sweep); k++) put(mx + k, my - 4 * S, hex("#f4f1ff"), d + 1.5);
      put(mx, my - 4 * S - 1, hex(Math.floor(t * 2) % 2 ? "#ff3355" : "#5a1020"), d + 1.5);
      const [bxl, byl] = at(L / 2 + 0.4, -Wd * 0.3, zb + 2.6);
      const [bxr, byr] = at(L / 2 + 0.4, Wd * 0.3, zb + 2.6);
      put(bxl, byl, hex("#ff3355"), d + 1.5);
      put(bxr, byr, hex("#3dff8a"), d + 1.5);
      const [sxp, syp] = at(-L / 2 + 0.2, 0, zb + 2.6);
      put(sxp, syp, hex("#ffffff"), d + 1.5);
      for (let k = 0; k < (kind === "super" ? 4 : 2); k++) {
        const off = -L / 2 + 0.4 + k * 0.45;
        const side = (k % 2 ? 1 : -1) * Wd * 0.2;
        const [ppx, ppy] = at(off, side, zb + 2.9);
        const bob = Math.sin(t * 2 + k) > 0.6 ? 1 : 0;
        put(ppx, ppy - 2 - bob, hex(SKINS[k % 5]), d + 1.4);
        put(ppx, ppy - 1, hex(SHIRTS[(k + 3) % 8]), d + 1.4);
        put(ppx, ppy, hex(SHIRTS[(k + 3) % 8]), d + 1.4);
      }
      const [cx, cy] = at(-0.2, 0, zb + 4);
      glow(cx, cy, L * 2, L * 0.9, [255, 210, 122], 0.16);
    };

    const drawHeli = (sx: number, sy: number, dir: number, d: number, t: number, rotor: "off" | "slow" | "fast") => {
      const P = (dx: number, dy: number, col: number) => put(sx + dx * dir, sy + dy, col, d);
      const body = hex("#1b1830"), hi = hex("#3a3557"), skid = hex("#6a6588");
      if (rotor === "off") {
        for (let k = -8; k <= 8; k++) put(sx + k, sy - 4, hex("#5a5578"), d);
      } else {
        const L = rotor === "fast" ? (Math.floor(t * 30) % 2 ? 8 : 3) : (Math.floor(t * 6) % 2 ? 8 : 5);
        for (let k = -L; k <= L; k++) {
          const i = (sy - 4) * W + (sx + k);
          if (sy - 4 >= 0 && sx + k >= 0 && sx + k < W && d >= dep[i]) mixPx(i, [220, 214, 240], 0.7);
        }
      }
      P(0, -3, body);
      for (let k = -3; k <= 2; k++) { P(k, -2, hi); P(k, -1, body); P(k, 0, body); }
      P(2, -1, hex("#8fe9ff"));
      P(2, 0, hex("#8fe9ff"));
      for (let k = 4; k <= 9; k++) P(-k, -1, body);
      P(-9, -2, body);
      P(-9, -3, body);
      P(-10, -2, hex(rotor === "off" ? "#4a4570" : Math.floor(t * 20) % 2 ? "#cfc8ea" : "#4a4570"));
      P(-2, 1, skid);
      P(1, 1, skid);
      for (let k = -3; k <= 2; k++) P(k, 2, skid);
      if (Math.sin(t * 6) > 0.6) P(-9, -4, hex("#ff2a4a"));
      if (rotor !== "off" && Math.sin(t * 9 + 1) > 0.85) P(0, 1, hex("#ffffff"));
    };

    const draw = (t: number, dt: number) => {
      for (let i = 0; i < N; i++) {
        const c = sceneCol[i];
        buf[i] = c !== 0 ? c : sky[i];
        dep[i] = sceneDep[i];
      }

      for (const s of stars) mixPx(s.i, [255, 240, 255], 0.25 + (0.5 + 0.5 * Math.sin(t * s.sp + s.ph)) * 0.75);

      // A plane crossing high up, and gulls.
      {
        const px = Math.round(((t * 9 * S) % (W + 40)) - 20), py = 13 * S;
        for (let k = -2; k <= 2; k++) put(px + k, py, hex("#cfc8ea"), 999);
        put(px, py - 1, hex("#cfc8ea"), 999);
        put(px - 2, py - 1, hex("#cfc8ea"), 999);
        if (Math.floor(t * 2) % 2) put(px + 3, py, hex("#ff3355"), 999);
        if (Math.floor(t * 3 + 1) % 3 === 0) put(px - 3, py, hex("#ffffff"), 999);
        for (let k = 1; k < 24; k++) {
          const x = px - 3 - k;
          if (x >= 0 && x < W && dep[py * W + x] === EMPTY) mixPx(py * W + x, [255, 220, 240], 0.25 * (1 - k / 24));
        }
      }
      for (const g of gulls) {
        const x = Math.round(((g.x + t * g.sp) % (W + 20)) - 10), y = Math.round(g.y + Math.sin(t * 1.3 + g.ph) * 3);
        const up = Math.floor(t * 5 + g.ph) % 2;
        const col = hex("#f4e6ff");
        put(x, y, col, 999);
        put(x - 1, y - up, col, 999);
        put(x + 1, y - up, col, 999);
        if (up) { put(x - 2, y - 1, col, 999); put(x + 2, y - 1, col, 999); }
      }

      // Water shimmer, waterline foam, and waves lapping the shallows.
      for (let k = 0; k < 320; k++) {
        const y = HORIZON + 2 + Math.floor(hash(k, 1) ** 1.6 * (H - HORIZON - 2));
        const sp = (hash(k, 2) - 0.5) * 6;
        const x0 = (((hash(k, 3) * W + sp * t) % W) + W) % W;
        const b = 0.5 + 0.5 * Math.sin(t * 2 + k);
        if (b < 0.35) continue;
        const nearSun = Math.abs(x0 - SUN_X) < (28 - ((y - HORIZON) / S) * 0.4) * S;
        const col: RGB = nearSun ? [255, 176, 138] : y < HORIZON + 30 * S ? [196, 104, 170] : [110, 84, 190];
        const len = (2 + Math.floor(hash(k, 4) * 5)) * S;
        for (let j = 0; j < len; j++) {
          const i = y * W + (Math.floor(x0 + j) % W);
          if (dep[i] === EMPTY) mixPx(i, col, 0.55 * b);
        }
      }
      for (const f of foam) {
        if (f.i >= N || dep[f.i] !== EMPTY) continue;
        if (hash(f.k, Math.floor(t * 3 + f.k * 0.05)) < 0.45) mixPx(f.i, [244, 230, 255], 0.75);
        if (f.i + W < N && hash(f.k + 3, Math.floor(t * 2)) < 0.25) mixPx(f.i + W, [200, 170, 255], 0.35);
      }
      for (const s of shore) {
        if (dep[s.i] > s.d + 0.001) continue; // hidden behind something
        const wave = 0.5 + 0.22 * Math.sin(t * 1.4 + s.a * 0.7);
        if (Math.abs(s.r - wave) < 0.07) mixPx(s.i, [240, 250, 255], 0.75);
        else if (s.r < wave) mixPx(s.i, [90, 190, 220], 0.35);
      }

      // Swimmers bobbing in the shallows.
      for (const sw of swimmers) {
        const q = loopPoint(0.25, sw.p + t * sw.sp);
        if (busyBeach(q.x + (q.x > G / 2 ? -1 : 1), q.y + (q.y > G / 2 ? -1 : 1))) continue;
        const px = Math.round(isoX(q.x, q.y)), py = Math.round(isoY(q.x, q.y)) + (Math.sin(t * 2.5 + sw.ph) > 0 ? 0 : 1);
        put(px, py - 1, sw.skin, q.x + q.y + 0.1);
        put(px, py - 2, hex("#2a1a1a"), q.x + q.y + 0.1);
        if (Math.sin(t * 3 + sw.ph) > 0.5) { put(px - 1, py, hex("#e0f6ff"), q.x + q.y + 0.1); put(px + 1, py, hex("#e0f6ff"), q.x + q.y + 0.1); }
      }

      // Buoys.
      buoys.forEach(([bx, by, red], k) => {
        const px = Math.round(isoX(bx, by)), py = Math.round(isoY(bx, by, -SLAB)) + (Math.floor(t * 1.5 + k) % 2);
        put(px, py, hex("#f4f1ff"), bx + by);
        put(px, py - 1, hex(red ? "#ff3355" : "#3dff8a"), bx + by);
        if (Math.sin(t * 3 + k) > 0.3) glow(px, py - 1, 3, 2, red ? [255, 60, 90] : [60, 255, 140], 0.45);
      });

      // Boats: real isometric hulls that point where they travel, with V wakes.
      for (const bt of boats) {
        const [fx, fy] = bt.from, [tx, ty] = bt.to;
        const len = Math.hypot(tx - fx, ty - fy);
        const p = ((t * bt.speed + bt.off) % (len + 12)) / len;
        if (p > 1) continue;
        const x = fx + (tx - fx) * p, y = fy + (ty - fy) * p;
        if (isoY(x, y, -SLAB) <= HORIZON + 2 * S) continue;
        const dx = Math.sign(tx - fx), dy = Math.sign(ty - fy);
        drawBoat(bt.kind, x, y, dx, dy, -SLAB + Math.sin(t * 1.6 + bt.off) * 0.25, t, true);
      }
      docked.forEach((b, k) => drawBoat(b.kind, b.x, b.y, 0, 1, -SLAB + (Math.floor(t * 0.8 + k) % 2) * 0.25, t, false));
      // Boatyard: hulls up on stands, and one riding the travel lift.
      hardBoats.forEach((hb) => drawBoat("yacht", hb.x, hb.y, 1, 0, 3, t, false));
      {
        const z = 2 + 7 * (0.5 - 0.5 * Math.cos(t * 0.5));
        const topY = Math.round(isoY(LIFT.x, LIFT.y, 14));
        for (const wy of [LIFT.y - 0.5, LIFT.y + 0.5]) {
          const sx = Math.round(isoX(LIFT.x, wy)), by = Math.round(isoY(LIFT.x, wy, z + 2));
          for (let yy = topY; yy < by; yy++) put(sx, yy, hex("#3a3550"), LIFT.x + wy + 0.6);
        }
        drawBoat("speed", LIFT.x, LIFT.y, 0, 1, z, t, false);
      }

      // Ferris wheel on the back-right beach.
      {
        const wx = G - 3.6, wy = 2.4, d = wx + wy;
        const bx = isoX(wx, wy), by = isoY(wx, wy);
        const cx = bx, cy = by - 17 * S, R = 12 * S;
        line(cx, cy, bx - 6 * S, by, (x, y) => put(x, y, hex("#8c84b3"), d - 0.01));
        line(cx, cy, bx + 6 * S, by, (x, y) => put(x, y, hex("#8c84b3"), d - 0.01));
        const rot = t * 0.35;
        for (let a = 0; a < Math.PI * 2; a += 0.03) put(cx + Math.cos(a) * R, cy + Math.sin(a) * R, hex("#5a4f88"), d);
        for (let k = 0; k < 16; k++) {
          const a = rot + (k / 16) * Math.PI * 2;
          const ex = cx + Math.cos(a) * R, ey = cy + Math.sin(a) * R;
          if (k % 2 === 0) line(cx, cy, ex, ey, (x, y) => put(x, y, hex("#463d70"), d - 0.005));
          const chase = (Math.floor(t * 6) + k) % 16 < 5;
          const col = hex(chase ? "#fff3c4" : ["#ff6ec7", "#5ff2ff", "#ffd166", "#9dff7a"][k % 4]);
          put(ex, ey, col, d + 0.01);
          put(ex + 1, ey, col, d + 0.01);
          put(ex, ey + 1, col, d + 0.01);
          put(ex + 1, ey + 1, col, d + 0.01);
        }
        put(cx, cy, hex("#fff3c4"), d + 0.02);
      }

      // Fountain jets.
      {
        const cx = Math.round(isoX(fountain.x, fountain.y)), cy = Math.round(isoY(fountain.x, fountain.y));
        const d = fountain.x + fountain.y + 0.05;
        const hgt = Math.round((4 + Math.sin(t * 3) * 1.5) * S);
        for (let k = 1; k <= hgt; k++) put(cx, cy - k, hex(k === hgt ? "#ffffff" : "#9ff0ff"), d);
        for (const s of [-1, 1]) {
          const ph = (t * 2 + (s > 0 ? 0.5 : 0)) % 1;
          put(cx + s * Math.round(1 + ph * 2), cy - hgt + Math.round(ph * (hgt + 1)), hex("#bff6ff"), d);
        }
      }

      // Palms.
      for (const pm of palms) {
        const bx = Math.round(isoX(pm.x, pm.y)), by = Math.round(isoY(pm.x, pm.y));
        const d = pm.x + pm.y + 0.05;
        let tx = bx, ty = by;
        for (let k = 0; k < 11; k++) {
          tx = bx + Math.round((pm.lean * k * k) / 60);
          ty = by - k;
          put(tx, ty, hex(k % 3 === 0 ? "#6e5238" : "#8a6a4a"), d);
        }
        const sway = Math.sin(t * 1.6 + pm.ph);
        const frond = (pts: [number, number][], mirror: number) => {
          pts.forEach(([dx, dy], k) => {
            const sx = k >= 2 ? Math.round(sway * 0.8) : 0;
            put(tx + dx * mirror + sx, ty + dy, hex(k >= pts.length - 1 ? "#2a7a4a" : "#3fae6a"), d);
          });
        };
        for (const m of [1, -1]) {
          frond([[1, 0], [2, 0], [3, 1], [4, 2]], m);
          frond([[1, -1], [2, -2], [3, -2]], m);
          frond([[1, 1], [1, 2], [2, 3]], m);
        }
        put(tx, ty - 1, hex("#3fae6a"), d);
        put(tx, ty + 1, hex("#5a3b20"), d);
      }

      // People walking, and people seated at the cafés (they shift now and then).
      for (const pp of people) {
        const q = loopPoint(pp.L, pp.p + t * pp.speed);
        if (pp.L < R_SAND && busyBeach(q.x, q.y)) continue;
        if (nearRamp(q.x, q.y) && pp.L < R_GRASS) continue;
        const px = Math.round(isoX(q.x, q.y)), py = Math.round(isoY(q.x, q.y));
        const d = q.x + q.y + 0.04;
        const step = Math.floor(t * 6 + pp.p) % 2;
        put(px, py - 6, pp.hair, d);
        put(px, py - 5, pp.skin, d);
        put(px, py - 4, pp.shirt, d);
        put(px + 1, py - 4, pp.shirt, d);
        put(px, py - 3, pp.shirt, d);
        put(px + 1, py - 3, pp.shirt, d);
        put(px + (step ? 0 : 1), py - 2, hex("#2b2445"), d);
        put(px + (step ? 1 : 0), py - 1, hex("#2b2445"), d);
      }
      for (const s of seated) {
        const lean = Math.sin(t * 0.8 + s.ph) > 0.7 ? 1 : 0;
        put(s.x, s.y - 2 - lean, s.skin, 999 - 900);
        put(s.x, s.y - 1, s.shirt, 99);
        put(s.x, s.y, s.shirt, 99);
      }

      // Cars on the ring road and the highways, then their headlight cones.
      const cones: Cone[] = [];
      for (const car of cars) {
        if (car.kind === "ring") {
          const q = loopPoint(car.lane, car.p + t * car.speed * car.dir);
          drawCar(q.x, q.y, q.dx * car.dir, q.dy * car.dir, 0, car.color, car.police, t, cones);
        } else {
          // Highway: along runs from the ramp foot out past the canvas edge.
          const from = RAMP_FOOT + 0.5, span = 48;
          const a0 = (((car.p + t * car.speed) % span) + span) % span;
          const along = car.dir > 0 ? from + a0 : from + span - a0;
          const z = deckTop(along);
          // Keep right: outbound on one side of the centre line, inbound on the other.
          const off = car.kind === "hwyA" ? -0.45 * car.lane : 0.45 * car.lane;
          if (car.kind === "hwyA") drawCar(along, MID + off, car.dir, 0, z, car.color, false, t, cones);
          else drawCar(MID + off, along, 0, car.dir, z, car.color, false, t, cones);
        }
      }
      for (const c of cones) {
        for (let k = 1; k <= 5; k++) {
          const wx = c.x + c.dx * (0.45 + k * 0.24), wy = c.y + c.dy * (0.45 + k * 0.24);
          glow(isoX(wx, wy), isoY(wx, wy, c.z), 1.4 + k * 0.7, 0.8 + k * 0.35, [255, 236, 180], 0.42 * (1 - k / 6), c.d + 1.2);
        }
      }

      // Glass elevators riding up and down.
      for (const lf of lifts) {
        const z = 3 + (lf.h - 9) * (0.5 - 0.5 * Math.cos(t * lf.sp + lf.ph));
        const sx = Math.round(isoX(lf.x, lf.y)) + 1, sy = Math.round(isoY(lf.x, lf.y, z));
        const d = lf.x + lf.y + 0.01;
        for (let k = 0; k < 3; k++) { put(sx, sy - k - 1, hex("#fff1c2"), d); put(sx + 1, sy - k - 1, hex("#ffd27a"), d); }
        glow(sx + 0.5, sy - 2, 3, 3, [255, 220, 150], 0.3);
      }

      // Window flicker, neon signs, beacons.
      if (t > flickerAt && units.length) {
        flickerAt = t + 0.08;
        flickers.push({ u: units[(frand() * units.length) | 0], until: t + 0.4 + frand() * 2.5 });
      }
      for (let k = flickers.length - 1; k >= 0; k--) {
        const f = flickers[k];
        if (t > f.until) { flickers.splice(k, 1); continue; }
        const col = f.u.on ? f.u.dark : f.u.lit;
        for (const i of f.u.idx) if (dep[i] <= f.u.depth + 0.001) buf[i] = col;
      }
      signs.forEach((sg, k) => {
        if (hash(Math.floor(t * 8), k * 7.7) < 0.06) {
          for (const i of sg.idx) mixPx(i, [42, 16, 48], 0.75);
          return;
        }
        const hum = 0.25 + 0.15 * Math.sin(t * 9 + k);
        for (const i of sg.idx) mixPx(i, [255, 255, 255], hum);
        glow(sg.cx, sg.cy, 5, 15, sg.color, 0.3);
      });
      beacons.forEach(([bx, by], k) => {
        const on = Math.sin(t * 3 + k * 1.7) > 0.2;
        put(bx, by, hex(on ? "#ff2a4a" : "#5a1020"), 999);
        if (on) glow(bx, by, 3, 2, [255, 60, 90], 0.35);
      });

      // Helipad lights: a chase around the ring, brighter while a chopper is near.
      const padBusy = shuttles.map((s) => {
        const f = (t + s.off) % s.period;
        return f < 7 || f > s.period - 7;
      });
      padLights.forEach((pl, k) => {
        const busy = padBusy[k] ?? false;
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * Math.PI * 2;
          const x = pl.cx + Math.cos(a) * pl.r * 5.6 * S, y = pl.cy + Math.sin(a) * pl.r * 2.8 * S;
          const on = (Math.floor(t * (busy ? 10 : 3)) + j) % 8 < (busy ? 3 : 1);
          put(x, y, hex(on ? "#9dff7a" : "#2f5f3f"), pl.d);
          if (on) glow(x, y, 2.5, 1.5, [157, 255, 122], 0.45);
        }
        if (busy) glow(pl.cx, pl.cy, 9, 4.5, [255, 236, 180], 0.3, pl.d);
      });

      // Lighthouse: a rotating beam that sweeps across the water.
      {
        const [lx, ly] = lhLamp;
        const a = t * 0.9;
        const dx = Math.cos(a), dy = Math.sin(a) * 0.45;
        const facing = Math.sin(a) > -0.2;
        for (let k = 3; k < 90 * S; k++) {
          const cx = lx + dx * k, cy = ly + dy * k;
          const rad = 0.5 + k * 0.06;
          for (let j = -Math.ceil(rad); j <= rad; j++) {
            const px = Math.round(cx - dy * j * 2), py = Math.round(cy + dx * j * 0.5);
            if (px < 0 || py < 0 || px >= W || py >= H || bayer(px, py) > 0.6) continue;
            // Only over open water and sky — never across the city.
            if (dep[py * W + px] !== EMPTY) continue;
            mixPx(py * W + px, LIGHT, (facing ? 0.22 : 0.1) * (1 - k / (90 * S)));
          }
        }
        glow(lx, ly, 4, 3, [255, 236, 170], 0.8);
      }

      // Shuttle helicopters: parked → spin up → lift off → circle → hover → land.
      for (const sh of shuttles) {
        const f = (t + sh.off) % sh.period;
        const { pad } = sh;
        const cruiseZ = pad.z + 30;
        let x = pad.x, y = pad.y, z = pad.z + 2, rotor: "off" | "slow" | "fast" = "off", dir = sh.dir;
        const loopT = sh.period - 14; // seconds spent circling
        if (f < 2) rotor = "off";
        else if (f < 4) rotor = "slow";
        else if (f < 7) { rotor = "fast"; z = pad.z + 2 + smooth((f - 4) / 3) * 28; }
        else if (f < 7 + loopT) {
          rotor = "fast";
          const a = ((f - 7) / loopT) * Math.PI * 2;
          x = pad.x - sh.R + sh.R * Math.cos(a);
          y = pad.y + sh.R * 0.8 * Math.sin(-a);
          z = cruiseZ + Math.sin(a) * 4;
          dir = -Math.sin(a) + 0.8 * Math.cos(a) >= 0 ? 1 : -1;
        } else if (f < sh.period - 4) { rotor = "fast"; z = cruiseZ + Math.sin(t * 2) * 0.8; }
        else { rotor = "fast"; z = pad.z + 2 + (1 - smooth((f - (sh.period - 4)) / 4)) * 28; }
        if (f > sh.period - 1.2) rotor = "slow";
        const sx = Math.round(isoX(x, y)), sy = Math.round(isoY(x, y, z));
        const low = z < pad.z + 12;
        if (rotor !== "off" && low) glow(isoX(x, y), isoY(x, y, pad.z), 8, 4, [255, 240, 200], 0.4 * (1 - (z - pad.z) / 12));
        // Landing light: a short beam straight down while airborne.
        if (z > pad.z + 4) {
          const gy = isoY(x, y, pad.z);
          glow(sx, gy, 5, 2.5, LIGHT, 0.4);
        }
        drawHeli(sx, sy, dir, low ? pad.x + pad.y + 1.6 : 999, t, rotor);
      }

      // Patrol chopper: its searchlight sweeps the city on its own.
      {
        const a = t * patrol.w;
        const x = patrol.cx + patrol.r * Math.cos(a);
        const y = patrol.cy + patrol.r * Math.sin(a) * 0.8;
        const vx = -Math.sin(a), vy = Math.cos(a) * 0.8;
        const sx = Math.round(isoX(x, y)), sy = Math.round(isoY(x, y, patrol.z));
        const gx = 15 + 7 * Math.cos(t * 0.45);
        const gy = 15 + 7 * Math.sin(t * 0.6);
        const ease = Math.min(1, dt * 3);
        patrol.spot.x += (gx - patrol.spot.x) * ease;
        patrol.spot.y += (gy - patrol.spot.y) * ease;
        const tx = isoX(patrol.spot.x, patrol.spot.y), ty = isoY(patrol.spot.x, patrol.spot.y);
        glow(tx, ty, 10, 5, LIGHT, 0.62);
        drawHeli(sx, sy, vx - vy >= 0 ? 1 : -1, 999, t, "fast");
      }

      ctx.putImageData(image, 0, 0);
    };

    // ─── Loop and visibility ─────────────────────────────────────────

    let raf = 0;
    let visible = true;
    let time = 4;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!visible) return;
      time += dt;
      draw(time, dt);
    };
    if (reduced) draw(time, 1);
    else raf = requestAnimationFrame(frame);

    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(wrap);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className={cn("relative h-full w-full overflow-hidden bg-[#120a2a]", className)}
      role="img"
      aria-label="Pixel-art island city at sunset with towers, highways, a beach, a marina, helicopters, cars and people"
    >
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ imageRendering: "pixelated" }}
      />
    </div>
  );
}
