"use client";

/**
 * A viewer card for generative "clips": each slide is a live shader driven by the
 * card's own clock, so play/pause, the scrubber and the timer behave like video.
 * Slides change with a directional blur-swipe, controls auto-hide, and the card
 * expands in place to fullscreen (the same element grows, so nothing restarts).
 *
 * Keys (when focused or expanded): Space play/pause · ←/→ previous/next ·
 * F expand · Esc collapse. Swipe left/right on touch.
 */

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
  type Variants,
} from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import SilkShader, { type SilkLook } from "./silk-shader";

export type MediaItem = {
  title: string;
  look: SilkLook;
  /** Clip length in seconds; the viewer moves on when it ends. */
  duration?: number;
  /** Small chip next to the back button. */
  label?: string;
  /** Where "Visit site" goes. Hidden when omitted. */
  href?: string;
};

const DEFAULT_DURATION = 6;

const IDLE_MS = 2200; // controls hide after this long without pointer movement
const RADIUS = 28;

const formatTime = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const glass =
  "bg-white/70 text-neutral-900 backdrop-blur-xl backdrop-saturate-150 shadow-[0_1px_0_rgba(255,255,255,0.6)_inset,0_4px_16px_rgba(0,0,0,0.12)]";
const darkGlass =
  "bg-black/35 text-white backdrop-blur-xl backdrop-saturate-150 shadow-[0_1px_0_rgba(255,255,255,0.12)_inset]";

export default function MediaViewer({
  items,
  onBack,
  className = "",
}: {
  items: MediaItem[];
  onBack?: () => void;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [awake, setAwake] = useState(true); // pointer moved recently
  const [scrubbing, setScrubbing] = useState(false);
  const [second, setSecond] = useState(0); // whole seconds, for the clock
  const [flash, setFlash] = useState<{ id: number; playing: boolean } | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const clock = useRef(0); // seconds into the current clip
  const trackRef = useRef<HTMLDivElement>(null);
  const idleTimer = useRef<number>(0);
  const progress = useMotionValue(0);
  const fill = useTransform(progress, (p) => `${p * 100}%`);

  const item = items[index];
  const duration = item.duration ?? DEFAULT_DURATION;
  const panned = useRef(false);
  const getTime = useCallback(() => clock.current, []);
  const showControls = !playing || awake || scrubbing;

  // ---- navigation ---------------------------------------------------------
  const go = useCallback(
    (step: number) => {
      setDir(step);
      setIndex((i) => (i + step + items.length) % items.length);
      clock.current = 0;
      progress.set(0);
      setSecond(0);
    },
    [items.length, progress],
  );
  const goTo = (i: number) => {
    if (i === index) return;
    go(i > index ? 1 : -1);
    setIndex(i);
  };

  // ---- playback: the card's own clock ---------------------------------------
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!playing || scrubbing) return;
      clock.current += dt;
      if (clock.current >= duration) {
        go(1);
        return;
      }
      progress.set(clock.current / duration);
      const s = Math.floor(clock.current);
      setSecond((prev) => (prev === s ? prev : s));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, scrubbing, duration, go, progress]);

  const togglePlay = useCallback(() => {
    setPlaying((p) => {
      setFlash({ id: Date.now(), playing: !p });
      return !p;
    });
  }, []);

  // ---- controls visibility ------------------------------------------------
  const wake = useCallback(() => {
    setAwake(true);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setAwake(false), IDLE_MS);
  }, []);
  useEffect(() => {
    idleTimer.current = window.setTimeout(() => setAwake(false), IDLE_MS);
    return () => window.clearTimeout(idleTimer.current);
  }, []);

  // ---- expand -------------------------------------------------------------
  useEffect(() => {
    if (!expanded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    rootRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prev;
    };
  }, [expanded]);

  // ---- scrubber -----------------------------------------------------------
  const seekTo = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const r = track.getBoundingClientRect();
    // Stop just short of the end so a scrub to 100% doesn't skip the clip.
    const ratio = Math.min(0.999, Math.max(0, (clientX - r.left) / r.width));
    progress.set(ratio);
    clock.current = ratio * duration;
    setSecond(Math.floor(clock.current));
  };
  const onScrubDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrubbing(true);
    seekTo(e.clientX);
  };
  const onScrubMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (scrubbing) seekTo(e.clientX);
  };
  const onScrubUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    setScrubbing(false);
  };

  // ---- keyboard & swipe ---------------------------------------------------
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = e.key;
    if (k === " " || k === "k") togglePlay();
    else if (k === "ArrowRight") go(1);
    else if (k === "ArrowLeft") go(-1);
    else if (k === "f") setExpanded((x) => !x);
    else if (k === "Escape" && expanded) setExpanded(false);
    else return;
    e.preventDefault();
    wake();
  };
  const onPanEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 50 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return;
    go(info.offset.x < 0 ? 1 : -1);
  };

  // ---- motion -------------------------------------------------------------
  const slide: Variants = reduce
    ? {
        enter: { opacity: 0 },
        center: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        enter: (d: number) => ({ x: `${d * 14}%`, scale: 1.08, opacity: 0, filter: "blur(14px)" }),
        center: { x: 0, scale: 1, opacity: 1, filter: "blur(0px)" },
        exit: (d: number) => ({ x: `${d * -14}%`, scale: 0.96, opacity: 0, filter: "blur(10px)" }),
      };
  const spring = { type: "spring", stiffness: 260, damping: 32, mass: 0.9 } as const;
  const fade = { duration: 0.25, ease: [0.22, 1, 0.36, 1] } as const;

  return (
    <div className={`relative aspect-[3/4] w-full max-w-[420px] ${className}`}>
      <AnimatePresence>
        {expanded && (
          <motion.div
            key="backdrop"
            className="fixed inset-0 z-[99] bg-black"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={fade}
            onClick={() => setExpanded(false)}
          />
        )}
      </AnimatePresence>

      <motion.div
        ref={rootRef}
        layout
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={`${item.title}, clip ${index + 1} of ${items.length}`}
        onKeyDown={onKeyDown}
        onPointerMove={wake}
        onPointerLeave={() => playing && setAwake(false)}
        initial={false}
        animate={{ borderRadius: expanded ? 0 : RADIUS }}
        transition={{ layout: { type: "spring", stiffness: 220, damping: 30 }, borderRadius: { duration: 0.3 } }}
        className={`isolate overflow-hidden bg-neutral-950 text-white outline-none select-none focus-visible:ring-2 focus-visible:ring-white/70 ${
          expanded ? "fixed inset-0 z-[100]" : "absolute inset-0 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)]"
        }`}
        style={{ cursor: showControls ? "default" : "none" }}
      >
        {/* media */}
        <motion.div
          className="absolute inset-0 touch-pan-y"
          onPanStart={() => (panned.current = true)}
          onPanEnd={onPanEnd}
          onClick={() => {
            // A swipe ends in a click too; only a plain tap toggles playback.
            if (panned.current) panned.current = false;
            else togglePlay();
          }}
        >
          <AnimatePresence initial={false} custom={dir}>
            <motion.div
              key={item.title}
              custom={dir}
              variants={slide}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ x: spring, scale: spring, opacity: { duration: 0.35 }, filter: { duration: 0.4 } }}
              className="absolute inset-0"
            >
              <SilkShader look={item.look} getTime={getTime} />
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* scrims keep the controls legible on bright footage */}
        <motion.div
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-black/45 to-transparent"
          animate={{ opacity: showControls ? 1 : 0 }}
          transition={fade}
        />
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-black/60 via-black/25 to-transparent"
          animate={{ opacity: showControls ? 1 : 0 }}
          transition={fade}
        />

        {/* centre play/pause feedback */}
        <AnimatePresence>
          {flash && (
            <motion.div
              key={flash.id}
              className={`pointer-events-none absolute top-1/2 left-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${darkGlass}`}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 1, 0], scale: [0.6, 1, 1.25] }}
              transition={{ duration: 0.6, times: [0, 0.25, 1], ease: "easeOut" }}
              onAnimationComplete={() => setFlash(null)}
            >
              {flash.playing ? <Play className="size-7 fill-white" /> : <Pause className="size-7 fill-white" />}
            </motion.div>
          )}
        </AnimatePresence>

        {/* controls */}
        <motion.div
          className="pointer-events-none absolute inset-0"
          animate={{ opacity: showControls ? 1 : 0 }}
          transition={fade}
        >
          {/* top row */}
          <motion.div
            className="absolute top-4 left-4 flex items-center gap-2"
            animate={{ y: showControls ? 0 : -8 }}
            transition={spring}
          >
            <button
              type="button"
              aria-label={expanded ? "Collapse" : "Back"}
              onClick={() => (expanded ? setExpanded(false) : onBack?.())}
              className="pointer-events-auto grid size-12 place-items-center rounded-2xl bg-white text-neutral-900 shadow-[0_4px_16px_rgba(0,0,0,0.18)] transition-transform active:scale-90"
            >
              <ArrowLeft className="size-6" strokeWidth={2} />
            </button>
            <AnimatePresence mode="popLayout" initial={false}>
              {item.label && (
                <motion.span
                  key={item.label}
                  initial={{ opacity: 0, filter: "blur(6px)", x: -6 }}
                  animate={{ opacity: 1, filter: "blur(0px)", x: 0 }}
                  exit={{ opacity: 0, filter: "blur(6px)", x: 6 }}
                  transition={fade}
                  className={`flex h-10 items-center rounded-2xl px-4 text-[15px] font-medium ${darkGlass}`}
                >
                  {item.label}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>

          {/* side arrows */}
          {(
            [
              { step: -1, side: "left-4", Icon: ChevronLeft, label: "Previous clip", hide: -8 },
              { step: 1, side: "right-4", Icon: ChevronRight, label: "Next clip", hide: 8 },
            ] as const
          ).map(({ step, side, Icon, label, hide }) => (
            <motion.button
              key={step}
              type="button"
              aria-label={label}
              onClick={() => go(step)}
              animate={{ x: showControls ? 0 : hide }}
              transition={spring}
              whileTap={{ scale: 0.88 }}
              className={`pointer-events-auto absolute top-1/2 ${side} grid size-10 -translate-y-1/2 place-items-center rounded-xl bg-white/95 text-neutral-900 shadow-[0_4px_14px_rgba(0,0,0,0.18)]`}
            >
              <Icon className="size-5" strokeWidth={1.75} />
            </motion.button>
          ))}

          {/* bottom */}
          <motion.div
            className="absolute inset-x-0 bottom-0 flex flex-col gap-3 px-4 pb-4"
            animate={{ y: showControls ? 0 : 10 }}
            transition={spring}
          >
            <div className="flex items-center gap-3 px-2">
              <button
                type="button"
                aria-label={playing ? "Pause" : "Play"}
                onClick={togglePlay}
                className="pointer-events-auto grid size-8 place-items-center transition-transform active:scale-85"
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={playing ? "pause" : "play"}
                    initial={{ opacity: 0, scale: 0.5, filter: "blur(4px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.5, filter: "blur(4px)" }}
                    transition={{ duration: 0.18 }}
                  >
                    {playing ? (
                      <Pause className="size-5 fill-white" strokeWidth={0} />
                    ) : (
                      <Play className="size-5 fill-white" strokeWidth={0} />
                    )}
                  </motion.span>
                </AnimatePresence>
              </button>
              <p className="text-[15px] font-semibold tabular-nums">
                {formatTime(second)}
                <span className="font-medium text-white/65"> / {formatTime(duration)}</span>
              </p>
            </div>

            {/* scrubber: generous hit area, thin visual track */}
            <div
              ref={trackRef}
              role="slider"
              tabIndex={-1}
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={second}
              onPointerDown={onScrubDown}
              onPointerMove={onScrubMove}
              onPointerUp={onScrubUp}
              onPointerCancel={onScrubUp}
              className="group/track pointer-events-auto relative mx-2 flex h-5 cursor-pointer touch-none items-center"
            >
              <div
                className={`relative h-[3px] w-full overflow-hidden rounded-full bg-white/30 transition-[height] duration-200 group-hover/track:h-[5px] ${
                  scrubbing ? "h-[5px]" : ""
                }`}
              >
                <motion.div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: fill }} />
              </div>
              <motion.div
                className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.35)] transition-transform duration-200 group-hover/track:scale-125 ${
                  scrubbing ? "scale-150" : ""
                }`}
                style={{ left: fill }}
              />
            </div>

            <div className="relative flex items-center justify-between">
              {item.href ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className={`pointer-events-auto flex h-12 items-center gap-2 rounded-2xl px-5 text-[15px] font-medium transition-transform active:scale-95 ${glass}`}
                >
                  <ArrowUpRight className="size-[18px]" strokeWidth={2} />
                  Visit site
                </a>
              ) : (
                <span />
              )}

              <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5" role="tablist">
                {items.map((it, i) => (
                  <button
                    key={it.title}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    aria-label={`Clip ${i + 1}: ${it.title}`}
                    onClick={() => goTo(i)}
                    className="pointer-events-auto grid size-4 place-items-center"
                  >
                    <motion.span
                      className="block h-1.5 rounded-full bg-white"
                      animate={{ width: i === index ? 16 : 6, opacity: i === index ? 1 : 0.55 }}
                      transition={spring}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-label={expanded ? "Exit fullscreen" : "Fullscreen"}
                onClick={() => setExpanded((x) => !x)}
                className={`pointer-events-auto grid size-12 place-items-center rounded-2xl transition-transform active:scale-90 ${glass}`}
              >
                {expanded ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
              </button>
            </div>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}
