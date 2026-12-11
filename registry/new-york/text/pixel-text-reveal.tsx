/**
 * A paragraph that resolves out of coarse pixels line by line, then lights up word by word as you scroll.
 */
"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

const DEFAULT_COPY = [
  "Every pixel is a *decision.*\nMost people never see the ones you got right.",
  "Late nights nudging a curve by two milliseconds. Redrawing an icon until the stroke sits on the grid. Deleting the animation you loved because it got in the way. Nobody claps for that part.",
  "But they feel it. The page loads and nothing jumps. The menu opens and their hand already knows where to go. It feels obvious, and obvious is the hardest thing to build.",
  "So keep going. Ship the version you are proud of, not the one that was fast to finish.",
  "Build it slow.\nLet it feel instant.",
];

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));

type Line = { y: number; height: number; words: HTMLElement[] };

/**
 * Paint every word onto an offscreen canvas, hide the real words, then reveal the
 * painted pixels in a hashed order. Block size steps 8 → 4 → 2 so each line
 * sharpens from chunky pixels to crisp type before the real text swaps back in.
 */
function pixelReveal(
  element: HTMLElement,
  { duration = 800, stagger = 95 }: { duration?: number; stagger?: number } = {},
) {
  element.querySelectorAll(":scope > canvas").forEach((c) => c.remove());
  const words = [...element.querySelectorAll<HTMLElement>("[data-word]")];
  if (!words.length) return () => {};

  const rect = element.getBoundingClientRect();
  const scale = 2;
  const source = document.createElement("canvas");
  const canvas = document.createElement("canvas");
  source.width = canvas.width = Math.ceil(rect.width * scale);
  source.height = canvas.height = Math.ceil(rect.height * scale);
  const ctx = source.getContext("2d", { willReadFrequently: true });
  const out = canvas.getContext("2d");
  if (!ctx || !out || !source.width || !source.height) return () => {};

  canvas.setAttribute("aria-hidden", "true");
  // Fixed pixel size: the overlay must never stretch with, or reflow, the copy.
  canvas.style.cssText = `position:absolute;left:0;top:0;width:${rect.width}px;height:${rect.height}px;pointer-events:none`;

  const lines: Line[] = [];
  for (const word of words) {
    const r = word.getBoundingClientRect();
    const s = getComputedStyle(word);
    let row = lines.find((l) => Math.abs(l.y - (r.top - rect.top)) < 4);
    if (!row) {
      row = { y: r.top - rect.top, height: r.height, words: [] };
      lines.push(row);
    }
    row.words.push(word);

    ctx.font = `${s.fontStyle} ${s.fontWeight} ${parseFloat(s.fontSize) * scale}px ${s.fontFamily}`;
    ctx.letterSpacing = `${(parseFloat(s.letterSpacing) || 0) * scale}px`;
    ctx.fillStyle = s.color;
    ctx.textBaseline = "alphabetic";
    // A zero-size inline marker sits exactly on the word's baseline.
    const marker = document.createElement("span");
    marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
    word.append(marker);
    const baseline = marker.getBoundingClientRect().top;
    marker.remove();
    ctx.fillText(word.textContent ?? "", (r.left - rect.left) * scale, (baseline - rect.top) * scale);
    word.style.opacity = "0";
  }
  lines.sort((a, b) => a.y - b.y);
  element.append(canvas);

  const data = ctx.getImageData(0, 0, source.width, source.height).data;
  let frame = 0;
  let stopped = false;
  const start = performance.now();

  const draw = (now: number) => {
    if (stopped) return;
    out.clearRect(0, 0, canvas.width, canvas.height);
    let done = true;
    lines.forEach((line, i) => {
      const p = clamp((now - start - i * stagger) / duration);
      if (p === 1) {
        line.words.forEach((w) => (w.style.opacity = ""));
        return;
      }
      done = false;
      const step = p < 0.3 ? 8 : p < 0.65 ? 4 : 2;
      const y0 = Math.max(0, Math.floor(line.y * scale));
      const y1 = Math.min(canvas.height, (line.y + line.height) * scale);
      for (let y = y0; y < y1; y += step) {
        for (let x = 0; x < canvas.width; x += step) {
          const o = (y * canvas.width + x) * 4;
          if (data[o + 3] && ((x * 17 + y * 31) % 101) / 101 < p) {
            out.fillStyle = `rgba(${data[o]},${data[o + 1]},${data[o + 2]},${data[o + 3] / 255})`;
            out.fillRect(x, y, step, step);
          }
        }
      }
    });
    if (!done) frame = requestAnimationFrame(draw);
    else canvas.remove();
  };
  frame = requestAnimationFrame(draw);

  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    canvas.remove();
    words.forEach((w) => (w.style.opacity = ""));
  };
}

/** Split a paragraph into word spans; `*word*` becomes italic, `\n` a line break. */
function renderParagraph(text: string, pIndex: number) {
  return text.split("\n").flatMap((line, li, arr) => {
    const nodes = line
      .split(/\s+/)
      .filter(Boolean)
      .flatMap((raw, wi) => {
        const italic = /^\*.+\*[.,!?]?$/.test(raw);
        const word = italic ? raw.replace(/\*/g, "") : raw;
        const span = (
          <span key={`${pIndex}-${li}-${wi}`} data-word="" className={italic ? "pt-em" : undefined}>
            {word}
          </span>
        );
        return wi === 0 ? [span] : [" ", span];
      });
    return li < arr.length - 1 ? [...nodes, <br key={`${pIndex}-${li}-br`} />] : nodes;
  });
}

export default function PixelTextReveal({
  paragraphs = DEFAULT_COPY,
  dim = "#6e6457",
  bright = "#f4ead6",
  background = "#17130f",
  className,
}: {
  /** One string per paragraph. Wrap a word in `*` for italic, use `\n` for a line break. */
  paragraphs?: string[];
  /** Colour of words not yet reached by the scroll. */
  dim?: string;
  /** Colour of lit words. */
  bright?: string;
  background?: string;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const scroller = scrollRef.current;
    const copy = copyRef.current;
    if (!root || !scroller || !copy) return;

    const words = [...copy.querySelectorAll<HTMLElement>("[data-word]")];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancel = () => {};
    let lit = -1;

    // Scroll lights words in reading order; the first few are always lit.
    const highlight = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      const progress = max > 0 ? clamp(scroller.scrollTop / (max * 0.85)) : 1;
      const next = Math.max(6, Math.round(progress * words.length));
      if (next === lit) return;
      lit = next;
      words.forEach((w, i) => w.classList.toggle("pt-lit", i < lit));
    };

    const reveal = () => {
      cancel();
      if (reduced) return;
      cancel = pixelReveal(copy);
    };

    highlight();
    scroller.addEventListener("scroll", highlight, { passive: true });

    // Replay the pixel reveal each time the block comes back into view.
    let visible = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !visible) {
          visible = true;
          document.fonts.ready.then(() => visible && reveal());
        } else if (!entry.isIntersecting && visible) {
          visible = false;
          cancel();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(root);

    return () => {
      io.disconnect();
      scroller.removeEventListener("scroll", highlight);
      cancel();
    };
  }, [paragraphs]);

  return (
    <div
      ref={rootRef}
      className={cn("relative h-full w-full overflow-hidden [container-type:size]", className)}
      style={{ background, "--pt-dim": dim, "--pt-bright": bright } as CSSProperties}
    >
      <style>{`
        .pt-copy [data-word] { color: var(--pt-dim); transition: color 140ms linear; }
        .pt-copy [data-word].pt-lit { color: var(--pt-bright); }
        .pt-copy .pt-em { font-family: Georgia, "Times New Roman", serif; font-style: italic; font-weight: 400; letter-spacing: -0.01em; }
        @media (prefers-reduced-motion: reduce) { .pt-copy [data-word] { transition: none; } }
      `}</style>
      {/* film grain */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10 opacity-[0.07] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
      <div ref={scrollRef} className="absolute inset-0 overflow-y-auto overscroll-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* extra height gives the scroll something to drive; the copy stays pinned */}
        <div className="relative h-[260%]">
          <div className="sticky top-0 flex h-[100cqh] items-center px-[6cqw]">
            <div
              ref={copyRef}
              className="pt-copy relative w-full max-w-[34em] font-medium leading-[1.02] tracking-[-0.04em] [&_p]:mb-[0.9em] [&_p:last-of-type]:mb-0"
              style={{ fontSize: "clamp(12px, min(3.1cqw, 4.4cqh), 34px)" }}
            >
              {paragraphs.map((text, i) => (
                <p key={i}>{renderParagraph(text, i)}</p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
