"use client";

/**
 * A raised red coin floating over a tilted field of app tiles, built in CSS 3D.
 */

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef, type ReactNode } from "react";

gsap.registerPlugin(useGSAP);

// Everything is sized in `u`, a unit tied to the card's size, so the scene scales as one.
const u = (n: number) => `calc(var(--u) * ${n})`;

const COLS = 9;
const ROWS = 7;
const TILE = 13;
const GAP = 2.2;
const PITCH = TILE + GAP;
const GRID_W = COLS * TILE + (COLS - 1) * GAP;
const GRID_H = ROWS * TILE + (ROWS - 1) * GAP;

const COIN = 28; // diameter
const COIN_LAYERS = 18; // stacked discs that make the coin's edge
const COIN_STEP = 0.2; // depth per layer

const RED = "#e5492d";
const RED_EDGE = "#b9301b";

// ---- Tile marks (original shapes, drawn flat on the tiles) ----

function Blocks() {
  return (
    <svg viewBox="0 0 40 40" className="size-full">
      {[
        [20, 8],
        [11, 20],
        [20, 20],
        [29, 20],
      ]
        .filter((_, i) => i !== 2)
        .map(([x, y], i) => (
          <rect
            key={i}
            x={x - 6}
            y={y - 6}
            width={12}
            height={12}
            rx={1.5}
            fill="#f07b3c"
            transform={`rotate(45 ${x} ${y})`}
          />
        ))}
    </svg>
  );
}

function Prism() {
  return (
    <svg viewBox="0 0 40 40" className="size-full">
      <path d="M6 10 L30 20 L6 30 L12 20 Z" fill="#2a2a2c" />
      <path d="M12 20 L30 20 L6 30 Z" fill="#4a4a4e" />
      <path d="M14 10 L34 20 L30 20 L10 12 Z" fill="#6b6b70" />
    </svg>
  );
}

function Sparkle() {
  return (
    <svg viewBox="0 0 40 40" className="size-full">
      <defs>
        <linearGradient id="ct-spark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="0.45" stopColor="#8b5cf6" />
          <stop offset="0.7" stopColor="#f43f5e" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path
        d="M20 3 C21 14 26 19 37 20 C26 21 21 26 20 37 C19 26 14 21 3 20 C14 19 19 14 20 3 Z"
        fill="url(#ct-spark)"
      />
    </svg>
  );
}

function Burst() {
  return (
    <svg viewBox="0 0 40 40" className="size-full">
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1={20}
          y1={20}
          x2={20 + 15 * Math.cos((i / 12) * Math.PI * 2)}
          y2={20 + 15 * Math.sin((i / 12) * Math.PI * 2)}
          stroke="#e0603a"
          strokeWidth={3}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

function Rings() {
  return (
    <svg viewBox="0 0 40 40" className="size-full">
      <circle cx={16} cy={20} r={9} fill="none" stroke="#10a37f" strokeWidth={4} />
      <circle cx={25} cy={20} r={9} fill="none" stroke="#0f766e" strokeWidth={4} opacity={0.8} />
    </svg>
  );
}

// [col, row, mark]. The coin covers the four centre tiles, so marks sit around it.
const MARKS: [number, number, ReactNode][] = [
  [3, 1, <Blocks key="b" />],
  [2, 3, <Prism key="p" />],
  [6, 3, <Sparkle key="s" />],
  [5, 5, <Burst key="u" />],
  [6, 1, <Rings key="r" />],
];

// The coin's mark: two slanted bars joined by a diagonal.
function CoinMark({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 100 100" className="size-full">
      <path d="M34 28 H84 L76 39 H26 Z" fill={fill} />
      <path d="M57 39 H69 L43 61 H31 Z" fill={fill} />
      <path d="M24 61 H74 L66 72 H16 Z" fill={fill} />
    </svg>
  );
}

export default function CoinTiles() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // The coin bobs up off the tiles; its shadow spreads and fades as it rises.
      const tl = gsap.timeline({
        repeat: -1,
        yoyo: true,
        defaults: { duration: 2.4, ease: "sine.inOut" },
      });
      tl.fromTo("[data-coin]", { z: 0 }, { z: 14 }, 0);
      tl.fromTo("[data-shadow]", { scale: 1, opacity: 0.75 }, { scale: 1.12, opacity: 0.5 }, 0);
    },
    { scope: root },
  );

  return (
    <div
      ref={root}
      className="relative size-full min-h-[320px] overflow-hidden bg-white"
      style={{ containerType: "size" }}
    >
      {/* Fade the field out toward the edges so the coin owns the centre. */}
      <div
        className="absolute inset-0 [--u:min(1cqw,1.5cqh)]"
        style={{
          maskImage:
            "radial-gradient(ellipse 60% 62% at 50% 50%, black 45%, transparent 100%)",
        }}
      >
        <div className="absolute inset-0 grid place-items-center [perspective:calc(var(--u)*260)]">
          <div
            className="relative [transform-style:preserve-3d]"
            style={{
              width: u(GRID_W),
              height: u(GRID_H),
              // The coin rises toward the camera, which reads as "down" at this tilt, so
              // lift the field to keep the coin centred in the card.
              transform: `translateY(${u(-12)}) rotateX(40deg) rotateZ(-22deg)`,
            }}
          >
            {/* Tiles */}
            {Array.from({ length: COLS * ROWS }, (_, i) => {
              const col = i % COLS;
              const row = Math.floor(i / COLS);
              const mark = MARKS.find(([c, r]) => c === col && r === row)?.[2];
              return (
                <div
                  key={i}
                  className="absolute grid place-items-center bg-white"
                  style={{
                    left: u(col * PITCH),
                    top: u(row * PITCH),
                    width: u(TILE),
                    height: u(TILE),
                    borderRadius: u(2.8),
                    border: "1px solid rgba(229, 73, 45, 0.16)",
                    boxShadow: "0 1px 2px rgba(120, 30, 10, 0.05)",
                  }}
                >
                  {mark && <div style={{ width: u(6.5), height: u(6.5) }}>{mark}</div>}
                </div>
              );
            })}

            {/* Coin, centred on the grid */}
            <div
              className="absolute [transform-style:preserve-3d]"
              style={{
                left: u(GRID_W / 2 - COIN / 2),
                top: u(GRID_H / 2 - COIN / 2),
                width: u(COIN),
                height: u(COIN),
              }}
            >
              {/* Contact shadow on the tiles, pushed away from the light (top-left). */}
              <div
                data-shadow
                className="absolute inset-0 rounded-full"
                style={{
                  transform: `translate(${u(3)}, ${u(4)}) translateZ(1px)`,
                  background:
                    "radial-gradient(closest-side, rgba(90,20,5,0.7), rgba(90,20,5,0.25) 60%, transparent)",
                  filter: `blur(${u(2.2)})`,
                }}
              />

              <div data-coin className="absolute inset-0 [transform-style:preserve-3d]">
                {/* Edge: a stack of discs, darker toward the bottom. */}
                {Array.from({ length: COIN_LAYERS }, (_, i) => (
                  <div
                    key={i}
                    className="absolute inset-0 rounded-full"
                    style={{
                      transform: `translateZ(${u(2.5 + i * COIN_STEP)})`,
                      background: `color-mix(in oklch, ${RED_EDGE} ${100 - (i / COIN_LAYERS) * 35}%, ${RED})`,
                    }}
                  />
                ))}

                {/* Face */}
                <div
                  className="absolute inset-0 rounded-full"
                  style={{
                    transform: `translateZ(${u(2.5 + COIN_LAYERS * COIN_STEP)})`,
                    background: `radial-gradient(circle at 30% 25%, #f26a4c, ${RED} 55%, #d63f24)`,
                    boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.12)",
                  }}
                >
                  {/* Embossed mark: a grey underside, then the white top lifted above it. */}
                  <div
                    className="absolute inset-[19%]"
                    style={{ transform: `translate(${u(0.4)}, ${u(0.6)})` }}
                  >
                    <CoinMark fill="#c9c4c2" />
                  </div>
                  <div className="absolute inset-[19%]">
                    <CoinMark fill="#fbf8f6" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
