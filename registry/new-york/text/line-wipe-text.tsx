/**
 * A paragraph that writes itself in line by line: each line is a clipped gradient whose ink wipes left to right behind a thin blue leading edge, staggered down the block when it scrolls into view. Click to replay.
 */
"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";

import { cn } from "@/lib/utils";

gsap.registerPlugin(SplitText);

const DEFAULT_TEXT = [
  "Every pixel in one place and one person accountable for it, so your interface moves the way your product demands: predictably, smoothly, and without excuses.",
  "That means no guessing between handoffs. No polish lost in review. Just one system, consistent from first frame to last.",
];

export default function LineWipeText({
  paragraphs = DEFAULT_TEXT,
  edgeColor = "#0016cb",
  duration = 1.2,
  stagger = 0.1,
  className,
}: {
  paragraphs?: string[];
  /** Colour of the leading edge that runs ahead of the ink. */
  edgeColor?: string;
  duration?: number;
  stagger?: number;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const text = textRef.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let split: SplitText | null = null;
    let tween: gsap.core.Tween | null = null;

    const play = () => {
      tween?.kill();
      split?.revert();
      if (reduced) return;
      split = SplitText.create(text.querySelectorAll("p"), { type: "lines", linesClass: "line-wipe" });
      const color = getComputedStyle(text).color;
      gsap.set(split.lines, { "--color-final": color, "--bg-progress": 30 });
      tween = gsap.to(split.lines, {
        "--bg-progress": 100,
        duration,
        stagger,
        ease: "power1.inOut",
        onComplete: () => {
          split?.revert();
          split = null;
        },
      });
    };

    // Hide until the first play so the text never flashes in fully inked.
    let started = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !started) {
          started = true;
          text.style.visibility = "";
          play();
        }
      },
      { threshold: 0.35 },
    );
    if (!reduced) text.style.visibility = "hidden";
    io.observe(root);
    root.addEventListener("click", play);

    return () => {
      io.disconnect();
      root.removeEventListener("click", play);
      tween?.kill();
      split?.revert();
    };
  }, [duration, stagger]);

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative flex h-full w-full cursor-pointer items-center justify-center bg-white p-8 text-[#111] [container-type:inline-size] sm:p-14",
        className,
      )}
      style={{ "--edge": edgeColor } as React.CSSProperties}
    >
      <style>{`
        .line-wipe {
          --bg-progress: 0;
          color: transparent;
          background: linear-gradient(90deg,
            var(--color-final) 0%, var(--color-final) 30%,
            var(--edge) 40%, transparent 50%, transparent 100%);
          background-size: 350% 100%;
          background-position-x: calc((100 - var(--bg-progress)) * 1%);
          -webkit-background-clip: text;
          background-clip: text;
        }
      `}</style>
      <div
        ref={textRef}
        className="max-w-[34ch] space-y-[1em] text-[clamp(16px,2.6cqw,28px)] font-medium leading-[1.22] tracking-[-0.01em]"
      >
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  );
}
