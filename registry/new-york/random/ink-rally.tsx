"use client";

/**
 * A tennis-pong mini-game printed in two risograph inks: rally a CPU that reacts a beat late, first to five wins.
 */

import { useEffect, useRef, useState } from "react";

// ---------------------------------------------------------------------------
// The court lives in a fixed 160 x 90 unit space, scaled to fit the container.
// Side 0 is you (left, pink ink); side 1 is the CPU (right, yellow ink).
// ---------------------------------------------------------------------------

const W = 160;
const H = 90;
const TOP = 5;
const BOTTOM = 85;
const COURT_L = 6;
const COURT_R = 154;
const PAD_H = 16;
const PAD_W = 2.4;
const PAD_X = [13, 147] as const;
const BALL_R = 1.5;
const SPEED0 = 70;
const SPEED_MAX = 182;
const SPEED_GAIN = 1.055;
const WIN_SCORE = 5;
const STEP = 1 / 120;
const BEAT = 0.42;
const COUNTDOWN = BEAT * 3;

const PAPER = "#14162a";
const INK = ["#ff4f9a", "#ffd23f"] as const;
// Each ink drum prints slightly off; the offsets grow with screen trauma.
const REG = [
  { x: 0.28, y: -0.2 },
  { x: -0.24, y: 0.22 },
] as const;
const FONT =
  'ui-sans-serif, system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';

// Autopilot plays the left paddle until you take over; the CPU is slower and later.
const AI_CPU = { lag: 0.2, maxSpeed: 78, error: 0.6 };
const AI_AUTO = { lag: 0.13, maxSpeed: 105, error: 0.4 };

type Side = 0 | 1;
type Paddle = {
  y: number;
  vy: number;
  target: number;
  sq: number;
  sqv: number;
  aiTimer: number;
  aiTarget: number;
};
type Ball = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  sq: number;
  ink: number;
};
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  ink: number;
};
type Ring = { x: number; y: number; life: number; max: number; ink: number; size: number };
type Phase = "countdown" | "rally" | "point" | "win";

type Game = {
  paddles: [Paddle, Paddle];
  ball: Ball;
  trail: { x: number; y: number }[];
  score: [number, number];
  pop: [number, number];
  popv: [number, number];
  phase: Phase;
  phaseT: number;
  serveTo: Side;
  rally: number;
  best: number;
  trauma: number;
  flash: number;
  flashInk: number;
  hitstop: number;
  particles: Particle[];
  rings: Ring[];
  stamp: { text: string; t: number; ink: number } | null;
  auto: boolean;
  idle: number;
  keyUp: boolean;
  keyDown: boolean;
  pointerY: number | null;
  time: number;
  lastBeat: number;
};

const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function newPaddle(): Paddle {
  return { y: H / 2, vy: 0, target: H / 2, sq: 0, sqv: 0, aiTimer: 0, aiTarget: H / 2 };
}

function newGame(auto: boolean): Game {
  return {
    paddles: [newPaddle(), newPaddle()],
    ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, speed: SPEED0, sq: 0, ink: -1 },
    trail: [],
    score: [0, 0],
    pop: [0, 0],
    popv: [0, 0],
    phase: "countdown",
    phaseT: 0,
    serveTo: 1,
    rally: 0,
    best: 0,
    trauma: 0,
    flash: 0,
    flashInk: 0,
    hitstop: 0,
    particles: [],
    rings: [],
    stamp: null,
    auto,
    idle: 0,
    keyUp: false,
    keyDown: false,
    pointerY: null,
    time: 0,
    lastBeat: -1,
  };
}

/** Where the ball will cross `x`, folding its path off the top and bottom walls. */
function predictY(b: Ball, x: number) {
  if ((x - b.x) * b.vx <= 0) return H / 2;
  const t = (x - b.x) / b.vx;
  const lo = TOP + BALL_R;
  const span = BOTTOM - BALL_R - lo;
  let m = (b.y + b.vy * t - lo) % (2 * span);
  if (m < 0) m += 2 * span;
  return lo + (m > span ? 2 * span - m : m);
}

function steerAI(
  p: Paddle,
  b: Ball,
  x: number,
  dt: number,
  cfg: { lag: number; maxSpeed: number; error: number },
) {
  p.aiTimer -= dt;
  if (p.aiTimer <= 0) {
    // It only re-reads the ball every so often, so a sharp angle catches it out.
    p.aiTimer = cfg.lag * (0.8 + Math.random() * 0.5);
    if ((x - b.x) * b.vx > 0) {
      const err =
        (Math.random() * 2 - 1) * cfg.error * PAD_H * (0.35 + b.speed / SPEED_MAX);
      p.aiTarget = predictY(b, x) + err;
    } else {
      p.aiTarget = H / 2 + (b.y - H / 2) * 0.3;
    }
  }
  const v = clamp((p.aiTarget - p.y) * 9, -cfg.maxSpeed, cfg.maxSpeed);
  p.vy = v;
  p.y = clamp(p.y + v * dt, TOP + PAD_H / 2, BOTTOM - PAD_H / 2);
}

function makeDots(color: string, cell: number, fill: number) {
  const c = document.createElement("canvas");
  c.width = c.height = cell;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.beginPath();
  g.arc(cell / 2, cell / 2, cell * fill, 0, Math.PI * 2);
  g.fill();
  return c;
}

function makeGrain(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const r = Math.random();
    const v = r > 0.5 ? 255 : 0;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.random() < 0.35 ? Math.floor(Math.random() * 90) : 0;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export default function InkRally({ className }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mutedRef = useRef(true);
  const audioRef = useRef<AudioContext | null>(null);
  const [muted, setMuted] = useState(true);

  const toggleSound = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (!next && !audioRef.current) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AC) audioRef.current = new AC();
    }
    void audioRef.current?.resume();
  };

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const g = newGame(true);
    let hovered = false;
    let raf = 0;
    let last = 0;
    let acc = 0;

    // ---- sizing ---------------------------------------------------------
    let dpr = 1;
    let k = 1; // device px per court unit
    let ox = 0;
    let oy = 0;
    let cssW = 1;
    let cssH = 1;
    let bg: HTMLCanvasElement | null = null;
    let dots: CanvasPattern[] = [];
    let grain: CanvasPattern | null = null;

    const resize = () => {
      const r = root.getBoundingClientRect();
      cssW = Math.max(1, r.width);
      cssH = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      k = Math.min(canvas.width / W, canvas.height / H);
      ox = (canvas.width - W * k) / 2;
      oy = (canvas.height - H * k) / 2;

      // Paper with a soft vignette, rendered once per size.
      bg = document.createElement("canvas");
      bg.width = canvas.width;
      bg.height = canvas.height;
      const b = bg.getContext("2d")!;
      b.fillStyle = PAPER;
      b.fillRect(0, 0, bg.width, bg.height);
      const vg = b.createRadialGradient(
        bg.width / 2,
        bg.height / 2,
        Math.min(bg.width, bg.height) * 0.2,
        bg.width / 2,
        bg.height / 2,
        Math.max(bg.width, bg.height) * 0.75,
      );
      vg.addColorStop(0, "rgba(255,255,255,0.035)");
      vg.addColorStop(1, "rgba(0,0,0,0.45)");
      b.fillStyle = vg;
      b.fillRect(0, 0, bg.width, bg.height);

      // Halftone screens stay a fixed size in device pixels, whatever the court scale.
      const cell = Math.max(3, Math.round(3.4 * dpr));
      const m = new DOMMatrix([1 / k, 0, 0, 1 / k, 0, 0]);
      dots = INK.map((c) => {
        const p = ctx.createPattern(makeDots(c, cell, 0.36), "repeat")!;
        p.setTransform(m);
        return p;
      });
      grain = ctx.createPattern(makeGrain(Math.round(160 * dpr)), "repeat");
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(root);

    // ---- preferences ----------------------------------------------------
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = mq.matches;
    const onMq = () => (reduced = mq.matches);
    mq.addEventListener("change", onMq);

    // ---- sound (muted by default) ---------------------------------------
    const blip = (freq: number, dur: number, type: OscillatorType = "square", vol = 0.04) => {
      const ac = audioRef.current;
      if (mutedRef.current || !ac || ac.state !== "running") return;
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const gn = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + dur);
      gn.gain.setValueAtTime(vol, t);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(gn).connect(ac.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    };

    // ---- effects --------------------------------------------------------
    const burst = (x: number, y: number, ink: number, n: number, power: number, dirX = 0) => {
      for (let i = 0; i < n; i++) {
        const a = dirX
          ? Math.atan2(0, dirX) + (Math.random() - 0.5) * 2.2
          : Math.random() * Math.PI * 2;
        const s = power * (0.35 + Math.random() * 0.65);
        const max = 0.35 + Math.random() * 0.35;
        g.particles.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: max,
          max,
          r: 0.35 + Math.random() * 0.75,
          ink: Math.random() < 0.8 ? ink : 1 - ink,
        });
      }
    };
    const ring = (x: number, y: number, ink: number, size: number, max = 0.35) =>
      g.rings.push({ x, y, ink, size, life: max, max });

    // ---- match flow -----------------------------------------------------
    const restart = (auto: boolean) => {
      const fresh = newGame(auto);
      fresh.paddles[0].y = g.paddles[0].y;
      fresh.paddles[1].y = g.paddles[1].y;
      Object.assign(g, fresh);
    };

    const serve = () => {
      const b = g.ball;
      const dir = g.serveTo === 1 ? 1 : -1;
      const a = (Math.random() * 2 - 1) * 0.42;
      b.speed = SPEED0;
      b.vx = Math.cos(a) * SPEED0 * dir;
      b.vy = Math.sin(a) * SPEED0;
      b.ink = -1;
      g.rally = 0;
      g.trail.length = 0;
      g.phase = "rally";
      g.phaseT = 0;
      blip(880, 0.12, "triangle", 0.05);
    };

    const scorePoint = (scorer: Side) => {
      g.score[scorer] += 1;
      g.popv[scorer] += 22;
      g.best = Math.max(g.best, g.rally);
      g.trauma = Math.min(1, g.trauma + 0.75);
      g.flash = 1;
      g.flashInk = scorer;
      g.serveTo = (1 - scorer) as Side;
      const exitX = scorer === 0 ? COURT_R : COURT_L;
      burst(exitX, g.ball.y, scorer, 26, 60, scorer === 0 ? -1 : 1);
      ring(exitX, g.ball.y, scorer, 18, 0.6);
      const text = g.rally <= 1 ? "ACE" : g.rally >= 8 ? "WHAT A RALLY" : "POINT";
      g.stamp = { text, t: 0, ink: scorer };
      g.phase = "point";
      g.phaseT = 0;
      blip(scorer === 0 ? 660 : 200, 0.35, "sawtooth", 0.035);
    };

    const hitPaddle = (side: Side) => {
      const b = g.ball;
      const p = g.paddles[side];
      const dir = side === 0 ? 1 : -1;
      const rel = clamp((b.y - p.y) / (PAD_H / 2), -1, 1);
      const angle = rel * 0.95;
      b.speed = Math.min(b.speed * SPEED_GAIN, SPEED_MAX);
      let vx = Math.cos(angle) * b.speed * dir;
      let vy = Math.sin(angle) * b.speed + p.vy * 0.22;
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * b.speed;
      vy = (vy / len) * b.speed;
      // Never let a spin hit send the ball nearly vertical.
      if (Math.abs(vx) < b.speed * 0.55) {
        vx = Math.sign(vx || dir) * b.speed * 0.55;
        vy = Math.sign(vy || 1) * Math.sqrt(b.speed * b.speed - vx * vx);
      }
      b.vx = vx;
      b.vy = vy;
      b.x = PAD_X[side] + dir * (PAD_W / 2 + BALL_R);
      b.sq = 1;
      b.ink = side;
      p.sqv += 26;
      g.rally += 1;
      const f = b.speed / SPEED_MAX;
      g.hitstop = reduced ? 0.02 : 0.03 + f * 0.04;
      g.trauma = Math.min(1, g.trauma + 0.18 + f * 0.25);
      burst(b.x, b.y, side, 8 + Math.round(f * 8), 30 + f * 40, dir);
      ring(b.x, b.y, side, 5 + f * 5);
      blip(380 + f * 420, 0.08, "square", 0.045);
    };

    const step = (dt: number) => {
      const b = g.ball;
      const [me, cpu] = g.paddles;

      // Your paddle: pointer, keys, or autopilot.
      if (g.auto) {
        steerAI(me, b, PAD_X[0], dt, AI_AUTO);
      } else {
        const keyDir = (g.keyDown ? 1 : 0) - (g.keyUp ? 1 : 0);
        if (keyDir) {
          g.pointerY = null;
          me.target += keyDir * 125 * dt;
        } else if (g.pointerY !== null) {
          me.target = g.pointerY;
        }
        me.target = clamp(me.target, TOP + PAD_H / 2, BOTTOM - PAD_H / 2);
        const ny = me.y + (me.target - me.y) * (1 - Math.exp(-dt * 26));
        me.vy = (ny - me.y) / dt;
        me.y = ny;
      }
      steerAI(cpu, b, PAD_X[1], dt, AI_CPU);

      if (g.phase === "countdown") {
        b.x = W / 2;
        b.y = H / 2;
        return;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (g.phase !== "rally") return;

      if (b.y < TOP + BALL_R || b.y > BOTTOM - BALL_R) {
        const topHit = b.y < TOP + BALL_R;
        b.y = topHit ? TOP + BALL_R : BOTTOM - BALL_R;
        b.vy = topHit ? Math.abs(b.vy) : -Math.abs(b.vy);
        b.sq = Math.max(b.sq, 0.6);
        g.trauma = Math.min(1, g.trauma + 0.06);
        ring(b.x, b.y, b.ink < 0 ? 0 : b.ink, 3, 0.25);
        blip(240, 0.05, "triangle", 0.03);
      }

      for (const side of [0, 1] as Side[]) {
        const dir = side === 0 ? 1 : -1;
        if (b.vx * dir >= 0) continue; // moving away from this paddle
        const face = PAD_X[side] + (dir * PAD_W) / 2;
        const gap = (b.x - dir * BALL_R - face) * dir; // >0 still in front
        if (gap > 0 || gap < -PAD_W - 2.5) continue;
        if (Math.abs(b.y - g.paddles[side].y) > PAD_H / 2 + BALL_R) continue;
        hitPaddle(side);
      }

      if (b.x < -BALL_R * 2) scorePoint(1);
      else if (b.x > W + BALL_R * 2) scorePoint(0);
    };

    const update = (dt: number) => {
      g.time += dt;
      g.phaseT += dt;

      // Hand the paddle back to autopilot after a while with no input.
      if (!g.auto) {
        const engaged = document.activeElement === root || hovered;
        g.idle = engaged ? 0 : g.idle + dt;
        if (g.idle > 8) g.auto = true;
      }

      if (g.phase === "countdown") {
        const beat = Math.floor(g.phaseT / BEAT);
        if (beat !== g.lastBeat && beat < 3) {
          g.lastBeat = beat;
          blip(520, 0.06, "triangle", 0.035);
        }
        if (g.phaseT >= COUNTDOWN) serve();
      } else if (g.phase === "point" && g.phaseT > 1.05) {
        if (Math.max(...g.score) >= WIN_SCORE) {
          g.phase = "win";
          g.phaseT = 0;
          g.stamp = null;
          g.trauma = Math.min(1, g.trauma + 0.4);
          g.flash = 0.8;
          blip(g.score[0] > g.score[1] ? 990 : 150, 0.6, "triangle", 0.05);
        } else {
          g.phase = "countdown";
          g.phaseT = 0;
          g.lastBeat = -1;
        }
      } else if (g.phase === "win" && g.phaseT > (g.auto ? 3.2 : 6)) {
        restart(g.auto);
      }

      if (g.hitstop > 0) {
        g.hitstop -= dt;
      } else {
        acc += dt;
        while (acc >= STEP) {
          step(STEP);
          acc -= STEP;
        }
      }

      // Springs and decays run on real time so hit-stop still feels alive.
      for (const p of g.paddles) {
        const a = -520 * p.sq - 18 * p.sqv;
        p.sqv += a * dt;
        p.sq += p.sqv * dt;
      }
      for (let i = 0; i < 2; i++) {
        const a = -360 * g.pop[i] - 14 * g.popv[i];
        g.popv[i] += a * dt;
        g.pop[i] += g.popv[i] * dt;
      }
      g.ball.sq *= Math.exp(-dt * 12);
      g.trauma = Math.max(0, g.trauma - dt * 1.6);
      g.flash = Math.max(0, g.flash - dt * 3.2);
      if (g.stamp) g.stamp.t += dt;

      if (g.phase === "rally" || g.phase === "point") {
        g.trail.push({ x: g.ball.x, y: g.ball.y });
        if (g.trail.length > 16) g.trail.shift();
      }
      for (let i = g.particles.length - 1; i >= 0; i--) {
        const p = g.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          g.particles.splice(i, 1);
          continue;
        }
        p.vx *= Math.exp(-dt * 5);
        p.vy *= Math.exp(-dt * 5);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = g.rings.length - 1; i >= 0; i--) {
        g.rings[i].life -= dt;
        if (g.rings[i].life <= 0) g.rings.splice(i, 1);
      }
    };

    // ---- drawing --------------------------------------------------------
    const inked = (ink: number, fn: () => void) => {
      const slip = 1 + g.trauma * 4;
      ctx.save();
      ctx.translate(REG[ink].x * slip, REG[ink].y * slip);
      ctx.fillStyle = INK[ink];
      ctx.strokeStyle = INK[ink];
      fn();
      ctx.restore();
    };

    const text = (s: string, x: number, y: number, size: number, weight = 800) => {
      ctx.font = `${weight} ${size}px ${FONT}`;
      ctx.fillText(s, x, y);
    };

    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      if (bg) ctx.drawImage(bg, 0, 0);

      const shakeAmt = reduced ? 0 : g.trauma * g.trauma * 2.2;
      const sx = shakeAmt * (Math.sin(g.time * 71) + Math.sin(g.time * 43.7)) * 0.5;
      const sy = shakeAmt * (Math.sin(g.time * 63.3) + Math.cos(g.time * 37.1)) * 0.5;
      ctx.setTransform(k, 0, 0, k, ox + sx * k, oy + sy * k);
      // Inks overprint like transparent riso layers on dark stock.
      ctx.globalCompositeOperation = "screen";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Score numerals, screened in halftone behind the court.
      for (const side of [0, 1] as Side[]) {
        const x = side === 0 ? W / 2 - 22 : W / 2 + 22;
        const s = 1 + g.pop[side] * 0.06;
        ctx.save();
        ctx.translate(x, 25);
        ctx.scale(s, s);
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = dots[side];
        text(String(g.score[side]), 0, 0, 30, 900);
        ctx.globalAlpha = 0.5;
        inked(side, () => {
          ctx.lineWidth = 0.22;
          ctx.font = `900 30px ${FONT}`;
          ctx.strokeText(String(g.score[side]), 0, 0);
        });
        ctx.restore();
        ctx.globalAlpha = 0.75;
        inked(side, () =>
          text(side === 0 ? (g.auto ? "AUTO" : "YOU") : "CPU", x, 10.5, 2.6, 700),
        );
      }

      // Court: lines printed in both inks so they read as a warm off-white.
      ctx.globalAlpha = 0.42;
      for (const ink of [0, 1]) {
        inked(ink, () => {
          ctx.lineWidth = 0.4;
          ctx.strokeRect(COURT_L, TOP, COURT_R - COURT_L, BOTTOM - TOP);
          ctx.beginPath();
          // tramlines
          ctx.moveTo(COURT_L, TOP + 9);
          ctx.lineTo(COURT_R, TOP + 9);
          ctx.moveTo(COURT_L, BOTTOM - 9);
          ctx.lineTo(COURT_R, BOTTOM - 9);
          // service boxes
          ctx.moveTo(W / 2 - 40, TOP + 9);
          ctx.lineTo(W / 2 - 40, BOTTOM - 9);
          ctx.moveTo(W / 2 + 40, TOP + 9);
          ctx.lineTo(W / 2 + 40, BOTTOM - 9);
          ctx.moveTo(W / 2 - 40, H / 2);
          ctx.lineTo(W / 2 + 40, H / 2);
          ctx.stroke();
        });
      }
      // Net: a dotted rule with posts.
      ctx.globalAlpha = 0.8;
      for (const ink of [0, 1]) {
        inked(ink, () => {
          for (let y = TOP - 1.5; y <= BOTTOM + 1.5; y += 2.4) {
            ctx.beginPath();
            ctx.arc(W / 2, y, 0.42, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillRect(W / 2 - 0.8, TOP - 2.8, 1.6, 1.6);
          ctx.fillRect(W / 2 - 0.8, BOTTOM + 1.2, 1.6, 1.6);
        });
      }

      // Rally counter.
      if (g.rally >= 3 && g.phase === "rally") {
        ctx.globalAlpha = 0.7;
        inked(g.ball.ink < 0 ? 0 : g.ball.ink, () =>
          text(`RALLY ${g.rally}`, W / 2, 40, 2.4, 700),
        );
      }

      // Ball trail, printed as shrinking halftone dots in the last hitter's ink.
      const trailInk = g.ball.ink < 0 ? null : g.ball.ink;
      for (let i = 0; i < g.trail.length - 1; i++) {
        const t = (i + 1) / g.trail.length;
        const pt = g.trail[i];
        ctx.globalAlpha = t * 0.7;
        const draw1 = () => {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, BALL_R * (0.25 + t * 0.6), 0, Math.PI * 2);
          ctx.fill();
        };
        if (trailInk === null) {
          inked(0, draw1);
          inked(1, draw1);
        } else inked(trailInk, draw1);
      }

      // Rings and ink splats.
      for (const r of g.rings) {
        const t = 1 - r.life / r.max;
        ctx.globalAlpha = (1 - t) * 0.9;
        inked(r.ink, () => {
          ctx.lineWidth = 0.5 * (1 - t) + 0.1;
          ctx.beginPath();
          ctx.arc(r.x, r.y, 1 + easeOut(t) * r.size, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
      for (const p of g.particles) {
        ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.4);
        inked(p.ink, () => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * (p.life / p.max)), 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Paddles: a solid print plus a halftone shadow that squashes on contact.
      for (const side of [0, 1] as Side[]) {
        const p = g.paddles[side];
        const w = PAD_W * (1 + p.sq * 0.48);
        const h = PAD_H * (1 - p.sq * 0.2);
        const x = PAD_X[side];
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = dots[side];
        ctx.beginPath();
        ctx.roundRect(x - w / 2 + (side === 0 ? 1 : -1), p.y - h / 2 + 1, w, h, w / 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        inked(side, () => {
          ctx.beginPath();
          ctx.roundRect(x - w / 2, p.y - h / 2, w, h, w / 2);
          ctx.fill();
        });
      }

      // Ball: stretched along its travel, squashed on impact, both inks overprinted.
      const b = g.ball;
      if (b.x > -4 && b.x < W + 4) {
        const sp = Math.hypot(b.vx, b.vy);
        const ang = sp > 0 ? Math.atan2(b.vy, b.vx) : 0;
        const stretch = g.phase === "rally" ? 1 + (sp / SPEED_MAX) * 0.35 : 1;
        let along = stretch * (1 - b.sq * 0.4);
        let across = (1 / stretch) * (1 + b.sq * 0.35);
        if (g.phase === "countdown") {
          const pulse = 1 + Math.sin(g.phaseT * 14) * 0.08;
          along = across = pulse;
        }
        ctx.globalAlpha = 1;
        for (const ink of [0, 1]) {
          inked(ink, () => {
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(ang);
            ctx.scale(along, across);
            ctx.beginPath();
            ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
        }
      }

      // Countdown numerals.
      if (g.phase === "countdown") {
        const beat = Math.floor(g.phaseT / BEAT);
        if (beat < 3) {
          const t = (g.phaseT - beat * BEAT) / BEAT;
          const s = 1.35 - 0.35 * easeOut(Math.min(1, t * 2.5));
          ctx.save();
          ctx.translate(W / 2, H / 2 + 14);
          ctx.scale(s, s);
          ctx.globalAlpha = 1 - t * t * t;
          for (const ink of [0, 1]) inked(ink, () => text(String(3 - beat), 0, 0, 13, 900));
          ctx.restore();
          if (g.score[0] + g.score[1] === 0 && beat === 0 && !g.auto) {
            ctx.globalAlpha = 0.7 * (1 - t);
            inked(0, () => text("YOUR MATCH. FIRST TO 5", W / 2, H / 2 + 26, 2.6, 700));
          }
        }
      }

      // Point stamp: pops in rotated, like a rubber stamp hitting the page.
      if (g.stamp && g.stamp.t < 1.05) {
        const t = g.stamp.t;
        const s = t < 0.12 ? 1.8 - 0.8 * easeOut(t / 0.12) : 1;
        ctx.save();
        ctx.translate(W / 2, H / 2 + 14);
        ctx.rotate(-0.09);
        ctx.scale(s, s);
        ctx.globalAlpha = t > 0.8 ? 1 - (t - 0.8) / 0.25 : 1;
        inked(g.stamp.ink, () => text(g.stamp!.text, 0, 0, 9, 900));
        inked(1 - g.stamp.ink, () => {
          ctx.lineWidth = 0.25;
          ctx.font = `900 9px ${FONT}`;
          ctx.strokeText(g.stamp!.text, 0, 0);
        });
        ctx.restore();
      }

      // Match over.
      if (g.phase === "win") {
        const winner: Side = g.score[0] > g.score[1] ? 0 : 1;
        const t = g.phaseT;
        const s = t < 0.18 ? 1.6 - 0.6 * easeOut(t / 0.18) : 1;
        const label =
          winner === 0 ? (g.auto ? "AUTO WINS" : "YOU WIN") : "CPU WINS";
        ctx.save();
        ctx.translate(W / 2, H / 2 + 12);
        ctx.rotate(-0.06);
        ctx.scale(s, s);
        ctx.globalAlpha = 1;
        ctx.fillStyle = dots[winner];
        text(label, 0.8, 0.8, 12, 900);
        inked(winner, () => text(label, 0, 0, 12, 900));
        ctx.restore();
        ctx.globalAlpha = 0.75;
        inked(winner, () =>
          text(
            g.auto ? `LONGEST RALLY ${g.best}` : `LONGEST RALLY ${g.best}  ·  CLICK FOR A REMATCH`,
            W / 2,
            H / 2 + 24,
            2.5,
            700,
          ),
        );
      }

      // Invitation while the demo plays itself.
      if (g.auto && g.phase !== "win") {
        ctx.globalAlpha = 0.45 + Math.sin(g.time * 3) * 0.2;
        inked(0, () => text("MOVE OVER THE COURT TO PLAY", W / 2, BOTTOM - 4.5, 2.4, 700));
      }

      // Point flash.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (g.flash > 0) {
        ctx.globalAlpha = g.flash * (reduced ? 0.05 : 0.2);
        ctx.fillStyle = INK[g.flashInk];
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Paper grain on top.
      if (grain) {
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.5;
        const gx = reduced ? 0 : Math.floor(Math.random() * 64);
        const gy = reduced ? 0 : Math.floor(Math.random() * 64);
        ctx.translate(-gx, -gy);
        ctx.fillStyle = grain;
        ctx.fillRect(0, 0, canvas.width + gx, canvas.height + gy);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      ctx.globalAlpha = 1;
    };

    // ---- loop + pausing -------------------------------------------------
    let inView = true;
    let pageVisible = !document.hidden;

    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
      last = now;
      update(dt);
      draw();
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      const run = inView && pageVisible;
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      sync();
    });
    io.observe(root);
    const onVis = () => {
      pageVisible = !document.hidden;
      sync();
    };
    document.addEventListener("visibilitychange", onVis);
    sync();

    // ---- input ----------------------------------------------------------

    const takeOver = () => {
      g.idle = 0;
      if (g.auto) {
        restart(false);
      }
    };
    const toCourtY = (clientY: number) => {
      const r = canvas.getBoundingClientRect();
      return ((clientY - r.top) * dpr - oy) / k;
    };
    const onPointerMove = (e: PointerEvent) => {
      // Before a tap, touch scrolls the page instead of steering.
      if (e.pointerType === "touch" && document.activeElement !== root) return;
      takeOver();
      g.pointerY = toCourtY(e.clientY);
    };
    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button")) return;
      root.focus({ preventScroll: true });
      takeOver();
      g.pointerY = toCourtY(e.clientY);
      if (g.phase === "win") restart(false);
    };
    const onEnter = () => (hovered = true);
    const onLeave = () => (hovered = false);
    const onFocus = () => (root.style.touchAction = "none");
    const onBlur = () => {
      root.style.touchAction = "pan-y";
      g.keyUp = g.keyDown = false;
    };

    const keyDir = (key: string, focused: boolean) => {
      const k2 = key.toLowerCase();
      if (k2 === "w") return -1;
      if (k2 === "s") return 1;
      // Arrows scroll the page, so only claim them when the game has focus.
      if (focused && key === "ArrowUp") return -1;
      if (focused && key === "ArrowDown") return 1;
      return 0;
    };
    const isTyping = (t: EventTarget | null) =>
      t instanceof HTMLElement &&
      (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

    const onKeyDown = (e: KeyboardEvent) => {
      const focused = document.activeElement === root;
      if (!focused && (!hovered || isTyping(e.target))) return;
      if (focused && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        if (g.phase === "win" || g.auto) restart(false);
        return;
      }
      const d = keyDir(e.key, focused);
      if (!d) return;
      if (focused) e.preventDefault();
      takeOver();
      if (d < 0) g.keyUp = true;
      else g.keyDown = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const d = keyDir(e.key, true);
      if (d < 0) g.keyUp = false;
      if (d > 0) g.keyDown = false;
    };

    root.style.touchAction = "pan-y";
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointerenter", onEnter);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("focus", onFocus);
    root.addEventListener("blur", onBlur);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      mq.removeEventListener("change", onMq);
      document.removeEventListener("visibilitychange", onVis);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("focus", onFocus);
      root.removeEventListener("blur", onBlur);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      const ac = audioRef.current;
      audioRef.current = null;
      void ac?.close();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      role="application"
      aria-label="Ink Rally, a tennis game against the computer. Move the pointer or use W and S to move your paddle."
      className={`relative h-full w-full cursor-none select-none overflow-hidden outline-none ${className ?? ""}`}
      style={{ background: PAPER }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
      <button
        type="button"
        onClick={toggleSound}
        aria-label={muted ? "Turn sound on" : "Turn sound off"}
        aria-pressed={!muted}
        className="absolute left-2 top-2 z-10 grid size-7 cursor-pointer place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden>
          <path d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z" fill="currentColor" />
          {muted ? (
            <path d="M10.5 6l3 4m0-4l-3 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          ) : (
            <path
              d="M10.4 5.6a3.2 3.2 0 010 4.8M12 4a5.5 5.5 0 010 8"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          )}
        </svg>
      </button>
    </div>
  );
}
