"use client";

/**
 * A pill button that sheds PixiJS particles in three moods: magic sparkles, lava embers or frost flakes. Hover sheds faster, click bursts it.
 */

// How it works: a transparent PixiJS (WebGL) canvas sits behind the label and reaches
// PAD px past the button. Each particle shape (star, ember, flake) is drawn once into a
// white texture and gets its own ParticleContainer with a fixed pool of tinted particles.
// Every tick it moves three kinds of particle:
//   - glitter: small ones that live inside the pill (twinkling stars, bubbling embers, ice glints)
//   - drift:   ones born on the pill's outline that float off it. A signed distance to the
//              pill grows them from nothing as they leave the edge, and the canvas edge fades
//              them out. Lava embers rise and cool from yellow to red; frost flakes fall and sway.
//   - burst:   on click, a ring flies out from the pointer and slows down.
// Hover raises the shedding rate and speed. The ticker only runs while the button is on
// screen, and pixi.js is loaded lazily on the client.

import { useEffect, useRef } from "react";
import { Flame, Snowflake, WandSparkles, type LucideIcon } from "lucide-react";
import type { Application, Particle, ParticleContainer } from "pixi.js";

const PAD = 40; // how far particles can travel past the button, px
const EDGE_FADE = 22; // px over which drift particles fade in at the outline and out at the canvas edge
const POOL = 160; // particles per shape, allocated once; free ones sit invisible
const TEX_R = 24; // radius of every particle texture, px (particles are scaled down from it)

type Shape = "star" | "ember" | "flake";
type Range = readonly [number, number];

type Mood = {
  label: string;
  Icon: LucideIcon;
  /** Classes for the pill body (colour, gradient, shadows). */
  body: string;
  /** Label colour classes. */
  text: string;
  /** Optional flowing background for the pill (lava). */
  flow?: string;
  shapes: { glitter: Shape; drift: Shape; burst: Shape };
  /** Tints inside / outside the pill. `ageTint` (if set) recolours drift + burst over their life. */
  inside: number[];
  outside: number[];
  ageTint?: number[];
  rate: { idle: number; hover: number }; // drift spawns per second
  speed: { idle: Range; hover: Range }; // drift speed off the outline, px/s
  /** Extra vertical speed for drift particles: < 0 rises, > 0 falls. */
  lift: number;
  /** Which edge drift particles prefer to leave from: -1 top, 1 bottom, 0 anywhere. */
  bias: -1 | 0 | 1;
  sway: number; // side-to-side drift amplitude, px/s
  driftLife: Range | null; // seconds; null = until it leaves the canvas
  flicker: number; // 0..1 alpha flicker for drift
  burstGravity: number; // px/s² (< 0 floats up)
  glitterRise: Range; // glitter vertical speed, px/s
  size: { glitter: Range; drift: Range; burst: Range }; // particle radius, px
  spin: number; // max spin, rad/s
  glitter: { idle: number; hover: number };
};

const MOODS = {
  magic: {
    label: "Make it magic",
    Icon: WandSparkles,
    body: "bg-[#8b14ff] shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_-2px_6px_rgb(46_0_102/0.45),0_10px_30px_-8px_rgb(139_20_255/0.65)]",
    text: "text-white",
    shapes: { glitter: "star", drift: "star", burst: "star" },
    inside: [0xffffff, 0xffffff, 0xede9fe, 0xc4b5fd, 0x4c1d95],
    outside: [0xa855f7, 0xc084fc, 0x8b14ff, 0xd8b4fe, 0x7c3aed],
    rate: { idle: 9, hover: 38 },
    speed: { idle: [12, 26], hover: [26, 52] },
    lift: -6,
    bias: 0,
    sway: 0,
    driftLife: null,
    flicker: 0,
    burstGravity: 40,
    glitterRise: [-4, -1],
    size: { glitter: [3, 7.5], drift: [2.6, 6.2], burst: [3, 8] },
    spin: 1.2,
    glitter: { idle: 7, hover: 16 },
  },
  lava: {
    label: "Turn up the heat",
    Icon: Flame,
    body: "shadow-[inset_0_1px_0_rgb(255_236_170/0.7),inset_0_-3px_8px_rgb(110_8_0/0.55),0_10px_34px_-8px_rgb(255_72_0/0.75)]",
    text: "text-white [text-shadow:0_1px_2px_rgb(120_20_0/0.6)]",
    flow: "linear-gradient(100deg,#d41b00,#ff4d00 20%,#ff9a00 38%,#ff5a00 55%,#c81800 75%,#ff6a00 90%,#d41b00)",
    shapes: { glitter: "ember", drift: "ember", burst: "ember" },
    inside: [0xfff3b0, 0xffd166, 0xffe08a],
    outside: [0xffd166],
    ageTint: [0xfff1a8, 0xffb703, 0xff6b00, 0xe63900, 0x8a1c00],
    rate: { idle: 14, hover: 46 },
    speed: { idle: [6, 14], hover: [12, 26] },
    lift: -34,
    bias: -1,
    sway: 14,
    driftLife: [0.9, 1.9],
    flicker: 0.35,
    burstGravity: -150,
    glitterRise: [-14, -6],
    size: { glitter: [2.6, 5.2], drift: [3.2, 7], burst: [4, 8.5] },
    spin: 0,
    glitter: { idle: 8, hover: 18 },
  },
  frost: {
    label: "Keep it frosty",
    Icon: Snowflake,
    body: "bg-[linear-gradient(135deg,#f0fbff,#b9e8ff_40%,#6fcfff)] shadow-[inset_0_1px_0_#fff,inset_0_0_0_1px_rgb(255_255_255/0.7),inset_0_-3px_8px_rgb(14_116_194/0.35),0_10px_30px_-8px_rgb(56_189_248/0.65)]",
    text: "text-[#073b5c]",
    shapes: { glitter: "star", drift: "flake", burst: "flake" },
    inside: [0xffffff, 0xffffff, 0xe0f7ff],
    outside: [0x38bdf8, 0x7dd3fc, 0x0ea5e9, 0x93d9ff, 0x0284c7],
    rate: { idle: 8, hover: 30 },
    speed: { idle: [4, 10], hover: [10, 20] },
    lift: 16,
    bias: 1,
    sway: 18,
    driftLife: null,
    flicker: 0,
    burstGravity: 70,
    glitterRise: [0, 0],
    size: { glitter: [3, 6.5], drift: [4, 8.5], burst: [4, 9] },
    spin: 0.9,
    glitter: { idle: 6, hover: 14 },
  },
} satisfies Record<string, Mood>;

export type MagicSparkleMood = keyof typeof MOODS;

type Kind = "glitter" | "drift" | "burst";
type Item = {
  p: Particle;
  live: boolean;
  kind: Kind;
  x: number; // relative to the pill centre
  y: number;
  vx: number;
  vy: number;
  size: number; // radius at full scale, px
  spin: number;
  age: number;
  life: number;
  seed: number;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Colour at t (0..1) along a list of hex stops. */
function ramp(stops: number[], t: number) {
  const f = clamp01(t) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(f));
  const k = f - i;
  const a = stops[i];
  const b = stops[i + 1];
  const ch = (shift: number) => {
    const from = (a >> shift) & 255;
    return Math.round(from + (((b >> shift) & 255) - from) * k);
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export default function MagicSparkleButton({
  mood = "magic",
  children,
  onClick,
  className,
}: {
  /** Particle style: violet sparkles, rising lava embers or falling frost flakes. */
  mood?: MagicSparkleMood;
  children?: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  className?: string;
}) {
  const m: Mood = MOODS[mood];
  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef(false);
  const burstRef = useRef<((x: number, y: number) => void) | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const host = hostRef.current;
    if (!wrap || !host) return;
    const cfg: Mood = MOODS[mood];

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let app: Application | null = null;
    let ro: ResizeObserver | null = null;
    let io: IntersectionObserver | null = null;

    (async () => {
      const PIXI = await import("pixi.js");
      if (disposed) return;

      const pixi = new PIXI.Application();
      await pixi.init({
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        width: wrap.offsetWidth + PAD * 2,
        height: wrap.offsetHeight + PAD * 2,
        autoStart: false,
      });
      if (disposed) {
        pixi.destroy(true, { children: true, texture: true });
        return;
      }
      app = pixi;
      // Pixi owns its canvas, so a remount never reuses a destroyed WebGL context.
      pixi.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
      host.appendChild(pixi.canvas);

      // ---- textures: white shapes, tinted per particle ----
      const R = TEX_R;
      const draw: Record<Shape, () => InstanceType<typeof PIXI.Graphics>> = {
        star: () => {
          const k = R * 0.12; // how pinched the sides are
          return new PIXI.Graphics()
            .moveTo(0, -R)
            .quadraticCurveTo(k, -k, R, 0)
            .quadraticCurveTo(k, k, 0, R)
            .quadraticCurveTo(-k, k, -R, 0)
            .quadraticCurveTo(-k, -k, 0, -R)
            .fill(0xffffff);
        },
        ember: () => {
          // Soft glow: stacked translucent discs, with a solid hot core.
          const g = new PIXI.Graphics();
          for (let i = 0; i < 10; i++) g.circle(0, 0, R * (1 - i / 10)).fill({ color: 0xffffff, alpha: 0.07 });
          return g.circle(0, 0, R * 0.32).fill(0xffffff);
        },
        flake: () => {
          const g = new PIXI.Graphics();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const c = Math.cos(a);
            const s = Math.sin(a);
            g.moveTo(0, 0).lineTo(c * R * 0.92, s * R * 0.92);
            for (const t of [0.42, 0.68]) {
              const bx = c * R * t;
              const by = s * R * t;
              const len = R * (t === 0.42 ? 0.3 : 0.2);
              for (const d of [-0.75, 0.75]) g.moveTo(bx, by).lineTo(bx + Math.cos(a + d) * len, by + Math.sin(a + d) * len);
            }
          }
          return g.stroke({ width: R * 0.13, color: 0xffffff, cap: "round" });
        },
      };

      const pools = {} as Record<Shape, Item[]>;
      for (const shape of new Set(Object.values(cfg.shapes))) {
        const g = draw[shape]();
        const texture = pixi.renderer.generateTexture({ target: g, resolution: 2, antialias: true });
        g.destroy();
        const container: ParticleContainer = new PIXI.ParticleContainer({
          texture,
          dynamicProperties: { position: true, rotation: true, vertex: true, color: true },
        });
        if (shape === "ember") container.blendMode = "add"; // embers glow where they overlap
        pixi.stage.addChild(container);
        pools[shape] = Array.from({ length: POOL }, () => {
          const p = new PIXI.Particle({ texture, anchorX: 0.5, anchorY: 0.5, alpha: 0, scaleX: 0, scaleY: 0 });
          container.addParticle(p);
          return { p, live: false, kind: "drift", x: 0, y: 0, vx: 0, vy: 0, size: 0, spin: 0, age: 0, life: 0, seed: 0 };
        });
        container.update();
      }
      const all = Object.values(pools).flat();

      // ---- geometry ----
      let W = 0;
      let H = 0;
      let hw = 0; // pill half width / height (radius = hh)
      let hh = 0;
      const resize = () => {
        const bw = wrap.offsetWidth;
        const bh = wrap.offsetHeight;
        W = bw + PAD * 2;
        H = bh + PAD * 2;
        hw = bw / 2;
        hh = bh / 2;
        pixi.renderer.resize(W, H);
      };
      resize();

      /** Signed distance from a point (relative to the pill centre) to the pill: < 0 inside. */
      const sdf = (px: number, py: number) => {
        const qx = Math.abs(px) - (hw - hh);
        const qy = Math.abs(py);
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - hh;
      };

      /** A random point on the pill outline plus its outward normal, leaning toward `bias`. */
      const onOutline = () => {
        const straight = Math.max(0, hw - hh) * 2;
        const arc = Math.PI * hh;
        let u = Math.random() * (straight * 2 + arc * 2);
        let o: { x: number; y: number; nx: number; ny: number };
        if (u < straight) o = { x: -hw + hh + u, y: -hh, nx: 0, ny: -1 };
        else if ((u -= straight) < straight) o = { x: -hw + hh + u, y: hh, nx: 0, ny: 1 };
        else {
          u -= straight;
          const right = u < arc;
          const a = (right ? u : u - arc) / hh - Math.PI / 2; // -90° → 90° around a cap
          const nx = Math.cos(a) * (right ? 1 : -1);
          const ny = Math.sin(a);
          o = { x: (right ? hw - hh : -(hw - hh)) + nx * hh, y: ny * hh, nx, ny };
        }
        // Mirror most points onto the preferred edge (lava leaves the top, frost the bottom).
        if (cfg.bias !== 0 && Math.sign(o.ny) !== cfg.bias && Math.random() < 0.8) {
          o.y = -o.y;
          o.ny = -o.ny;
        }
        return o;
      };

      const take = (kind: Kind, tint: number) => {
        const st = pools[cfg.shapes[kind]].find((x) => !x.live);
        if (!st) return null;
        st.live = true;
        st.kind = kind;
        st.age = 0;
        st.seed = Math.random() * 100;
        st.p.tint = tint;
        st.p.rotation = rand(-Math.PI, Math.PI);
        st.spin = rand(-cfg.spin, cfg.spin);
        return st;
      };

      const spawnDrift = () => {
        const st = take("drift", cfg.ageTint ? cfg.ageTint[0] : pick(cfg.outside));
        if (!st) return;
        const o = onOutline();
        const [lo, hi] = hoverRef.current ? cfg.speed.hover : cfg.speed.idle;
        const turn = rand(-0.6, 0.6);
        const nx = o.nx * Math.cos(turn) - o.ny * Math.sin(turn);
        const ny = o.nx * Math.sin(turn) + o.ny * Math.cos(turn);
        const v = rand(lo, hi);
        const boost = hoverRef.current ? 1.5 : 1;
        Object.assign(st, {
          x: o.x - o.nx * 2,
          y: o.y - o.ny * 2,
          vx: nx * v,
          vy: ny * v + cfg.lift * boost * rand(0.7, 1.3),
          size: rand(...cfg.size.drift),
          life: cfg.driftLife ? rand(...cfg.driftLife) : Infinity,
        });
      };

      const spawnGlitter = () => {
        const st = take("glitter", pick(cfg.inside));
        if (!st) return;
        const rx = Math.max(4, hw - hh * 0.55);
        Object.assign(st, {
          x: rand(-rx, rx),
          y: rand(-hh * 0.62, hh * 0.62),
          vx: 0,
          vy: rand(...cfg.glitterRise),
          size: rand(...cfg.size.glitter),
          life: rand(1.1, 2.4),
        });
      };

      burstRef.current = (bx, by) => {
        if (reduced) return;
        for (let i = 0; i < 30; i++) {
          const tint = cfg.ageTint ? cfg.ageTint[0] : pick(i % 3 === 0 ? cfg.inside : cfg.outside);
          const st = take("burst", tint);
          if (!st) break;
          const a = (i / 30) * Math.PI * 2 + rand(-0.15, 0.15);
          const v = rand(110, 260);
          Object.assign(st, {
            x: bx - hw, // to pill-centred coordinates
            y: by - hh,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v,
            size: rand(...cfg.size.burst),
            spin: cfg.spin ? rand(-6, 6) : 0,
            life: rand(0.6, 1.1),
          });
        }
      };

      let spawnDebt = 0;
      pixi.ticker.add((ticker) => {
        const dt = Math.min(0.05, ticker.deltaMS / 1000);
        const hover = hoverRef.current;

        spawnDebt += (hover ? cfg.rate.hover : cfg.rate.idle) * dt;
        while (spawnDebt >= 1) {
          spawnDebt -= 1;
          spawnDrift();
        }
        let glitterLive = 0;
        for (const st of all) if (st.live && st.kind === "glitter") glitterLive++;
        if (glitterLive < (hover ? cfg.glitter.hover : cfg.glitter.idle) && Math.random() < 0.35) spawnGlitter();

        const cx = W / 2;
        const cy = H / 2;
        const drag = Math.pow(0.04, dt); // burst particles lose ~96% of their speed per second

        for (const st of all) {
          if (!st.live) continue;
          st.age += dt;
          if (st.kind === "burst") {
            st.vx *= drag;
            st.vy = st.vy * drag + cfg.burstGravity * dt;
          }
          const sway = cfg.sway && st.kind !== "burst" ? Math.sin(st.age * 2.4 + st.seed) * cfg.sway : 0;
          st.x += (st.vx + sway) * dt;
          st.y += st.vy * dt;
          st.p.rotation += st.spin * dt;

          const px = st.x + cx;
          const py = st.y + cy;
          const t = st.life === Infinity ? 0 : st.age / st.life;
          let scale = 0;
          let alpha = 1;
          if (t >= 1) st.live = false;
          else if (st.kind === "glitter") {
            scale = Math.sin(Math.PI * t); // twinkle: 0 → 1 → 0
          } else if (st.kind === "drift") {
            const edge = Math.min(px, py, W - px, H - py);
            if (edge < 0) st.live = false;
            else {
              const grow = clamp01(sdf(st.x, st.y) / EDGE_FADE); // 0 at the outline
              scale = Math.min(grow, clamp01(edge / EDGE_FADE)) * Math.min(1, st.age / 0.35);
              if (st.life !== Infinity) scale *= Math.pow(1 - t, 0.6); // embers shrink as they cool
              if (cfg.flicker) alpha = 1 - cfg.flicker * (0.5 + 0.5 * Math.sin(st.age * 23 + st.seed));
            }
          } else {
            scale = 1 - t * t;
            alpha = 1 - t;
          }
          // Lava cools from white-hot to deep red over each ember's life.
          if (cfg.ageTint && st.kind !== "glitter" && st.live) st.p.tint = ramp(cfg.ageTint, t);

          const sc = st.live ? (st.size * scale) / TEX_R : 0;
          st.p.x = px;
          st.p.y = py;
          st.p.scaleX = sc;
          st.p.scaleY = sc;
          st.p.alpha = sc > 0.002 ? alpha : 0;
        }
      });

      ro = new ResizeObserver(resize);
      ro.observe(wrap);
      io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !reduced) pixi.ticker.start();
        else pixi.ticker.stop();
      });
      io.observe(wrap);
    })();

    return () => {
      disposed = true;
      ro?.disconnect();
      io?.disconnect();
      burstRef.current = null;
      app?.destroy(true, { children: true, texture: true });
      app = null;
    };
  }, [mood]);

  return (
    <div className="grid place-items-center p-16">
      <div
        ref={wrapRef}
        className={`group relative inline-grid transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.04] active:scale-[0.96] active:duration-100 ${className ?? ""}`}
      >
        {/* Pill body, with a sheen that sweeps across on hover. */}
        <span aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden rounded-full ${m.body}`}>
          {m.flow && (
            <span
              className="msb-flow absolute inset-0 rounded-full"
              style={{ background: m.flow, backgroundSize: "300% 100%" }}
            />
          )}
          <span className="absolute inset-y-0 -left-1/2 w-1/3 -translate-x-full skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-[900ms] ease-out group-hover:translate-x-[520%]" />
        </span>

        <div ref={hostRef} aria-hidden className="pointer-events-none absolute" style={{ inset: -PAD }} />

        <button
          type="button"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const sx = r.width / e.currentTarget.offsetWidth || 1; // undo the hover scale
            burstRef.current?.((e.clientX - r.left) / sx, (e.clientY - r.top) / sx);
            onClick?.(e);
          }}
          onPointerEnter={() => (hoverRef.current = true)}
          onPointerLeave={() => (hoverRef.current = false)}
          className={`relative flex h-12 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-7 text-[15px] font-medium tracking-[-0.01em] outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2 focus-visible:ring-offset-background ${m.text}`}
        >
          <m.Icon className="size-4 transition-transform duration-500 group-hover:-rotate-12" strokeWidth={2} />
          {children ?? m.label}
        </button>
      </div>
      {m.flow && (
        <style>{`.msb-flow{animation:msb-flow 7s linear infinite}@keyframes msb-flow{from{background-position:0% 50%}to{background-position:300% 50%}}@media (prefers-reduced-motion:reduce){.msb-flow{animation:none}}`}</style>
      )}
    </div>
  );
}
