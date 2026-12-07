"use client";

/**
 * A huge variable-weight headline whose letters thin or thicken as the cursor nears, while a tilting square of photos chases the pointer on a GSAP quickTo.
 */

import { Newsreader, Roboto_Flex } from "next/font/google";
import gsap from "gsap";
import { useEffect, useRef } from "react";

const sans = Roboto_Flex({ subsets: ["latin"], axes: ["wdth", "opsz"] });
const serif = Newsreader({ subsets: ["latin"], axes: ["opsz"] });

/* ── Numbers taken from the reference ─────────────────────────── */
const FOLLOW = { duration: 1, ease: "power4" }; // card x / y / rotation
const PARALLAX_X = { duration: 0.6, ease: "power2" }; // media xPercent
const PARALLAX_Y = { duration: 0.7, ease: "power2" }; // media yPercent
const PARALLAX_MAX = 8; // media drift cap, in % of its own size
const SETTLE_MS = 66; // rotation + drift return to 0 after this much stillness
const SWAP_DISTANCE = 300; // travelled distance (in half-deltas) before the next photo
const FADE = { duration: 0.3, ease: "power2.out" }; // show / hide the card
const WEIGHT_TWEEN = { duration: 0.4, ease: "power2.out" };
const SANS_WEIGHT = { rest: 700, near: 200 }; // sans letters thin out near the cursor
const SERIF_WEIGHT = { rest: 300, near: 800 }; // serif letters bulk up near the cursor
const RADIUS_EM = 400 / 144; // 400px influence radius at a 144px headline
const REVEAL = { duration: 1, ease: "expo.out", stagger: 0.07 * 0.25 };

/* ── Our copy and our photos ──────────────────────────────────── */
const HEADLINE: { text: string; serif?: boolean }[] = [{ text: "In " }, { text: "motion", serif: true }];
const IMAGES = [
  "/mouse-follower/type-lens-follower/smoke-dancer.webp",
  "/mouse-follower/type-lens-follower/long-exposure-dancer.webp",
  "/mouse-follower/type-lens-follower/folk-dancer.webp",
  "/mouse-follower/type-lens-follower/shadow-dancer.webp",
];

type Props = {
  /** Photos the square cycles through as the cursor travels. */
  images?: string[];
};

export default function TypeLensFollower({ images = IMAGES }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const mediasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const card = cardRef.current;
    const medias = mediasRef.current;
    if (!root || !card || !medias) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
    const media = Array.from(medias.children) as HTMLElement[];
    const chars = Array.from(root.querySelectorAll<HTMLElement>("[data-char]"));

    const ctx = gsap.context(() => {});
    const cleanups: (() => void)[] = [];

    // ── Load reveal: the letters rise out of their line mask.
    if (!reduce) {
      ctx.add(() => gsap.fromTo(chars, { yPercent: 135 }, { yPercent: 0, ...REVEAL }));
    }

    // Touch: no hover, so the card just sits in the middle.
    if (touch) {
      gsap.set(card, { left: "50%", top: "50%", xPercent: -50, yPercent: -50, autoAlpha: 1 });
      return () => {
        ctx.revert();
        gsap.set(card, { clearProps: "all" });
      };
    }

    // ── Card follow. The card is centred on its own origin, so x/y are the pointer.
    ctx.add(() => gsap.set(card, { xPercent: -50, yPercent: -50, autoAlpha: 0 }));
    const toX = gsap.quickTo(card, "x", FOLLOW);
    const toY = gsap.quickTo(card, "y", FOLLOW);
    const toRot = gsap.quickTo(card, "rotation", FOLLOW);
    const toMx = gsap.quickTo(medias, "xPercent", PARALLAX_X);
    const toMy = gsap.quickTo(medias, "yPercent", PARALLAX_Y);

    let inside = false;
    let lastX = 0;
    let lastY = 0;
    let travelled = 0;
    let mediaIndex = 0;
    let settle: ReturnType<typeof setTimeout> | undefined;

    const showMedia = (i: number) => media.forEach((m, j) => (m.style.visibility = j === i ? "visible" : "hidden"));
    showMedia(0);

    const enter = (x: number, y: number) => {
      inside = true;
      lastX = x;
      lastY = y;
      gsap.set(card, { x, y });
      gsap.to(card, { autoAlpha: 1, ...FADE });
    };

    const leave = () => {
      inside = false;
      clearTimeout(settle);
      toRot(0);
      toMx(0);
      toMy(0);
      gsap.to(card, { autoAlpha: 0, ...FADE });
    };

    // ── Variable weight per letter, by distance to the pointer.
    const pointer = { x: 0, y: 0, active: false };
    const weights = chars.map((el) => {
      const { rest, near } = "serif" in el.dataset ? SERIF_WEIGHT : SANS_WEIGHT;
      el.style.setProperty("--wght", String(rest));
      return {
        el,
        rest,
        near,
        cx: 0,
        cy: 0,
        last: rest,
        set: gsap.quickTo(el, "--wght", { ...WEIGHT_TWEEN, overwrite: "auto" }),
      };
    });
    let radius = 400;

    const measure = () => {
      const r = root.getBoundingClientRect();
      radius = RADIUS_EM * parseFloat(getComputedStyle(root).fontSize);
      for (const w of weights) {
        // Subtract the reveal offset so centres are right even mid-animation.
        const b = w.el.getBoundingClientRect();
        const ty = (gsap.getProperty(w.el, "y") as number) || 0;
        const tp = ((gsap.getProperty(w.el, "yPercent") as number) || 0) * b.height * 0.01;
        w.cx = b.left - r.left + b.width / 2;
        w.cy = b.top - r.top + b.height / 2 - ty - tp;
      }
    };

    const tick = () => {
      if (!pointer.active || reduce) return;
      for (const w of weights) {
        const d = Math.hypot(pointer.x - w.cx, pointer.y - w.cy);
        const f = d >= radius ? 0 : 1 - d / radius;
        const target = w.rest + (w.near - w.rest) * f;
        if (Math.abs(target - w.last) < 1) continue;
        w.last = target;
        w.set(target);
      }
    };

    const onMove = (e: PointerEvent) => {
      // Ignore synthetic (demo) moves aimed at another card.
      if (!e.isTrusted && e.target instanceof Node && !e.target.contains(root)) return;
      const r = root.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      // Weights react to the pointer anywhere, like the reference's window listener.
      pointer.x = x;
      pointer.y = y;
      pointer.active = true;

      const nowInside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      if (!nowInside) {
        if (inside) leave();
        return;
      }
      if (!inside) enter(x, y);

      if (reduce) {
        gsap.set(card, { x, y });
        return;
      }

      // Rotation and drift come from the per-event delta, then relax after a short stop.
      const dx = (x - lastX) / 2;
      const dy = (y - lastY) / 2;
      toRot((x - lastX) / 4);
      toX(x);
      toY(y);
      toMx(-gsap.utils.clamp(-PARALLAX_MAX, PARALLAX_MAX, dx));
      toMy(-gsap.utils.clamp(-PARALLAX_MAX, PARALLAX_MAX, dy));
      lastX = x;
      lastY = y;

      travelled += Math.abs(dx) + Math.abs(dy);
      if (travelled > SWAP_DISTANCE) {
        travelled = 0;
        mediaIndex = (mediaIndex + 1) % media.length;
        showMedia(mediaIndex);
      }

      clearTimeout(settle);
      settle = setTimeout(() => {
        toRot(0);
        toMx(0);
        toMy(0);
      }, SETTLE_MS);
    };

    const onDocLeave = () => inside && leave();

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onDocLeave);
    gsap.ticker.add(tick);

    let raf = 0;
    const remeasure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    const ro = new ResizeObserver(remeasure);
    ro.observe(root);
    document.fonts?.ready.then(remeasure).catch(() => {});
    remeasure();

    cleanups.push(() => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onDocLeave);
      gsap.ticker.remove(tick);
      ro.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(settle);
      gsap.killTweensOf([card, medias, ...chars]);
      chars.forEach((c) => c.style.removeProperty("--wght"));
    });

    return () => {
      cleanups.forEach((fn) => fn());
      ctx.revert();
      gsap.set([card, medias], { clearProps: "all" });
    };
  }, [images]);

  // cqw resolves against an ancestor container, so this wrapper is the container.
  return (
    <div className="h-full w-full bg-[#f4f4f4] select-none [container-type:inline-size]">
      <div
        ref={rootRef}
        className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden text-[#101010] [font-size:16cqw]"
      >
        {/* The follower: a square of photos. Sits under the type. */}
        <div ref={cardRef} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 z-[1] aspect-square w-[1.333em] overflow-hidden bg-[#101010]">
          <div ref={mediasRef} className="absolute inset-0 scale-[1.2]">
            {images.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={src}
                src={src}
                alt=""
                draggable={false}
                className="absolute inset-0 size-full object-cover"
                style={{ visibility: i === 0 ? "visible" : "hidden" }}
              />
            ))}
          </div>
        </div>

        {/* Headline: every letter carries its own --wght. */}
        <h2
          aria-label={HEADLINE.map((p) => p.text).join("")}
          className="relative z-[2] overflow-clip text-center leading-[0.8] tracking-[-0.02em] whitespace-nowrap uppercase"
        >
          {HEADLINE.map((part, pi) =>
            part.text.split(/(\s+)/).map((word, wi) =>
              /^\s+$/.test(word) ? (
                " "
              ) : (
                <span key={`${pi}-${wi}`} aria-hidden className="inline-block">
                  {[...word].map((ch, ci) => (
                    <span
                      key={ci}
                      data-char
                      data-serif={part.serif ? "" : undefined}
                      className={
                        part.serif
                          ? `${serif.className} inline-block [font-variation-settings:'wght'_var(--wght,300),'opsz'_72]`
                          : `${sans.className} inline-block [font-variation-settings:'wght'_var(--wght,700),'wdth'_50,'opsz'_30]`
                      }
                    >
                      {ch}
                    </span>
                  ))}
                </span>
              ),
            ),
          )}
        </h2>
      </div>
    </div>
  );
}
