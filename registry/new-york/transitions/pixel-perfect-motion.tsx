"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, TvMinimal, Scan } from "lucide-react";

const duration = 6300;
const black = "#101211",
  paper = "#fff";
type Pen = CanvasRenderingContext2D;
const progress = (t: number, start: number, end: number) =>
  Math.max(0, Math.min(1, (t - start) / (end - start)));
function ease(t: number, start: number, end: number) {
  const p = progress(t, start, end);
  return p * p * (3 - 2 * p);
}
function pulse(t: number, at: number, width: number) {
  const x = (t - at) / width;
  return Math.exp(-x * x);
}

// The three strokes meet at the corners of a 100-unit pixel grid.
function mark(c: Pen, color: string) {
  c.fillStyle = color;
  c.fillRect(-28, -50, 56, 21);
  c.beginPath();
  c.moveTo(28, -29);
  c.lineTo(50, -29);
  c.lineTo(50, 4);
  c.lineTo(25, 29);
  c.lineTo(0, 29);
  c.lineTo(0, 7);
  c.lineTo(28, 7);
  c.fill();
  c.fillRect(-50, -29, 22, 79);
  c.fillRect(-28, 29, 28, 21);
}

function poster(c: Pen) {
  c.fillStyle = "#e6dec7";
  c.fillRect(0, 0, 1440, 810);
  for (let side = 0; side < 2; side++) {
    c.save();
    c.translate(side ? 1130 : -160, -100);
    c.rotate(side ? 0.095 : -0.08);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ["#ecbd4e", "#184f3c", "#121614", "#f4efdd", "#3e7750"][i];
      c.fillRect(0, i * 203, 510, 200);
      c.fillStyle = i % 2 ? "#fff4df" : "#172c21";
      c.font = "1000 105px Arial, sans-serif";
      c.fillText(i % 2 ? "PERFECT" : "PIXEL", 12, i * 203 + 133, 480);
    }
    c.restore();
  }
  c.save();
  c.translate(720, 405);
  c.rotate(-0.055);
  c.fillStyle = "#f9f0d9";
  c.fillRect(-374, -469, 748, 938);
  c.scale(5.3, 5.3);
  mark(c, "#235f40");
  c.restore();
}

// A strip of five original renders shares the same optical center.
function montage(c: Pen, sheet: HTMLImageElement, t: number) {
  const shot = Math.floor(t / 110);
  if (shot === 3) {
    poster(c);
    return;
  }
  if (shot === 4) {
    c.fillStyle = "#ace9bc";
    c.fillRect(0, 0, 1440, 810);
    c.save();
    c.translate(720, 405);
    c.scale(4.6, 4.6);
    for (let d = 6; d >= 0; d--) {
      c.save();
      c.translate(-d * 1.8, d * 1.8);
      mark(c, d ? "#164a34" : "#57ae64");
      c.restore();
    }
    c.restore();
    return;
  }
  const frame = shot > 4 ? shot - 2 : shot;
  c.drawImage(sheet, 0, 810 * frame, 1440, 810, 0, 0, 1440, 810);
}

function character(c: Pen, id: number, t: number, color: string) {
  const beat = pulse(t, 2550 + id * 75, 85) + pulse(t, 3740 + id * 78, 84);
  const blink = pulse(t, 1320, 50) + pulse(t, 3150 + id * 125, 54);
  const awake = ease(t, 950, 1160) * (1 - ease(t, 4160, 4440));
  c.translate(0, -beat * 10);
  c.rotate(beat * (id % 2 ? 0.09 : -0.09));
  c.scale(1 - beat * 0.055, 1 + beat * 0.075);
  mark(c, color);
  if (!awake) return;
  const look = 4 * Math.sin(t * 0.005 + id);
  const sleepy = id === 3 && t > 2060 && t < 2720;
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 10 + look, -10);
    c.scale(awake, awake * Math.max(0.13, 1 - blink));
    c.fillStyle = color;
    if (sleepy || id === 4) {
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.lineCap = "round";
      c.beginPath();
      c.arc(0, 2, 5, Math.PI, 2 * Math.PI);
      c.stroke();
    } else {
      const squint = id === 1 || (t >= 1650 && t < 2170);
      if (squint) c.rotate(-side * 0.42);
      c.beginPath();
      c.ellipse(0, 0, 5.4, squint ? 3 : 7, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
  if (id === 3) {
    if (sleepy) {
      c.font = "bold 13px monospace";
      for (let i = 0; i < 3; i++) {
        const u = ((t - 2060 + i * 205) % 615) / 615;
        c.globalAlpha = Math.sin(Math.PI * u);
        c.fillText("z", 32 + u * 20, -52 - u * 34);
      }
      c.globalAlpha = 1;
    } else if (t > 2850 && t < 4220) {
      c.save();
      c.translate(39, -74);
      const scale = ease(t, 2850, 3020) * (1 - ease(t, 4110, 4220));
      c.scale(scale, scale);
      c.beginPath();
      c.roundRect(-25, -14, 50, 28, 8);
      c.fill();
      c.fillRect(-13, 12, 8, 8);
      c.fillStyle = paper;
      for (let i = 0; i < 3; i++)
        c.fillRect(-13 + 11 * i, -2 - 4 * pulse(t, 3100 + i * 110, 70), 5, 5);
      c.restore();
    }
  }
}

function identity(c: Pen, wordmark: Path2D | null, amount: number) {
  c.save();
  const scale = wordmark ? 9.4 : 2.6;
  c.translate(720, 405);
  c.scale(scale, scale);
  if (wordmark) {
    c.translate(-37.5, -4);
    c.beginPath();
    c.rect(0, -1, 6 + 69 * amount, 10);
    c.clip();
    c.fillStyle = black;
    c.fill(wordmark, "evenodd");
  } else mark(c, black);
  c.restore();
}

function paint(
  c: Pen,
  sheet: HTMLImageElement,
  wordmark: Path2D | null,
  t: number,
) {
  if (t < 770) {
    if (sheet.naturalWidth) montage(c, sheet, t);
    else poster(c);
    return;
  }
  const reverse = t >= 1650 && t < 2170;
  c.fillStyle = reverse ? "#5ab471" : paper;
  c.fillRect(0, 0, 1440, 810);
  if (t >= 4910) {
    identity(c, wordmark, ease(t, 4910, 5520));
    return;
  }
  const gather = ease(t, 4150, 4680);
  const lock = ease(t, 4660, 4910);
  const zoom = ease(t, 2530, 3450);
  const size =
    408 - 138 * ease(t, 770, 1490) - 164 * zoom + 32 * gather - 66 * lock;
  const spacing = (920 - 290 * ease(t, 2110, 2480) - 454 * zoom) * (1 - gather);
  const focus = 5 - ease(t, 2150, 2500) - ease(t, 2400, 2810) - 0.5 * zoom;
  const color =
    t < 1560
      ? ["#ca71ba", "#a16b9d", "#727675", "#458453", "#25643b", "#133921"][
          Math.floor(progress(t, 770, 1560) * 6)
        ]
      : black;
  for (let i = 0; i < 6; i++) {
    if (t < 2110 && i !== 5) continue;
    const x =
      720 +
      (i - focus) * spacing -
      88 * ease(t, 4160, 4400) * (1 - gather) -
      (wordmark ? 326 * lock : 0);
    if (x < -size || x > 1440 + size) continue;
    // The middle mark takes over as the others fold away from the outside in.
    const delay = (3 - Math.abs(i - 3)) * 46;
    const fold = i === 3 ? 1 : 1 - ease(t, 4110 + delay, 4350 + delay);
    if (fold === 0) continue;
    c.save();
    c.translate(x, 405);
    c.scale((size * fold) / 100, (size * fold) / 100);
    const accent =
      i === 0 && t < 4100
        ? ["#438857", "#bf74b3", "#9a7098", "#4b7650"][Math.floor(t / 170) % 4]
        : black;
    character(c, i, t, reverse ? "#f8ffef" : i === 5 ? color : accent);
    c.restore();
  }
}

// The cloud steps in place, waves and snaps into the first logo shot.
const intro = 2500;
function cloud(c: Pen, t: number) {
  c.fillStyle = "#ff82d1";
  c.fillRect(0, 0, 720, 540);
  c.save();
  const stride = (t * Math.PI) / 370;
  const wave = Math.sin(stride * 1.9);
  const hop = 24 * Math.abs(Math.sin(stride));
  c.translate(360 + 27 * Math.sin(stride * 0.5), 265 - hop);
  const squash = pulse(t, 2130, 95);
  const zoom = 1 + 4 * ease(t, 2220, intro);
  c.scale(zoom * (1 + 0.14 * squash), zoom * (1 - 0.22 * squash));
  c.strokeStyle = "#141437";
  c.lineCap = "round";
  c.lineWidth = 17;
  for (const side of [-1, 1]) {
    const step = side * Math.sin(stride);
    const y = 245 + hop - Math.max(0, step) * 108;
    const x = 103 * side + 52 * step;
    c.beginPath();
    c.moveTo(side * 84, 98);
    c.quadraticCurveTo(side * 90 - 38, 188, x, y);
    c.lineTo(x + 32, y - 4);
    c.stroke();
  }
  c.rotate(-0.055 + 0.048 * Math.sin(stride));
  c.beginPath();
  c.moveTo(-220, 40);
  c.quadraticCurveTo(-314, -8, -290 + wave * 24, -112 + wave * 7);
  c.moveTo(230, 62);
  c.quadraticCurveTo(294, 100, 300, 25 + wave * 17);
  c.stroke();
  c.fillStyle = "#095cfb";
  c.fill(
    new Path2D(
      "M-203 125C-302 117 -309 -8 -226 -47C-229 -138 -145 -191 -68 -163C-4 -245 129 -201 140 -122C218 -133 258 -76 245 -12C318 40 267 141 187 124C150 174 59 166 22 133C-32 179 -110 165 -135 139Q-171 153 -203 125Z",
    ),
  );
  const blink = 1 - 0.94 * (pulse(t, 650, 50) + pulse(t, 1760, 55));
  for (const side of [-1, 1]) {
    c.save();
    c.translate(-45 + side * 43, -27);
    c.scale(1, blink);
    c.fillStyle = "#fff9f0";
    c.beginPath();
    c.ellipse(0, 0, 43, 50, 0.26, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = "#0d1030";
    c.beginPath();
    c.arc(14 * Math.sin(stride * 0.6 - 1), 7, 26, 0, 2 * Math.PI);
    c.fill();
    c.restore();
  }
  c.lineWidth = 13;
  c.beginPath();
  c.moveTo(54, 39);
  c.bezierCurveTo(78, 67, 121, 59, 132, 34);
  c.moveTo(124, 28);
  c.lineTo(141, 38);
  c.stroke();
  c.restore();
}

function broadcast(
  c: Pen,
  sheet: HTMLImageElement,
  wordmark: Path2D | null,
  t: number,
) {
  if (t < intro) return cloud(c, t);
  const time = t - intro;
  // Crop the wide montage. Ease back out before the six characters line up.
  const scale = 2 / 3 - ease(time, 2450, 3370) * 0.1;
  c.fillStyle = time >= 1650 && time < 2170 ? "#5ab471" : paper;
  c.fillRect(0, 0, 720, 540);
  c.save();
  c.translate(360, 270);
  c.scale(scale, scale);
  c.translate(-720, -405);
  paint(c, sheet, wordmark, time);
  c.restore();
}

// Positions in the 1440 × 810 studio render. Each badge occupies one atlas quadrant.
const badges = [
  [244, 236, 303],
  [1153, 190, 319],
  [242, 523, 340],
  [1195, 498, 357],
];

export default function PixelPerfectMotion({
  materials = "https://pixel-perfect-01.vercel.app/transitions/pixel-perfect-motion/materials.webp",
  studioPath = "https://pixel-perfect-01.vercel.app/transitions/pixel-perfect-motion",
  wordmarkPath,
}: {
  /** Directory containing the monitor and badge renders. */
  studioPath?: string;
  /** Five 1440 × 810 stills stacked vertically. */
  materials?: string;
  /** Optional final wordmark in a 75 × 8 viewBox. */
  wordmarkPath?: string;
}) {
  const [tv, setTv] = useState(true);
  const studio = tv ? studioPath : null;
  const stage = useRef<HTMLDivElement>(null);
  const stickers = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const playback = useRef<(restart: boolean) => void>(() => {});
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const scene = stage.current!;
    const resize = new ResizeObserver(
      ([
        {
          contentRect: { width, height },
        },
      ]) => {
        scene.style.transform = `scale(${Math.min(width / 1440, height / 810)}) translate(-50%, -50%)`;
      },
    );
    resize.observe(scene.parentElement!);
    const layer = stickers.current;
    const length = studio ? duration + intro : duration;
    const still = studio ? 320 : duration;
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    const wordmark = wordmarkPath ? new Path2D(wordmarkPath) : null;
    const sheet = new Image();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let active = true,
      visible = false,
      ready = false,
      running = !reduced.matches;
    let elapsed = running ? 0 : still,
      frame = 0,
      last = 0;
    function draw(time: number) {
      if (!studio) return paint(context, sheet, wordmark, time);
      broadcast(context, sheet, wordmark, time);
      if (!layer) return;
      const phase = (time * Math.PI * 2) / length;
      for (let i = 0; i < layer.children.length; i++) {
        const badge = layer.children[i] as HTMLElement;
        const a = phase + i * 1.72;
        badge.style.transform = `translate(${8 * Math.cos(a)}px, ${14 * Math.sin(2 * a)}px) rotate(${4 * Math.sin(a)}deg)`;
      }
    }
    function tick(now: number) {
      if (last) elapsed = (elapsed + now - last) % length;
      last = now;
      draw(elapsed);
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!active) return;
      setPlaying(running);
      if (visible && ready && running && !document.hidden)
        frame = requestAnimationFrame(tick);
      else if (!running) draw(elapsed);
    }
    function preference() {
      running = !reduced.matches;
      elapsed = running ? 0 : still;
      sync();
    }
    playback.current = (restart) => {
      if (restart || elapsed === length) elapsed = 0;
      running = restart || !running;
      sync();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(element);
    reduced.addEventListener("change", preference);
    document.addEventListener("visibilitychange", sync);
    draw(still);
    sheet.onload = sheet.onerror = () => {
      ready = true;
      sync();
    };
    sheet.src = materials;
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      reduced.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", sync);
      sheet.onload = sheet.onerror = null;
    };
  }, [materials, wordmarkPath, studio]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-white">
      <div
        ref={stage}
        className="absolute left-1/2 top-1/2 h-[810px] w-[1440px] origin-top-left overflow-hidden"
        style={{
          transform: "scale(0)",
          background: studio
            ? `url("${studio}/monitor.webp") center / cover no-repeat, linear-gradient(#d7d5d1,#f9f9f8 88%)`
            : paper,
        }}
      >
        {/* Homography from the 512 × 384 glass to the four projected bezel corners. */}
        <div
          className="relative size-full overflow-hidden"
          style={
            studio
              ? {
                  width: 512,
                  height: 384,
                  borderRadius: "9% / 11%",
                  transformOrigin: "0 0",
                  transform:
                    "matrix3d(.50784268,-.22209642,0,-.0002302517,-.10454732,.65775053,0,-.0001452051,0,0,1,0,447.54,257.112,0,1)",
                }
              : undefined
          }
        >
          <canvas
            width={studio ? 720 : 1440}
            height={studio ? 540 : 810}
            ref={canvas}
            role="img"
            aria-label={
              studio
                ? "A blue cloud waves on a vintage monitor surrounded by floating badges, then the Pixel Perfect logo plays"
                : "Pixel Perfect logo, from physical objects to animated pixel characters"
            }
            className="block size-full"
          />
          {studio && (
            <div
              className="absolute inset-0"
              style={{
                boxShadow:
                  "inset 0 5px 18px #100b2d80, inset 0 0 46px #240d3f52",
                background:
                  "repeating-linear-gradient(#2210441a 0 1px, transparent 1px 3px), radial-gradient(ellipse at 24% -18%,#fff9, transparent 52%), radial-gradient(ellipse at center,transparent 48%, #331a502b 86%)",
              }}
            />
          )}
        </div>
        {studio && (
          <div ref={stickers} aria-hidden="true">
            {badges.map(([x, y, size], i) => (
              <div
                key={i}
                className="absolute"
                style={{
                  width: size,
                  height: size,
                  left: x - size / 2,
                  top: y - size / 2,
                  backgroundImage: `url("${studio}/badges.webp")`,
                  backgroundSize: "200% 200%",
                  backgroundPosition: `${(i % 2) * 100}% ${i > 1 ? 100 : 0}%`,
                }}
              />
            ))}
          </div>
        )}
      </div>
      <div className="absolute left-2 top-2 flex gap-1">
        <button
          type="button"
          aria-label={playing ? "Pause animation" : "Play animation"}
          className="grid size-8 cursor-pointer place-items-center rounded-full bg-black/70 text-white hover:bg-black"
          onClick={() => playback.current(false)}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button
          type="button"
          aria-label="Replay animation"
          className="grid size-8 cursor-pointer place-items-center rounded-full bg-black/70 text-white hover:bg-black"
          onClick={() => playback.current(true)}
        >
          <RotateCcw size={14} />
        </button>
        <button
          type="button"
          aria-label={tv ? "Show animation only" : "Show CRT scene"}
          title={tv ? "Show animation only" : "Show CRT scene"}
          className="grid size-8 cursor-pointer place-items-center rounded-full bg-black/70 text-white hover:bg-black"
          onClick={() => setTv(!tv)}
        >
          {tv ? <Scan size={15} /> : <TvMinimal size={15} />}
        </button>
      </div>
    </div>
  );
}
