/**
 * Display type that shatters into four horizontal bands on hover, each band jumping sideways a few times before settling back.
 */
"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const BANDS = 4;
const JUMPS = 7;

/** Deterministic 0..1 hash, so each jump looks random but costs nothing. */
const hash = (n: number) => {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967295;
};
const signed = (n: number) => hash(n) * 2 - 1;

function GlitchWord({ text, className }: { text: string; className?: string }) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const sourceRef = useRef<HTMLSpanElement>(null);
  const overlayRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const source = sourceRef.current;
    const overlay = overlayRef.current;
    if (!wrap || !source || !overlay) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bands = [...overlay.children] as HTMLElement[];

    const offsets = new Array(BANDS).fill(0);
    let seed = (Math.random() * 1e6) | 0;
    let jumpsLeft = 0;
    let amp = 0; // 1 while jumping, decays to 0 to settle
    let holding = false;
    let nextJump = 0;
    let running = false;
    let raf = 0;
    let width = 0;
    let lastT = 0;

    // Re-cut the four bands at slightly random heights and pick new sideways offsets.
    const roll = () => {
      seed += 1;
      let top = 0;
      for (let i = 0; i < BANDS; i++) {
        const h = 97 * seed + 13 * i;
        const isLast = i === BANDS - 1;
        const bottomEdge = isLast ? 1 : (i + 1) / BANDS + 0.09 * signed(h + 1);
        const bottomInset = isLast ? 0 : Math.max(0, (1 - bottomEdge) * 100 - 0.6);
        bands[i].style.clipPath = `inset(${(top * 100).toFixed(2)}% 0% ${bottomInset.toFixed(2)}% 0%)`;
        const size = 0.08 + 0.18 * hash(h + 4);
        offsets[i] = hash(h + 2) < 0.28 ? 0 : (hash(h + 3) < 0.5 ? -1 : 1) * size;
        top = bottomEdge;
      }
    };

    const apply = () => {
      for (let i = 0; i < BANDS; i++) {
        bands[i].style.transform = `translateX(${(offsets[i] * width * amp).toFixed(2)}px)`;
      }
    };

    const settle = () => {
      running = false;
      amp = 0;
      apply();
      overlay.style.visibility = "hidden";
      source.style.opacity = "";
      bands.forEach((b) => (b.style.willChange = ""));
    };

    const tick = (now: number) => {
      const t = now / 1000;
      const dt = lastT ? (now - lastT) / (1000 / 60) : 1;
      lastT = now;
      if (t >= nextJump) {
        if (jumpsLeft > 0) {
          jumpsLeft -= 1;
          roll();
          nextJump = t + 0.09 * (1 + 0.55 * signed(31 * seed));
        } else if (!holding) {
          nextJump = Infinity;
        } else {
          // Still hovered: keep twitching every so often.
          jumpsLeft = 2;
          nextJump = t + 0.6 + hash(seed) * 0.9;
        }
      }
      if (jumpsLeft === 0 && nextJump === Infinity) {
        amp *= Math.pow(0.78, dt);
        if (amp < 0.01) return settle();
      }
      apply();
      raf = requestAnimationFrame(tick);
    };

    const shatter = () => {
      width = wrap.offsetWidth;
      jumpsLeft = JUMPS;
      amp = 1;
      holding = true;
      roll();
      nextJump = performance.now() / 1000 + 0.09;
      apply();
      source.style.opacity = "0";
      overlay.style.visibility = "";
      if (!running) {
        running = true;
        lastT = 0;
        bands.forEach((b) => (b.style.willChange = "transform"));
        raf = requestAnimationFrame(tick);
      }
    };

    const release = () => {
      holding = false;
      if (jumpsLeft > 2) jumpsLeft = 2;
    };

    wrap.addEventListener("pointerenter", shatter);
    wrap.addEventListener("pointerleave", release);
    // Shatter once on mount so the effect is visible without hovering.
    const intro = window.setTimeout(() => {
      shatter();
      release();
    }, 600);

    return () => {
      window.clearTimeout(intro);
      cancelAnimationFrame(raf);
      wrap.removeEventListener("pointerenter", shatter);
      wrap.removeEventListener("pointerleave", release);
    };
  }, []);

  return (
    <span ref={wrapRef} className={cn("relative inline-block cursor-default", className)}>
      <span ref={sourceRef}>{text}</span>
      <span ref={overlayRef} aria-hidden className="pointer-events-none absolute inset-0" style={{ visibility: "hidden" }}>
        {Array.from({ length: BANDS }, (_, i) => (
          <span key={i} className="absolute inset-0 whitespace-nowrap">
            {text}
          </span>
        ))}
      </span>
    </span>
  );
}

export default function BandGlitchText({
  lines = ["Digital", "*Experience*", "Studio"],
  className,
}: {
  /** One entry per line; wrap a line in `*` to set it in italic serif. */
  lines?: string[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid h-full w-full place-items-center overflow-hidden bg-black text-white [container-type:size]",
        className,
      )}
    >
      <div className="flex flex-col items-center leading-[0.95] tracking-[-0.04em]" style={{ fontSize: "clamp(36px, min(13cqw, 22cqh), 180px)" }}>
        {lines.map((line, i) => {
          const italic = /^\*.*\*$/.test(line);
          return (
            <GlitchWord
              key={i}
              text={italic ? line.slice(1, -1) : line}
              className={italic ? "font-serif font-normal italic" : "font-medium"}
            />
          );
        })}
      </div>
    </div>
  );
}
