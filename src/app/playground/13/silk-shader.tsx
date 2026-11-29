"use client";

/**
 * Full-bleed WebGL canvas painting silky folds: a domain-warped noise field gives the
 * soft light/dark petals, its contours become fine hairline striations, and a thin-film
 * palette lays an orange/blue iridescent band along the fold edges.
 *
 * Time comes from `getTime` (seconds) so a parent can play, pause and scrub it. While
 * the slide is leaving (AnimatePresence exit) it free-runs from where it was.
 */

import { useIsPresent } from "motion/react";
import { useEffect, useRef } from "react";

export type SilkLook = {
  /** Offsets the noise so every slide is a different composition. */
  seed: number;
  /** Zoom: lower = bigger, calmer folds. */
  scale: number;
  /** Striation density. */
  lines: number;
  /** 0 = neutral greys, 1 = warm paper tones. */
  warm: number;
  /** Strength of the iridescent band, 0–1. */
  prism: number;
  /** Overall flow speed. */
  speed: number;
};

const VERT = /* glsl */ `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform float uScale;
uniform float uLines;
uniform float uWarm;
uniform float uPrism;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// Few octaves on purpose: big smooth folds, not marble.
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = r * p * 2.03 + 1.7;
    a *= 0.5;
  }
  return v / 0.875;
}

// Slow flow field that bends the folds and combs the hairlines along them.
vec2 flow(vec2 p, float t) {
  return vec2(fbm(p * 0.6 + vec2(0.0, t * 0.06)),
              fbm(p * 0.6 + vec2(4.1, 2.3) - t * 0.05));
}

// Petal mask: 0 in the dark gaps, 1 on the lit surface.
float petal(vec2 p, vec2 q) {
  float b = fbm(p * 0.85 + 1.9 * q);
  return smoothstep(0.32, 0.6, b);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  // Stretch along one axis so the folds sweep like petals.
  vec2 p = rot * uv * vec2(0.75, 1.6) * uScale + uSeed;
  float t = uTime;

  vec2 q = flow(p, t);
  float m = petal(p, q);

  // Fold direction from the mask's slope; fringes split along it.
  float e = 0.01;
  vec2 g = vec2(petal(p + vec2(e, 0.0), q) - m, petal(p + vec2(0.0, e), q) - m) / e;
  vec2 d = length(g) > 1e-4 ? normalize(g) : vec2(0.0);

  // Chromatic dispersion: each channel sees the edge slightly shifted, so light
  // fringes orange on one side of a fold and blue on the other.
  float spread = 0.035 * uPrism;
  float mr = petal(p + d * spread, q);
  float mb = petal(p - d * spread, q);
  vec3 lit = vec3(mr, m, mb);

  vec3 paper = mix(vec3(0.84, 0.85, 0.87), vec3(0.92, 0.89, 0.84), uWarm);
  vec3 ink = vec3(0.02, 0.022, 0.026);
  vec3 col = mix(ink, paper, lit);

  // Warm/cool boost inside the fringe so it reads as light, not a colour shift.
  // Narrow bands only: orange where red leads, blue where blue leads.
  float fringe = smoothstep(0.12, 0.7, abs(mr - mb));
  vec3 tint = mr > mb ? vec3(1.0, 0.52, 0.18) : vec3(0.36, 0.52, 1.0);
  // Light the band by its brighter side so the blue on the shadow side still glows.
  col = mix(col, tint * (0.5 + 0.7 * max(mr, mb)), fringe * 0.65 * min(uPrism, 1.0));

  // Soft relief across the surface.
  float relief = fbm(p * 1.6 + q * 2.0 - t * 0.03);
  col *= 0.86 + 0.2 * relief;

  // Dense hairlines combed along the flow, strongest on the lit surface.
  float phase = dot(p + 2.2 * q, vec2(0.35, 1.0)) * uLines;
  float hair = smoothstep(0.78, 1.0, sin(phase + fbm(p * 6.0) * 2.0));
  col *= 1.0 - hair * 0.28 * m;

  // Vignette and grain keep it photographic.
  col *= 1.0 - 0.3 * dot(uv, uv);
  col += (hash(gl_FragCoord.xy + fract(t * 7.0) * 91.0) - 0.5) * 0.03;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export default function SilkShader({
  look,
  getTime,
  className = "",
}: {
  look: SilkLook;
  getTime: () => number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isPresent = useIsPresent();
  const presentRef = useRef(isPresent);
  useEffect(() => {
    presentRef.current = isPresent;
  }, [isPresent]);

  // Keep the latest props reachable from the render loop without restarting GL.
  const lookRef = useRef(look);
  const timeRef = useRef(getTime);
  useEffect(() => {
    lookRef.current = look;
    timeRef.current = getTime;
  }, [look, getTime]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = (name: string) => gl.getUniformLocation(prog, name);
    const uRes = u("uRes");
    const uTime = u("uTime");
    const uSeed = u("uSeed");
    const uScale = u("uScale");
    const uLines = u("uLines");
    const uWarm = u("uWarm");
    const uPrism = u("uPrism");

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    let raf = 0;
    let last = performance.now();
    let local = timeRef.current();
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      // Follow the parent clock while on screen; free-run during the exit animation.
      local = presentRef.current ? timeRef.current() : local + dt;
      const l = lookRef.current;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, local * l.speed);
      gl.uniform1f(uSeed, l.seed);
      gl.uniform1f(uScale, l.scale);
      gl.uniform1f(uLines, l.lines);
      gl.uniform1f(uWarm, l.warm);
      gl.uniform1f(uPrism, l.prism);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={`block h-full w-full ${className}`} />;
}
