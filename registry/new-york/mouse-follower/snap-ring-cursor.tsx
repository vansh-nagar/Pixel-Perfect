/**
 * A springy ring that stretches along its velocity and snaps around whatever you hover, hugging its outline.
 */
"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const RING = 34;
const ITEMS = ["Work", "Studio", "Journal", "Contact"];

export default function SnapRingCursor({ className }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const ring = ringRef.current;
    const dot = dotRef.current;
    if (!root || !ring || !dot) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const mouse = { x: 0, y: 0 };
    // Spring state for centre, size and corner radius.
    const s = { x: 0, y: 0, vx: 0, vy: 0, w: RING, h: RING, vw: 0, vh: 0, r: RING / 2, vr: 0 };
    let target: HTMLElement | null = null;
    let inside = false;
    let opacity = 0;
    let raf = 0;
    let last = performance.now();

    const onMove = (e: PointerEvent) => {
      if (!e.isTrusted && e.target instanceof Node && !e.target.contains(root)) return;
      const r = root.getBoundingClientRect();
      inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const snap = hit instanceof Element ? hit.closest<HTMLElement>("[data-snap]") : null;
      target = snap && root.contains(snap) ? snap : null;
    };

    const spring = (pos: number, vel: number, goal: number, k: number, c: number, dt: number) => {
      const a = (goal - pos) * k - vel * c;
      vel += a * dt;
      return [pos + vel * dt, vel] as const;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const rootRect = root.getBoundingClientRect();

      let gx = mouse.x, gy = mouse.y, gw = RING, gh = RING, gr = RING / 2;
      if (target) {
        const t = target.getBoundingClientRect();
        const pad = 8;
        // Hug the element, but lean a little toward the pointer so it feels alive.
        const cx = t.left - rootRect.left + t.width / 2;
        const cy = t.top - rootRect.top + t.height / 2;
        gx = cx + (mouse.x - cx) * 0.12;
        gy = cy + (mouse.y - cy) * 0.12;
        gw = t.width + pad * 2;
        gh = t.height + pad * 2;
        gr = 12;
      }

      if (reduced) {
        Object.assign(s, { x: gx, y: gy, w: gw, h: gh, r: gr, vx: 0, vy: 0 });
      } else {
        [s.x, s.vx] = spring(s.x, s.vx, gx, 260, 22, dt);
        [s.y, s.vy] = spring(s.y, s.vy, gy, 260, 22, dt);
        [s.w, s.vw] = spring(s.w, s.vw, gw, 300, 24, dt);
        [s.h, s.vh] = spring(s.h, s.vh, gh, 300, 24, dt);
        [s.r, s.vr] = spring(s.r, s.vr, gr, 300, 24, dt);
      }

      // Squash and stretch along the direction of travel (free ring only).
      const speed = Math.hypot(s.vx, s.vy);
      const stretch = target || reduced ? 0 : Math.min(0.45, speed / 2600);
      const angle = Math.atan2(s.vy, s.vx);

      opacity += ((inside ? 1 : 0) - opacity) * 0.2;
      ring.style.opacity = dot.style.opacity = opacity.toFixed(3);
      ring.style.width = `${s.w}px`;
      ring.style.height = `${s.h}px`;
      ring.style.borderRadius = `${s.r}px`;
      ring.style.transform =
        `translate(${s.x}px, ${s.y}px) translate(-50%, -50%) rotate(${angle}rad) ` +
        `scale(${1 + stretch}, ${1 - stretch * 0.6}) rotate(${-angle}rad)`;
      dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px) translate(-50%, -50%) scale(${target ? 0 : 1})`;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={cn("relative grid h-full w-full cursor-none place-items-center overflow-hidden bg-[#0e0f0c] text-[#e8ff9b]", className)}
    >
      <nav className="flex flex-wrap items-center justify-center gap-x-[4cqw] gap-y-4 px-6 [container-type:inline-size] w-full">
        {ITEMS.map((item) => (
          <span key={item} data-snap className="text-[clamp(22px,6cqw,64px)] font-medium tracking-[-0.04em]">
            {item}
          </span>
        ))}
      </nav>
      <div
        ref={ringRef}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 border-[1.5px] border-[#e8ff9b] opacity-0"
      />
      <div
        ref={dotRef}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 size-1.5 rounded-full bg-[#e8ff9b] opacity-0 transition-[scale] duration-200"
      />
    </div>
  );
}
