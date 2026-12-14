"use client";

import {
  Pause,
  Volume2,
  VolumeX,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  RotateCcw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Race, lapTime } from "./circuit";
import { background, cockpit, hud, logo, panorama } from "./pixels";
import { createWorld } from "./world";
import styles from "./race.module.css";

type Phase = "ready" | "driving" | "paused" | "finished";
type Action = "start" | "pause" | "reset" | "sound";
type Input = "left" | "right" | "gas" | "brake";
const keys: Record<string, Input> = {
  KeyW: "gas",
  ArrowUp: "gas",
  KeyS: "brake",
  ArrowDown: "brake",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};

function motor() {
  const audio = new AudioContext();
  const gain = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.frequency.value = 590;
  gain.gain.value = 0;
  filter.connect(gain).connect(audio.destination);
  const waves = [1, 1.018, 2].map((ratio) => {
    const wave = audio.createOscillator();
    wave.type = "sawtooth";
    wave.connect(filter);
    wave.start();
    return { wave, ratio };
  });
  return {
    update(race: Race, enabled: boolean) {
      const t = audio.currentTime;
      const hz =
        42 + Math.min(80, race.speed * 5) + ((race.speed * 3.6) % 39) * 3;
      waves.forEach(({ wave, ratio }) =>
        wave.frequency.setTargetAtTime(hz * ratio, t, 0.04),
      );
      gain.gain.setTargetAtTime(enabled ? 0.037 : 0, t, 0.05);
    },
    close() {
      void audio.close();
    },
  };
}

export default function Slipstream({
  embedded = false,
  backHref,
}: {
  embedded?: boolean;
  backHref?: string;
}) {
  const game = useRef<HTMLElement>(null);
  const road = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [sound, setSound] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState({
    place: 0,
    total: 0,
    best: 0,
    record: 0,
  });
  const act = useRef<(action: Action) => void>(() => {});
  const touches = useRef(new Map<number, Input>());

  useEffect(() => {
    const root = game.current!;
    const track = road.current!,
      front = overlay.current!,
      back = sky.current!;
    const c = front.getContext("2d")!,
      b = back.getContext("2d")!;
    let world: ReturnType<typeof createWorld>;
    try {
      world = createWorld(track);
    } catch (error) {
      console.error(error);
      requestAnimationFrame(() => setError(true));
      return;
    }
    const pressed = new Set<string>();
    const fingers = touches.current;
    const touch = matchMedia("(any-pointer:coarse)");
    let race = new Race();
    let mode: Phase = "ready";
    let audio: ReturnType<typeof motor> | undefined;
    let enabled = false;
    let raf = 0,
      previous = 0;
    let mountains: HTMLCanvasElement;
    function draw() {
      const yaw = world.render(race, mode === "ready");
      background(b, mountains, yaw);
      c.clearRect(0, 0, front.width, front.height);
      cockpit(c, race, touch.matches);
      if (mode === "ready") logo(c);
      if (mode === "driving" || mode === "paused") hud(c, race);
    }
    function resize() {
      if (!track.clientWidth || !track.clientHeight) return;
      const ratio = track.clientWidth / track.clientHeight;
      const w = Math.round(Math.max(320, Math.min(640, ratio * 288)));
      const h = Math.round(w / ratio);

      front.width = back.width = w;
      front.height = back.height = h;
      mountains = panorama(w, h);
      world.resize(w, h);
      draw();
    }
    function transition(next: Phase) {
      mode = next;
      setPhase(next);
      pressed.clear();
      fingers.clear();
      previous = 0;
      cancelAnimationFrame(raf);
      audio?.update(race, enabled && next === "driving");
      draw();
      if (next === "driving") {
        if (embedded) root.focus({ preventScroll: true });
        raf = requestAnimationFrame(frame);
      }
    }
    function finish() {
      let record = race.best;
      try {
        const saved = Number(localStorage.getItem("slipstream:best"));
        if (saved > 0) record = Math.min(saved, race.best);
        localStorage.setItem("slipstream:best", String(record));
      } catch {
        /* Timing remains available in private browsing. */
      }
      setResult({
        place: race.place,
        total: race.time,
        best: race.best,
        record,
      });
      transition("finished");
    }
    function frame(now: number) {
      let dt = previous ? Math.min(0.1, (now - previous) / 1000) : 0;
      previous = now;
      const inputs = new Set([...pressed].map((code) => keys[code]));
      fingers.forEach((value) => inputs.add(value));
      const turn = Number(inputs.has("right")) - Number(inputs.has("left"));
      while (dt > 0) {
        const step = Math.min(dt, 1 / 120);
        race.update(step, turn, inputs.has("gas"), inputs.has("brake"));
        dt -= step;
      }
      if (race.finished) {
        finish();
        return;
      }
      audio?.update(race, enabled);
      draw();
      raf = requestAnimationFrame(frame);
    }
    act.current = (action) => {
      if (action === "sound") {
        audio ??= motor();
        enabled = !enabled;
        setSound(enabled);
        audio.update(race, enabled && mode === "driving");
      } else if (action === "pause") {
        if (mode === "driving") transition("paused");
        else if (mode === "paused") transition("driving");
      } else {
        if (action === "reset" || mode !== "paused") race = new Race();
        transition("driving");
      }
    };
    function keydown(event: KeyboardEvent) {
      if (embedded && !root.contains(document.activeElement)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const code = event.code;
      if (code in keys) {
        event.preventDefault();
        if (mode === "ready" && keys[code] === "gas") act.current("start");
        pressed.add(code);
      } else if (!event.repeat) {
        if (code === "KeyP" || code === "Escape") act.current("pause");
        if (code === "KeyR") act.current("reset");
        if (
          (code === "Enter" || code === "Space") &&
          mode !== "driving" &&
          !(
            event.target instanceof HTMLButtonElement ||
            event.target instanceof HTMLAnchorElement
          )
        ) {
          event.preventDefault();
          act.current("start");
        }
      }
    }
    const keyup = (event: KeyboardEvent) => pressed.delete(event.code);
    const blur = () => {
      if (mode === "driving") transition("paused");
    };
    const visibility = () => {
      if (document.hidden) blur();
    };
    const observer = new ResizeObserver(resize);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) blur();
    });
    if (embedded) visibilityObserver.observe(root);
    function focusOutside(event: Event) {
      if (event.target instanceof Node && !root.contains(event.target)) blur();
    }
    if (embedded) {
      document.addEventListener("focusin", focusOutside);
      document.addEventListener("pointerdown", focusOutside);
    }
    resize();
    observer.observe(track);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("focusin", focusOutside);
      document.removeEventListener("pointerdown", focusOutside);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      audio?.close();
      world.dispose();
      fingers.clear();
    };
  }, [embedded]);

  function pedal(input: Input, label: string) {
    return (
      <button
        aria-label={label}
        data-input={input}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          touches.current.set(event.pointerId, input);
        }}
        onLostPointerCapture={(event) =>
          touches.current.delete(event.pointerId)
        }
      >
        {input === "left" ? (
          <ChevronLeft />
        ) : input === "right" ? (
          <ChevronRight />
        ) : (
          label
        )}
      </button>
    );
  }
  return (
    <section
      ref={game}
      tabIndex={embedded ? 0 : undefined}
      className={styles.game}
      data-embedded={embedded}
      aria-label="Slipstream Formula racing"
    >
      <canvas ref={sky} aria-hidden />
      <canvas ref={road} aria-label="Sunset circuit, cockpit view" />
      <canvas ref={overlay} aria-hidden />
      {backHref && phase !== "driving" && (
        <a href={backHref} className={styles.back} aria-label="Back to Random">
          <ArrowLeft size={19} />
        </a>
      )}
      <div className={styles.actions}>
        <button
          aria-label={sound ? "Mute engine" : "Enable engine sound"}
          onClick={() => act.current("sound")}
        >
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>
        {phase === "driving" && (
          <button aria-label="Pause race" onClick={() => act.current("pause")}>
            <Pause size={18} fill="currentColor" />
          </button>
        )}
      </div>
      {error ? (
        <div className={styles.screen}>Enable WebGL 2 and reload to race.</div>
      ) : phase === "ready" ? (
        <>
          {!embedded && <h1 className="sr-only">Slipstream</h1>}
          <div className={styles.start}>
            <button
              className={styles.primary}
              onClick={() => act.current("start")}
            >
              Start race <ChevronsRight strokeWidth={3} />
            </button>
            <div className={styles.keys}>
              <span>
                <kbd>W</kbd> Gas
              </span>
              <span>
                <kbd>A</kbd>
                <kbd>D</kbd> Steer
              </span>
              <span>
                <kbd>S</kbd> Brake
              </span>
              <span>
                <kbd>P</kbd> Pause
              </span>
            </div>
          </div>
        </>
      ) : phase === "driving" ? (
        <div className={styles.controls}>
          <div>
            {pedal("left", "Left")}
            {pedal("right", "Right")}
          </div>
          <div>
            {pedal("brake", "Brake")}
            {pedal("gas", "Gas")}
          </div>
        </div>
      ) : (
        <div className={styles.screen}>
          <h2>{phase === "paused" ? "Paused" : "P" + result.place + " / 8"}</h2>
          {phase === "finished" && (
            <dl>
              {[
                ["Race time", result.total],
                ["Best lap", result.best],
                ["Record", result.record],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{lapTime(Number(value))}</dd>
                </div>
              ))}
            </dl>
          )}
          <button
            className={styles.primary}
            onClick={() => act.current("start")}
          >
            {phase === "paused" ? "Resume" : "Race again"} <ChevronsRight />
          </button>
          {phase === "paused" && (
            <button
              className={styles.reset}
              onClick={() => act.current("reset")}
            >
              <RotateCcw size={16} /> Restart race
            </button>
          )}
        </div>
      )}
    </section>
  );
}
