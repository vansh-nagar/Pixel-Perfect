"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Pause,
  Play,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Zap,
} from "lucide-react";
import { createScene, Drive, type Action } from "./night-drive-scene";

const keys: Record<string, Action> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "gas",
  ArrowDown: "brake",
  KeyA: "left",
  KeyD: "right",
  KeyW: "gas",
  KeyS: "brake",
  ShiftLeft: "boost",
  ShiftRight: "boost",
};
const actions = [
  ["left", ChevronLeft, "Steer left (A)"],
  ["right", ChevronRight, "Steer right (D)"],
  ["brake", ArrowDown, "Brake or hold to reverse (S)"],
  ["gas", ArrowUp, "Accelerate (W)"],
  ["boost", Zap, "Boost (hold Shift)"],
] as const;

/** Take the wheel of a classic 911 during a looping, lantern-lit night drive. */
export default function NightDrive({
  assets = "https://pixel-perfect-01.vercel.app/playground/night-drive",
  viewHref,
}: {
  assets?: string;
  viewHref?: string;
}) {
  const meter = useRef<HTMLInputElement>(null);
  const typed = useRef(false);
  const hold = useRef<(kmh: number) => void>(() => {});
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<HTMLAudioElement>(null);
  const driving = useRef(false);
  const paused = useRef(false);
  const inputs = useRef(new Map<string, Action>());
  const [mode, setMode] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [retry, setRetry] = useState(0);
  const refresh = useRef(() => {});
  function play(on: boolean) {
    paused.current = !on;
    setPlaying(on);
    if (!on) inputs.current.clear();
    refresh.current();
  }
  function takeWheel(on: boolean) {
    driving.current = on;
    setMode(on);
    inputs.current.clear();
    play(true);
  }
  useEffect(() => {
    const root = host.current!;
    const sound = engine.current!;
    sound.preservesPitch = false;
    const element = canvas.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const held = inputs.current;
    const drive = new Drive();
    const active = new Set<Action>();
    hold.current = (kmh) => {
      drive.target = kmh / 3.6;
    };
    let scene: Awaited<ReturnType<typeof createScene>> | undefined;
    let visible = false,
      alive = true,
      loading = false,
      frame = 0,
      last = 0;
    function tick(now: number) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      active.clear();
      held.forEach((a) => active.add(a));
      drive.update(dt, active, driving.current);
      scene!.draw(drive);
      const speed = Math.abs(drive.speed);
      if (meter.current && document.activeElement !== meter.current) {
        const reading =
          (drive.speed < -0.15 ? "R " : "") + Math.round(speed * 3.6);
        if (meter.current.value !== reading) meter.current.value = reading;
      }
      if (!sound.paused) {
        // Pitch climbs with speed, then ever more slowly past 54 km/h.
        const revs =
          speed < 15 ? speed * 0.08 : 1.2 + 0.25 * Math.log2(speed / 15);
        const rate =
          0.81 +
          Math.min(3, revs) +
          (active.has("gas") ? 0.11 : 0) +
          drive.boost * 0.3;
        if (Math.abs(sound.playbackRate - rate) > 0.015)
          sound.playbackRate = rate;
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (scene && visible && !document.hidden && !paused.current) {
        frame = requestAnimationFrame(tick);
        if (!sound.muted && sound.paused)
          void sound.play().catch(() => setMuted(true));
      } else {
        sound.pause();
        held.clear();
      }
    }
    refresh.current = sync;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !scene && !loading) {
        loading = true;
        createScene(element, assets)
          .then((result) => {
            if (!alive) {
              result.dispose();
              return;
            }
            scene = result;
            scene.draw(drive);
            setStatus("ready");
            sync();
          })
          .catch(() => {
            if (alive) setStatus("error");
          });
      }
      sync();
    });
    function preference() {
      paused.current = motion.matches;
      setPlaying(!paused.current);
      sync();
    }
    function keyDown(e: KeyboardEvent) {
      if (e.target === meter.current) return;
      const action = keys[e.code];
      if (!action || !scene || !visible || e.metaKey || e.ctrlKey || e.altKey)
        return;
      if (viewHref && !root.contains(document.activeElement)) {
        if (document.activeElement !== document.body || !root.matches(":hover"))
          return;
        root.focus({ preventScroll: true });
      }
      e.preventDefault();
      if (e.repeat) return;
      if (!driving.current) {
        driving.current = true;
        setMode(true);
      }
      if (paused.current) {
        paused.current = false;
        setPlaying(true);
        sync();
      }
      held.set(e.code, action);
    }
    const keyUp = (e: KeyboardEvent) => {
      held.delete(e.code);
    };
    const release = () => held.clear();
    preference();
    observer.observe(root);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", release);
    motion.addEventListener("change", preference);
    return () => {
      alive = false;
      held.clear();
      cancelAnimationFrame(frame);
      sound.pause();
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", release);
      motion.removeEventListener("change", preference);
      scene?.dispose();
    };
  }, [assets, retry, viewHref]);

  const button =
    "grid size-9 cursor-pointer place-items-center rounded-full bg-black/60 text-white backdrop-blur-md hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white active:scale-95";
  return (
    <div
      ref={host}
      tabIndex={-1}
      onPointerDown={(event) => {
        if (event.target === canvas.current)
          host.current?.focus({ preventScroll: true });
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          for (const key of inputs.current.keys())
            if (Number.isNaN(Number(key))) inputs.current.delete(key);
        }
      }}
      className="relative flex size-full items-center justify-center overflow-hidden bg-black text-white outline-none select-none"
      style={{
        backgroundImage:
          status !== "ready" ? `url("${assets}/poster.webp")` : undefined,
        backgroundSize: "contain",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
      }}
    >
      <canvas
        ref={canvas}
        width={720}
        height={1280}
        className={`block size-full object-contain ${status !== "ready" ? "opacity-0" : ""}`}
        aria-label="A 3D Porsche 911 driving past lantern-lit shopfronts. Steer with A and D, accelerate with W and brake with S, or use arrow keys. Hold Shift to boost."
      />
      <audio
        ref={engine}
        src={assets + "/street.m4a"}
        loop
        muted={muted}
        preload="none"
      />
      {status === "error" ? (
        <button
          className="absolute cursor-pointer rounded-full bg-black/75 px-4 py-2 text-sm"
          type="button"
          onClick={() => {
            setStatus("loading");
            setRetry((n) => n + 1);
          }}
        >
          3D unavailable · Retry
        </button>
      ) : (
        <div className="absolute top-2 left-2 flex gap-1 sm:top-3 sm:left-3 sm:gap-1.5">
          <button
            type="button"
            className="flex h-9 cursor-pointer items-center gap-2 rounded-full bg-black/70 px-3 text-sm font-medium backdrop-blur-md hover:bg-black/85 active:scale-95 disabled:cursor-wait"
            title={
              mode ? "Return to auto-drive" : "Drive with WASD or arrow keys"
            }
            disabled={status !== "ready"}
            onClick={() => {
              host.current?.focus({ preventScroll: true });
              takeWheel(!mode);
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <circle cx="12" cy="12" r="9.5" />
              <path d="M3 10Q12 7 21 10M3 11Q10 11 11 21M21 11Q14 11 13 21" />
              <circle cx="12" cy="12" r="1" />
            </svg>
            {status === "loading" ? "Starting…" : mode ? "Auto" : "Drive"}
          </button>
          <button
            type="button"
            className={button}
            onClick={() => play(!playing)}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button
            type="button"
            className={button}
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={() => {
              const audio = engine.current!;
              audio.muted = !muted;
              setMuted(!muted);
              if (!muted) audio.pause();
              else refresh.current();
            }}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          {viewHref && (
            <a
              href={viewHref}
              className={button}
              aria-label="Open Night Drive"
              title="Open Night Drive"
            >
              <ArrowUpRight size={18} />
            </a>
          )}
        </div>
      )}
      {mode && status === "ready" && (
        <div
          className={`@container absolute flex w-full max-w-[540px] gap-1.5 px-2 ${viewHref ? "bottom-14" : "bottom-[max(1.5rem,env(safe-area-inset-bottom))]"}`}
        >
          <label
            title="Type a speed"
            className="absolute left-1/2 top-1/2 -translate-1/2 cursor-text rounded-xl bg-black/60 px-2 py-1.5 text-center leading-none backdrop-blur-sm hover:bg-black/80 has-focus:bg-black/80 has-focus:outline-2 has-focus:outline-white"
          >
            <input
              ref={meter}
              type="text"
              inputMode="numeric"
              enterKeyHint="go"
              autoComplete="off"
              maxLength={6}
              aria-label="Speed in km/h. Type a number to hold that speed."
              className="block w-[6ch] bg-transparent text-center text-lg leading-5 font-medium tabular-nums outline-none select-text"
              onFocus={(e) => {
                typed.current = false;
                e.currentTarget.select();
              }}
              onChange={(e) => {
                typed.current = true;
                e.currentTarget.value = e.currentTarget.value.replace(
                  /\D/g,
                  "",
                );
              }}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== "Escape") return;
                if (e.key === "Escape") typed.current = false;
                host.current?.focus({ preventScroll: true });
              }}
              onBlur={(e) => {
                if (!typed.current || !e.currentTarget.value) return;
                hold.current(Number(e.currentTarget.value));
                if (paused.current) play(true);
              }}
            />
            <span className="text-[10px] text-white/75">km/h</span>
          </label>
          {actions.map(([action, Icon, label]) => (
            <button
              key={action}
              type="button"
              aria-label={label}
              title={label}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                if (paused.current) play(true);
                inputs.current.set(String(e.pointerId), action);
              }}
              onPointerUp={(e) => inputs.current.delete(String(e.pointerId))}
              onPointerCancel={(e) =>
                inputs.current.delete(String(e.pointerId))
              }
              onLostPointerCapture={(e) =>
                inputs.current.delete(String(e.pointerId))
              }
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  if (paused.current) play(true);
                  inputs.current.set(e.code, action);
                }
              }}
              onKeyUp={(e) => inputs.current.delete(e.code)}
              className={`flex cursor-pointer touch-none items-center justify-center gap-1.5 rounded-2xl border border-white/30 bg-black/50 text-sm font-medium text-white backdrop-blur-md active:scale-95 active:bg-white/90 active:text-black ${action === "boost" ? "absolute right-2 bottom-full mb-1.5 h-11 w-[calc(2*clamp(2.75rem,14cqw,3.5rem)+0.375rem)]" : "size-[clamp(2.75rem,14cqw,3.5rem)]"} ${action === "brake" ? "ml-auto" : ""}`}
            >
              {action === "boost" ? (
                <>
                  <Icon size={16} fill="currentColor" /> Boost
                </>
              ) : (
                <Icon size={24} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
