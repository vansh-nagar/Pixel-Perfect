"use client";

/**
 * A type-specimen wheel for icons: giant icons ride an arc with sheared neighbours cropped at the edges; wheel, drag, arrow keys or hovering the icon index below spin it.
 */

import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Camera01Icon,
  CloudIcon,
  Coffee01Icon,
  Compass01Icon,
  FavouriteIcon,
  FireIcon,
  FlashIcon,
  Globe02Icon,
  HeadphonesIcon,
  Home01Icon,
  Key01Icon,
  Leaf01Icon,
  Mail01Icon,
  Moon02Icon,
  MusicNote01Icon,
  Notification03Icon,
  Rocket01Icon,
  Search01Icon,
  StarIcon,
  Sun03Icon,
} from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

type SpecimenIcon = { name: string; icon: IconSvgElement };

const DEFAULT_ICONS: SpecimenIcon[] = [
  { name: "Home", icon: Home01Icon },
  { name: "Search", icon: Search01Icon },
  { name: "Mail", icon: Mail01Icon },
  { name: "Camera", icon: Camera01Icon },
  { name: "Bell", icon: Notification03Icon },
  { name: "Heart", icon: FavouriteIcon },
  { name: "Star", icon: StarIcon },
  { name: "Sun", icon: Sun03Icon },
  { name: "Moon", icon: Moon02Icon },
  { name: "Cloud", icon: CloudIcon },
  { name: "Leaf", icon: Leaf01Icon },
  { name: "Fire", icon: FireIcon },
  { name: "Flash", icon: FlashIcon },
  { name: "Compass", icon: Compass01Icon },
  { name: "Globe", icon: Globe02Icon },
  { name: "Music", icon: MusicNote01Icon },
  { name: "Headphones", icon: HeadphonesIcon },
  { name: "Rocket", icon: Rocket01Icon },
  { name: "Key", icon: Key01Icon },
  { name: "Coffee", icon: Coffee01Icon },
];

// Motion numbers read from the reference's carousel and slide code.
const MAX_PROGRESS = 3; // slides further than 3 half-widths from centre are clamped (edge-on)
const ARC_DEG = 30; // each half-width of offset swings the slide 30° round the arc
const ARC_SPAN = 0.6; // arc width = 60% of the stage
const LAMBDA_IDLE = 6; // damp rate for index / wheel / key moves
const LAMBDA_DRAG = 80; // damp rate while dragging
const LAMBDA_RELEASE = 12; // damp rate while settling after a drag
const DRAG_MULTIPLIER = 2;
const PROJ_MULTIPLIER = 2;
const WHEEL_STEPS = 6.5; // the pinned section steps 6.5 times over one viewport of scroll
const AUTOPLAY_IDLE_MS = 3000;
const AUTOPLAY_EVERY_MS = 2600;

const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const RAD = Math.PI / 180;

const THEMES = {
  dark: { bg: "#000000", fg: "#ffffff" },
  light: { bg: "#f6f6f6", fg: "#000000" },
};

export default function IconSpecimen({
  icons = DEFAULT_ICONS,
  label = "Pixel Perfect Icons",
  strokeWidth = 1.5,
  theme = "dark",
  autoplay = true,
  className,
}: {
  icons?: SpecimenIcon[];
  /** Accessible name for the carousel. */
  label?: string;
  /** Stroke weight of the giant icons, in 24-unit viewBox units. */
  strokeWidth?: number;
  theme?: keyof typeof THEMES;
  autoplay?: boolean;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const menuItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  // The loop runs inside the effect; the icon index reaches it through this.
  const api = useRef<{ toIndex: (i: number) => void } | null>(null);

  const [active, setActive] = useState(0);

  const count = icons.length;
  // Two copies, like the reference: the index always picks a slide in the
  // first copy, so long jumps spin the wheel the short way round 2×N slides.
  const slideCount = count * 2;
  const colors = THEMES[theme];

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage || count === 0) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Carousel position in slide widths. Moving forward makes it more negative.
    let target = 0;
    let current = 0;
    let lambda = LAMBDA_IDLE;
    let elW = 1;
    let visible = true;
    let raf = 0;
    let last = 0;
    let lastIndex = -1;

    // Drag state (the reference's projection: last frame's movement × 2).
    let dragId: number | null = null;
    let lastX = 0;
    let frameDx = 0;
    let frameDxFresh = false;

    // Wheel state: a pinned 0..1 progress, as if the section were scrolled through.
    let wheelP = 0;
    let wheelStep = 0;

    let lastInput = performance.now();
    let hovering = false;
    let autoTimer = 0;

    const indexOf = (pos: number) => mod(-Math.round(pos), slideCount);

    const layout = () => {
      const { width: W, height: H } = root.getBoundingClientRect();
      elW = Math.max(1, stage.getBoundingClientRect().width);
      root.style.setProperty("--isp-icon", `${Math.min(H * 0.75, W * 0.45)}px`);
      root.style.setProperty("--isp-font", `${clamp((W * 20) / 1440, 10, 20)}px`);
      root.style.setProperty("--isp-side", `${Math.max(12, (W * 40) / 1440)}px`);
    };

    const paint = () => {
      const n = elW * ARC_SPAN;
      for (let i = 0; i < slideCount; i++) {
        const el = slideRefs.current[i];
        if (!el) continue;
        // Slide's raw offset from centre, wrapped round the loop (in slide widths).
        const x = mod(i + current + 2, slideCount) - 2;
        // Progress in half-widths: 0 = centred, ±2 = the neighbours.
        const e = clamp(2 * x, -MAX_PROGRESS, MAX_PROGRESS);
        if (Math.abs(e) >= MAX_PROGRESS - 1e-3) {
          el.style.visibility = "hidden";
          continue;
        }
        const a = e * ARC_DEG * RAD;
        const px = n * 0.7 * Math.sin(a);
        const py = -Math.abs((e ** 3 * n * 0.1) / 2);
        const rx = Math.abs((e * ARC_DEG) / 2);
        const ry = -e * ARC_DEG;
        el.style.visibility = "visible";
        el.style.zIndex = String(Math.floor(100 - Math.abs(e) * 10));
        el.style.transform = `translate3d(${px}px, ${py}px, 0) rotateX(${rx}deg) rotateY(${ry}deg)`;
      }
    };

    const syncIndex = () => {
      const idx = indexOf(target) % count;
      if (idx !== lastIndex) {
        lastIndex = idx;
        setActive(idx);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(now - last, 100) / 1000 : 1 / 60;
      last = now;

      if (reduceMotion.matches) current = target;
      else {
        current += (target - current) * (1 - Math.exp(-lambda * dt));
        if (Math.abs(target - current) < 1e-4) current = target;
      }

      if (!frameDxFresh) frameDx = 0;
      frameDxFresh = false;

      paint();
      if (visible && (current !== target || dragId !== null)) {
        raf = requestAnimationFrame(tick);
      } else last = 0;
    };

    const wake = () => {
      if (!raf && visible) raf = requestAnimationFrame(tick);
    };

    const setTarget = (next: number) => {
      target = next;
      syncIndex();
      wake();
    };

    // Move to slide n along the shorter way round the loop (reference toIndex).
    const toIndex = (n: number) => {
      const t = indexOf(target);
      const forward = mod(n - t, slideCount);
      const dir = Math.sign(forward - slideCount / 2) || -1;
      const steps = dir < 0 ? forward : slideCount - forward;
      setTarget(Math.round(target) + dir * steps);
    };
    const step = (by: number) => toIndex(mod(indexOf(target) + by, slideCount));

    const noteInput = () => {
      lastInput = performance.now();
    };

    api.current = {
      toIndex: (i) => {
        noteInput();
        lambda = LAMBDA_IDLE;
        if (i !== indexOf(target) % count) toIndex(i);
      },
    };

    // Wheel: the reference pins the section for one viewport of scroll and steps
    // one slide each time floor(progress × 6.5) changes. At either end the page
    // scrolls on, so the card never traps the wheel.
    const onWheel = (e: WheelEvent) => {
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      if ((delta < 0 && wheelP <= 0) || (delta > 0 && wheelP >= 1)) return;
      e.preventDefault();
      noteInput();
      wheelP = clamp(wheelP + delta / window.innerHeight, 0, 1);
      const s = clamp(Math.floor(wheelP * WHEEL_STEPS), 0, WHEEL_STEPS);
      if (s !== wheelStep) {
        lambda = LAMBDA_IDLE;
        step(Math.sign(s - wheelStep));
        wheelStep = s;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      noteInput();
      dragId = e.pointerId;
      lastX = e.clientX;
      frameDx = 0;
      lambda = LAMBDA_DRAG;
      stage.setPointerCapture(e.pointerId);
      wake();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== dragId) return;
      noteInput();
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      frameDx += dx;
      frameDxFresh = true;
      setTarget(target + (dx * DRAG_MULTIPLIER) / elW);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== dragId) return;
      dragId = null;
      if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
      // Projection p·r/(1−r) with r = 0.5, then snap to the nearest slide.
      const t = frameDx * PROJ_MULTIPLIER;
      const projected = target + (t * 0.5) / (1 - 0.5) / elW;
      lambda = LAMBDA_RELEASE;
      setTarget(Math.round(projected));
    };

    const onEnter = () => {
      hovering = true;
    };
    const onLeave = () => {
      hovering = false;
    };
    const onRootEnter = () => {
      hovering = true;
    };
    const onRootLeave = () => {
      hovering = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else return;
      e.preventDefault();
      noteInput();
      lambda = LAMBDA_IDLE;
    };

    // Gentle autoplay: one slide every few seconds once nobody is touching it.
    const runAutoplay = () => {
      if (!autoplay || reduceMotion.matches) return;
      autoTimer = window.setInterval(() => {
        if (!visible || hovering || dragId !== null) return;
        if (document.activeElement === root) return;
        if (performance.now() - lastInput < AUTOPLAY_IDLE_MS) return;
        lambda = LAMBDA_IDLE;
        step(1);
      }, AUTOPLAY_EVERY_MS);
    };

    const resize = new ResizeObserver(() => {
      layout();
      paint();
    });
    resize.observe(root);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      }
    });
    io.observe(root);

    layout();
    syncIndex();
    paint();
    runAutoplay();

    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("pointerenter", onRootEnter);
    root.addEventListener("pointerleave", onRootLeave);
    root.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointercancel", onPointerUp);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearInterval(autoTimer);
      resize.disconnect();
      io.disconnect();
      api.current = null;
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("pointerenter", onRootEnter);
      root.removeEventListener("pointerleave", onRootLeave);
      root.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("pointercancel", onPointerUp);
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, [count, slideCount, autoplay]);

  // Index scrub: whichever icon the pointer is over becomes the target.
  const onMenuPointer = (e: ReactPointerEvent<HTMLElement>) => {
    const items = menuItemRefs.current;
    for (let i = 0; i < items.length; i++) {
      const r = items[i]?.getBoundingClientRect();
      if (r && e.clientX >= r.left && e.clientX <= r.right) {
        api.current?.toIndex(i);
        return;
      }
    }
  };

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label={`${label} specimen`}
      className={`relative h-full w-full touch-pan-y overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-current/40 focus-visible:ring-inset ${className ?? ""}`}
      style={{ backgroundColor: colors.bg, color: colors.fg, fontSize: "var(--isp-font)" }}
    >
      {/* Stage: 20/900 from the top, 700/900 tall, side margins 40/1440, like the reference. */}
      <div
        ref={stageRef}
        className="absolute z-0 touch-pan-y"
        style={{
          top: "2.2%",
          height: "77.8%",
          left: "var(--isp-side)",
          right: "var(--isp-side)",
          cursor: "grab",
        }}
      >
        {Array.from({ length: slideCount }, (_, i) => {
          const item = icons[i % count];
          return (
            <div
              key={i}
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              aria-hidden={i % count !== active || i >= count}
              className="absolute inset-0 flex items-center justify-center will-change-transform"
              style={{ backfaceVisibility: "hidden", visibility: "hidden" }}
            >
              <div style={{ width: "var(--isp-icon)", height: "var(--isp-icon)" }}>
                <HugeiconsIcon icon={item.icon} size="100%" strokeWidth={strokeWidth} aria-label={item.name} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Icon index, centred under the stage (the reference's A–Z menu). */}
      <div
        className="absolute z-[2] flex items-end justify-center"
        style={{ left: "var(--isp-side)", right: "var(--isp-side)", bottom: "max(3.6%, 44px)", lineHeight: 1.1, letterSpacing: "-0.02em" }}
      >
        <nav
          ref={menuRef}
          aria-label="Icon index"
          className="relative flex touch-none items-center"
          onPointerDown={onMenuPointer}
          onPointerMove={onMenuPointer}
        >
          {icons.map((item, i) => (
            <button
              key={item.name}
              ref={(el) => {
                menuItemRefs.current[i] = el;
              }}
              type="button"
              aria-label={item.name}
              aria-current={i === active}
              onFocus={() => api.current?.toIndex(i)}
              className="cursor-pointer transition-opacity duration-300"
              style={{ padding: "0.1em", opacity: i === active ? 1 : 0.4 }}
            >
              <HugeiconsIcon icon={item.icon} size="0.95em" strokeWidth={1.5} />
            </button>
          ))}
        </nav>
      </div>

    </div>
  );
}
