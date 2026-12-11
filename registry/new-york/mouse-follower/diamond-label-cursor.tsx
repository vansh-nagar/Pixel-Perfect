/**
 * A small rounded diamond that trails the cursor, tilts with vertical speed, and unfolds into a scrambling label over tagged items.
 */
"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { cn } from "@/lib/utils";

const SIZE = 11;
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/";

const PROJECTS = [
  { src: "/transitions/layered-wipe-gallery/cantilever.webp", label: "View project" },
  { src: "/transitions/layered-wipe-gallery/stairwell.webp", label: "Open case study" },
  { src: "/transitions/layered-wipe-gallery/monolith.webp", label: "Play reel" },
];

/** Reveal `text` left to right; unrevealed characters cycle through random glyphs. */
function scramble(el: HTMLElement, text: string, duration = 0.6) {
  const state = { p: 0 };
  return gsap.to(state, {
    p: 1,
    duration,
    ease: "none",
    onUpdate: () => {
      const shown = Math.floor(state.p * text.length);
      let out = text.slice(0, shown);
      for (let i = shown; i < text.length; i++) {
        out += text[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
    },
    onComplete: () => {
      el.textContent = text;
    },
  });
}

export default function DiamondLabelCursor({
  accent = "#0e064d",
  className,
}: {
  /** Diamond and label fill. */
  accent?: string;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const moverRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const shapeRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const mover = moverRef.current;
    const tilt = tiltRef.current;
    const shape = shapeRef.current;
    const text = textRef.current;
    if (!root || !mover || !tilt || !shape || !text) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const d = (s: number) => (reduced ? 0 : s);

    gsap.set(shape, { width: SIZE, height: SIZE, xPercent: -50, yPercent: -50, rotation: 45 });
    const xTo = gsap.quickTo(mover, "x", { duration: d(0.35), ease: "expo.out" });
    const yTo = gsap.quickTo(mover, "y", { duration: d(0.35), ease: "expo.out" });

    const tiltState = { v: 0 };
    let velocity = 0;
    let last: { y: number; t: number } | null = null;
    let label: string | null = null;
    let inside = false;

    // Measure the pill the label needs, padding included.
    const measure = (value: string) => {
      text.textContent = value;
      const w = text.offsetWidth + 28;
      return { w, h: 26 };
    };

    const toLabel = (value: string) => {
      gsap.killTweensOf([shape, text]);
      const { w, h } = measure(value);
      text.textContent = "";
      gsap.to(shape, { rotation: 0, duration: d(0.22), ease: "expo.inOut" });
      gsap.to(shape, {
        width: w,
        height: h,
        x: 16,
        y: 22,
        xPercent: 0,
        yPercent: 0,
        duration: d(0.43),
        delay: d(0.12),
        ease: "expo.out",
      });
      gsap.to(text, { opacity: 1, duration: d(0.15), delay: d(0.25) });
      if (reduced) text.textContent = value;
      else gsap.delayedCall(0.3, () => label === value && scramble(text, value));
    };

    const toDiamond = () => {
      gsap.killTweensOf([shape, text]);
      gsap.to(text, { opacity: 0, duration: d(0.1) });
      gsap.to(shape, {
        width: SIZE,
        height: SIZE,
        x: 0,
        y: 0,
        xPercent: -50,
        yPercent: -50,
        duration: d(0.3),
        delay: d(0.05),
        ease: "expo.out",
      });
      gsap.to(shape, { rotation: 45, duration: d(0.22), delay: d(0.15), ease: "expo.inOut" });
    };

    const setLabel = (next: string | null) => {
      if (next === label) return;
      label = next;
      if (next) toLabel(next);
      else toDiamond();
    };

    const onMove = (e: PointerEvent) => {
      // Demo ghost cursors fire synthetic moves at other cards; ignore those.
      if (!e.isTrusted && e.target instanceof Node && !e.target.contains(root)) return;
      const r = root.getBoundingClientRect();
      const nowInside =
        e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (nowInside !== inside) {
        inside = nowInside;
        gsap.to(mover, { opacity: inside ? 1 : 0, duration: d(0.2) });
        if (!inside) setLabel(null);
      }
      if (!inside) return;

      xTo(e.clientX - r.left);
      yTo(e.clientY - r.top);

      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const tagged = hit instanceof Element ? hit.closest<HTMLElement>("[data-cursor-label]") : null;
      setLabel(tagged && root.contains(tagged) ? tagged.dataset.cursorLabel ?? null : null);

      // Tilt against vertical speed, then ease back upright.
      if (reduced) return;
      const now = performance.now();
      if (last && now > last.t) {
        velocity = velocity * 0.5 + ((e.clientY - last.y) / (now - last.t)) * 0.5;
        gsap.killTweensOf(tiltState);
        tiltState.v = gsap.utils.clamp(-6, 6, -velocity * 10);
        gsap.set(tilt, { rotation: tiltState.v });
        gsap.to(tiltState, {
          v: 0,
          duration: 0.6,
          ease: "expo.out",
          onUpdate: () => gsap.set(tilt, { rotation: tiltState.v }),
        });
      }
      last = { y: e.clientY, t: now };
    };

    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      gsap.killTweensOf([mover, tilt, shape, text, tiltState]);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={cn("relative grid h-full w-full cursor-none place-items-center overflow-hidden bg-[#edeee6]", className)}
    >
      <div className="grid w-[82%] max-w-3xl grid-cols-3 gap-4">
        {PROJECTS.map((p) => (
          <div key={p.src} data-cursor-label={p.label} className="aspect-[4/5] overflow-hidden rounded-sm bg-black/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.src} alt="" draggable={false} className="h-full w-full object-cover" />
          </div>
        ))}
      </div>

      <div ref={moverRef} aria-hidden className="pointer-events-none absolute top-0 left-0 z-10 opacity-0">
        <div ref={tiltRef} style={{ transformOrigin: "0 0" }}>
          <div
            ref={shapeRef}
            className="absolute top-0 left-0 flex items-center justify-center overflow-hidden rounded-[3px]"
            style={{ background: accent, boxShadow: "0 0 0 1px rgba(255,255,255,.06)" }}
          >
            <span
              ref={textRef}
              className="block shrink-0 font-mono text-[11px] leading-none whitespace-nowrap text-[#eceae2] uppercase opacity-0"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
