/**
 * A kite tail of diamonds that whips after the cursor, each one turning to face its direction of travel.
 */
"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const COUNT = 14;
const COLORS = ["#ff4d2e", "#ff7a3d", "#ffb347", "#ffd56b", "#f2f0e6"];

export default function KiteTailCursor({ className }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const linksRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const links = linksRef.current.filter((l): l is HTMLDivElement => !!l);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const r0 = root.getBoundingClientRect();
    const head = { x: r0.width / 2, y: r0.height / 2 };
    const pts = links.map(() => ({ x: head.x, y: head.y, a: 0 }));
    let inside = false;
    let opacity = 0;
    let raf = 0;
    let t = 0;

    const onMove = (e: PointerEvent) => {
      if (!e.isTrusted && e.target instanceof Node && !e.target.contains(root)) return;
      const r = root.getBoundingClientRect();
      inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      head.x = e.clientX - r.left;
      head.y = e.clientY - r.top;
    };

    const tick = () => {
      t += 1;
      opacity += ((inside ? 1 : 0) - opacity) * 0.12;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const lead = i === 0 ? head : pts[i - 1];
        // Each link chases the one ahead of it; later links lag more.
        const k = reduced ? 1 : i === 0 ? 0.35 : 0.42;
        const dx = lead.x - p.x;
        const dy = lead.y - p.y;
        p.x += dx * k;
        p.y += dy * k;
        if (Math.hypot(dx, dy) > 0.4) {
          const target = Math.atan2(dy, dx);
          let diff = target - p.a;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          p.a += diff * 0.3;
        }
        // A gentle flutter that grows toward the tip.
        const flutter = reduced ? 0 : Math.sin(t * 0.12 - i * 0.6) * i * 0.35;
        const scale = 1 - (i / pts.length) * 0.75;
        const el = links[i];
        el.style.opacity = (opacity * (1 - i / (pts.length * 1.15))).toFixed(3);
        el.style.transform =
          `translate(${p.x}px, ${p.y + flutter}px) translate(-50%, -50%) ` +
          `rotate(${p.a + Math.PI / 4}rad) scale(${scale})`;
      }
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
      className={cn("relative h-full w-full cursor-none overflow-hidden bg-[#1b1424]", className)}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1.2px)", backgroundSize: "22px 22px" }}
      />
      {Array.from({ length: COUNT }, (_, i) => (
        <div
          key={i}
          ref={(el) => {
            linksRef.current[i] = el;
          }}
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 size-4 rounded-[3px] opacity-0"
          style={{ background: COLORS[Math.min(COLORS.length - 1, Math.floor((i / COUNT) * COLORS.length))], zIndex: COUNT - i }}
        />
      ))}
    </div>
  );
}
