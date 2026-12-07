/**
 * An image gallery that swaps photos with a train of nested colour blocks sweeping in from one corner, the new photo riding in last.
 */
"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export type LayeredWipeImage = {
  src: string;
  alt: string;
  /** Large caption, e.g. the place or title. */
  title?: string;
  /** Small line under the title. */
  meta?: string;
};

export type LayeredWipeCorner =
  | "bottom-left"
  | "bottom-right"
  | "top-left"
  | "top-right";

/**
 * Five-layer palettes. Each keeps the light / dark alternation the effect relies on:
 * a bright lead, a pale gap, a deep middle, a soft accent and a near-black tail, so
 * neighbouring layers always read as separate bands.
 */
export const LAYERED_WIPE_PRESETS = {
  ember: ["#ff5a1f", "#f5efe6", "#7a1f2b", "#ffb36b", "#1a1012"],
  tide: ["#2f6bff", "#eef2f7", "#0f2a5c", "#8fd3ff", "#0b1020"],
  bloom: ["#ff4fa3", "#fbf1f4", "#5b1a4a", "#ffc2dd", "#170c14"],
  mono: ["#e8e8e3", "#ffffff", "#5c5c58", "#c9c9c2", "#111111"],
} as const;

export type LayeredWipePreset = keyof typeof LAYERED_WIPE_PRESETS;

const DIR = "/transitions/layered-wipe-gallery";

export const LAYERED_WIPE_DEFAULT_IMAGES: LayeredWipeImage[] = [
  { src: `${DIR}/threshold.webp`, alt: "Sunlit white concrete walls and openings", title: "Threshold", meta: "Light study, 10:40" },
  { src: `${DIR}/parapet.webp`, alt: "White building edge against a deep blue sky", title: "Parapet", meta: "Hard shadow, noon" },
  { src: `${DIR}/stairwell.webp`, alt: "Zigzag stair cut into a white facade", title: "Stairwell", meta: "One figure, four flights" },
  { src: `${DIR}/cantilever.webp`, alt: "Interlocking raw concrete volumes", title: "Cantilever", meta: "Board-formed concrete" },
  { src: `${DIR}/monolith.webp`, alt: "Figure in red below brutalist concrete forms", title: "Monolith", meta: "Scale, in red" },
  { src: `${DIR}/terrace.webp`, alt: "Concrete terraces and stairs of a brutalist block", title: "Terrace", meta: "Grid and steps" },
];

/*
 * Timing, measured from the original player and kept as-is:
 *   per-layer base 790 ms at speed 0.4  -> 1975 ms
 *   layers are spaced 0.1 of a layer's travel apart (the "gap")
 *   the whole train is ONE power3.inOut curve: head runs -1 -> tail
 *   duration = 1975 * (1 + tail) / 2   -> 1481.25 ms with 5 layers
 * One curve for the whole train (not one tween per layer) is what makes the layers
 * spread apart in the middle of the move and bunch up at both ends.
 */
const BASE_MS = 1975;
const GAP = 0.1;
const FADE_MS = 400;

const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;

const ORIGIN: Record<LayeredWipeCorner, { x: number; y: number; origin: string }> = {
  "bottom-left": { x: -1, y: 1, origin: "0% 100%" },
  "bottom-right": { x: 1, y: 1, origin: "100% 100%" },
  "top-left": { x: -1, y: -1, origin: "0% 0%" },
  "top-right": { x: 1, y: -1, origin: "100% 0%" },
};

export type LayeredWipeGalleryProps = {
  images?: LayeredWipeImage[];
  /** Layer colours, first one sweeps in first. Overrides `preset`. Any count works. */
  colors?: string[];
  preset?: LayeredWipePreset;
  /** The corner the blocks grow from. */
  corner?: LayeredWipeCorner;
  /** Milliseconds a photo stays before advancing. 0 turns autoplay off. */
  autoplay?: number;
  /** Multiplies playback speed. 1 = the original timing. */
  speed?: number;
  /** Show the title / counter overlay. */
  showCaption?: boolean;
  className?: string;
  style?: CSSProperties;
};

export default function LayeredWipeGallery({
  images = LAYERED_WIPE_DEFAULT_IMAGES,
  colors,
  preset = "ember",
  corner = "bottom-left",
  autoplay = 4200,
  speed = 1,
  showCaption = true,
  className,
  style,
}: LayeredWipeGalleryProps) {
  const palette = useMemo(
    () => colors ?? [...LAYERED_WIPE_PRESETS[preset]],
    [colors, preset],
  );
  const count = images.length;

  const root = useRef<HTMLDivElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const car = useRef<HTMLDivElement>(null);
  const carImg = useRef<HTMLImageElement>(null);
  const progress = useRef<HTMLSpanElement>(null);

  // `shown` is the photo underneath; `caption` flips once the first layer covers the frame.
  const [shown, setShown] = useState(0);
  const [caption, setCaption] = useState(0);
  const [incoming, setIncoming] = useState<number | null>(null);

  const state = useRef({
    current: 0,
    busy: false,
    pending: null as number | null,
    visible: true,
    hovered: false,
    reduced: false,
  });
  const timeline = useRef<gsap.core.Tween | null>(null);
  const timer = useRef<gsap.core.Tween | null>(null);

  // Puts every layer at `head` on the train. at = head - offset; at <= -1 is still
  // outside the frame, at >= 0 covers it fully. Blocks translate along the diagonal;
  // the photo car scales from the corner instead, which is what the original's
  // "fit the new photo into the revealed rect" works out to on a same-aspect rect.
  const place = useCallback(
    (head: number) => {
      const o = ORIGIN[corner];
      layers.current.forEach((el, k) => {
        if (!el) return;
        const at = clamp(head - k * GAP, -1, 0);
        el.style.transform = `translate3d(${o.x * -at * 100}%, ${o.y * -at * 100}%, 0)`;
        el.style.visibility = at <= -1 ? "hidden" : "visible";
      });
      const c = car.current;
      if (c) {
        const at = clamp(head - palette.length * GAP, -1, 0);
        c.style.transform = `scale(${1 + at})`;
        c.style.visibility = at <= -1 ? "hidden" : "visible";
      }
    },
    [corner, palette.length],
  );

  // Tweens made in handlers are killed explicitly in the cleanup below.
  const restartTimer = () => {
    timer.current?.kill();
    timer.current = null;
    const bar = progress.current;
    if (bar) gsap.set(bar, { scaleX: 0 });
    if (!autoplay || count < 2) return;
    timer.current = gsap.to(bar ?? {}, {
      scaleX: 1,
      duration: autoplay / 1000,
      ease: "none",
      paused: !state.current.visible || state.current.hovered,
      onComplete: () => go((state.current.current + 1) % count),
    });
  };

  const syncTimer = () => {
    const t = timer.current;
    if (!t) return;
    const s = state.current;
    if (s.visible && !s.hovered && !s.busy) t.play();
    else t.pause();
  };

  const go = (to: number) => {
    const s = state.current;
    if (count < 2) return;
    const target = ((to % count) + count) % count;
    if (s.busy) {
      // Don't cut a run short (it would snap back); run to the latest request after.
      s.pending = target;
      return;
    }
    if (target === s.current) return;
    s.busy = true;
    timer.current?.pause();

    const finish = () => {
      s.current = target;
      setShown(target);
      setCaption(target);
      // Hold the overlay one frame so the photo underneath has painted.
      requestAnimationFrame(() => {
        setIncoming(null);
        place(-1);
        layers.current.forEach((el) => el && (el.style.willChange = ""));
        s.busy = false;
        const next = s.pending;
        s.pending = null;
        if (next !== null && next !== s.current) go(next);
        else restartTimer();
      });
    };

    setIncoming(target);
    const img = carImg.current;
    const ready = img
      ? (img.src.endsWith(images[target].src)
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
              img.src = images[target].src;
            })
        ).then(() => img.decode?.().catch(() => {}))
      : Promise.resolve();

    ready.then(() => {
      if (!root.current) return;
      if (s.reduced) {
        // Reduced motion: no sweeping blocks, just crossfade the new photo in.
        const c = car.current;
        if (!c) return finish();
        c.style.transform = "none";
        c.style.visibility = "visible";
        setCaption(target);
        timeline.current = gsap.fromTo(
          c,
          { opacity: 0 },
          {
            opacity: 1,
            duration: FADE_MS / 1000,
            ease: "power1.inOut",
            onComplete: finish,
          },
        );
        return;
      }
      layers.current.forEach((el) => el && (el.style.willChange = "transform"));
      const tail = palette.length * GAP;
      const proxy = { head: -1 };
      let flipped = false;
      place(-1);
      timeline.current = gsap.to(proxy, {
        head: tail,
        duration: (BASE_MS * (1 + tail)) / 2 / 1000 / Math.max(0.05, speed),
        ease: "power3.inOut",
        onUpdate: () => {
          place(proxy.head);
          if (!flipped && proxy.head >= 0) {
            flipped = true;
            setCaption(target);
          }
        },
        onComplete: finish,
      });
    });
  };

  // Setup: reduced motion, offscreen pause, preload, and full cleanup on unmount.
  useGSAP(
    () => {
      const s = state.current;
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      s.reduced = mq.matches;
      const onMq = () => (s.reduced = mq.matches);
      mq.addEventListener("change", onMq);

      const io = new IntersectionObserver(
        ([e]) => {
          s.visible = e.isIntersecting && !document.hidden;
          syncTimer();
        },
        { threshold: 0.2 },
      );
      if (root.current) io.observe(root.current);
      const onVis = () => {
        if (document.hidden) s.visible = false;
        else if (root.current) {
          const r = root.current.getBoundingClientRect();
          s.visible = r.bottom > 0 && r.top < window.innerHeight;
        }
        syncTimer();
      };
      document.addEventListener("visibilitychange", onVis);

      const preload = images.map((im) => {
        const i = new Image();
        i.src = im.src;
        return i;
      });

      place(-1);
      restartTimer();

      return () => {
        mq.removeEventListener("change", onMq);
        io.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        timeline.current?.kill();
        timer.current?.kill();
        preload.forEach((i) => (i.src = ""));
      };
    },
    { dependencies: [images, autoplay, place], scope: root, revertOnUpdate: true },
  );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(state.current.current + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(state.current.current - 1);
    }
  };

  const setHover = (v: boolean) => {
    state.current.hovered = v;
    syncTimer();
  };

  const o = ORIGIN[corner];
  const cap = images[caption] ?? images[0];
  const pad = (n: number) => String(n).padStart(2, "0");

  if (!count) return null;

  return (
    <div
      ref={root}
      role="region"
      aria-roledescription="carousel"
      aria-label="Photo gallery"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className={`relative aspect-square w-full select-none overflow-hidden bg-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${className ?? ""}`}
      style={style}
    >
      <button
        type="button"
        aria-label="Next photo"
        onClick={() => go(state.current.current + 1)}
        className="absolute inset-0 block h-full w-full cursor-pointer"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[shown].src}
          alt={images[shown].alt}
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
        />

        {palette.map((color, k) => (
          <div
            key={k}
            ref={(el) => {
              layers.current[k] = el;
            }}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: color, visibility: "hidden" }}
          />
        ))}

        <div
          ref={car}
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ transformOrigin: o.origin, visibility: "hidden" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={carImg}
            src={images[incoming ?? (shown + 1) % count].src}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
      </button>

      {showCaption && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/45 to-transparent" />
          <div
            className="pointer-events-none absolute left-3 top-3 text-white"
            aria-live="polite"
          >
            <p className="font-mono text-[10px] tabular-nums text-white/70">
              {pad(caption + 1)} / {pad(count)}
            </p>
            <p className="mt-0.5 text-lg font-medium leading-none tracking-tight sm:text-2xl">
              {cap.title ?? cap.alt}
            </p>
            {cap.meta && (
              <p className="mt-1 text-[11px] text-white/70">{cap.meta}</p>
            )}
          </div>

          <div className="absolute bottom-3 right-3 flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => go(state.current.current - 1)}
              className="grid size-7 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm transition-colors hover:bg-black/55"
            >
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M10 3 5 8l5 5" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => go(state.current.current + 1)}
              className="grid size-7 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm transition-colors hover:bg-black/55"
            >
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="m6 3 5 5-5 5" />
              </svg>
            </button>
          </div>
        </>
      )}

      {autoplay > 0 && count > 1 && (
        <span
          ref={progress}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0"
          style={{ background: palette[0] }}
        />
      )}
    </div>
  );
}
