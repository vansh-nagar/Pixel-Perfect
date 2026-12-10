/**
 * A ray-marched black hole: light bends around the event horizon, lifting the far side of a molten accretion disk into a glowing arc, ringed by drifting stars.
 */
"use client";

import { useEffect, useMemo, useRef } from "react";

import { cn } from "@/lib/utils";

const VERT = `
attribute vec2 p;
void main(){ gl_Position = vec4(p, 0.0, 1.0); }
`;

// Schwarzschild null geodesics in their Newtonian form: a = -1.5 h² p / r⁵ with
// the horizon at r = 1. Every pixel's ray is stepped toward the hole, bent by that
// force, and picks up light each time it crosses the disk plane (y = 0).
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;

const float RIN = 2.3;
const float ROUT = 11.0;

float hash(vec3 p){
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x){
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

float diskLight(vec3 c, vec3 dir){
  float rr = length(c.xz);
  float t = (rr - RIN) / (ROUT - RIN);
  // Inner orbits turn faster (Kepler), which shears the streaks into arcs.
  float a = atan(c.z, c.x) + uTime * 7.0 / pow(rr, 1.5);
  vec2 ring = vec2(cos(a), sin(a));
  float n = noise(vec3(rr * 5.0, ring * 1.3)) * 0.6
          + noise(vec3(rr * 14.0, ring * 2.6)) * 0.4;
  float profile = pow(1.0 - t, 2.4) * smoothstep(RIN, RIN + 0.4, rr);
  vec3 orbit = normalize(vec3(-c.z, 0.0, c.x));
  float beaming = 1.0 + 0.3 * dot(orbit, -dir);
  return profile * (0.2 + n * n * 1.6) * beaming;
}

vec3 ramp(float i){
  vec3 deep = vec3(0.85, 0.22, 0.03);
  vec3 amber = vec3(1.0, 0.6, 0.2);
  vec3 white = vec3(1.0, 0.96, 0.86);
  vec3 col = mix(deep, amber, smoothstep(0.0, 0.45, i));
  return mix(col, white, smoothstep(0.3, 0.8, i));
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  float elev = radians(3.5);
  vec3 ro = vec3(0.0, sin(elev), -cos(elev)) * 15.0;
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  vec3 v = normalize(fw + (uv.x * rt + uv.y * up) * 0.95);
  vec3 p = ro;

  float jitter = 0.75 + 0.5 * hash(vec3(gl_FragCoord.xy, 3.0));
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float haze = 0.0;

  for (int i = 0; i < 260; i++) {
    float r = length(p);
    if (r < 1.0 || r > 40.0 || alpha > 0.98) break;
    float dt = clamp(0.07 * r, 0.025, 0.9) * jitter;
    v += -1.5 * h2 * p / pow(r, 5.0) * dt;
    vec3 pn = p + v * dt;

    if (p.y * pn.y < 0.0) {
      vec3 c = mix(p, pn, p.y / (p.y - pn.y));
      float rr = length(c.xz);
      if (rr > RIN && rr < ROUT) {
        float I = diskLight(c, normalize(v)) * (v.y > 0.0 ? 0.5 : 1.0);
        col += (1.0 - alpha) * ramp(I) * I * 7.0;
        alpha += (1.0 - alpha) * clamp(I * 1.6, 0.0, 0.95);
      }
    }

    float rr = length(p.xz);
    haze += exp(-abs(p.y) * 1.2) * exp(-max(rr - RIN, 0.0) * 0.4) * step(RIN, rr) * dt * 0.008;
    haze += exp(-(r - 1.5) * 1.4) * dt * 0.006;
    p = pn;
  }

  col += (1.0 - alpha) * vec3(1.0, 0.42, 0.1) * haze;

  // Screen-space bloom so the core reads as light, not a hole punched in the page.
  float d = length(uv * vec2(0.75, 1.0));
  col += vec3(1.0, 0.45, 0.12) * (exp(-d / 0.3) * 0.16 + exp(-d / 0.6) * 0.08);

  col = 1.0 - exp(-col * 1.5);
  vec3 bg = vec3(0.03, 0.012, 0.0);
  gl_FragColor = vec4(bg + col * (1.0 - bg), 1.0);
}
`;

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

export default function BlackHole({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const stars = useMemo(() => {
    const rand = seeded(7);
    return Array.from({ length: 42 }, () => ({
      top: `${rand() * 100}%`,
      left: `${rand() * 100}%`,
      duration: `${10 + rand() * 4}s`,
      delay: `${rand() * 3}s`,
      drift: `translate(${(rand() - 0.5) * 220}px, ${(rand() - 0.5) * 220}px)`,
    }));
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");

    // The glow is soft, so rendering under native resolution costs nothing visible
    // and keeps the 260-step march cheap.
    const scale = Math.min(window.devicePixelRatio || 1, 2) * 0.7;
    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = false;
    let last = performance.now();
    let time = 4;

    const draw = () => {
      gl.uniform1f(uTime, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const tick = (now: number) => {
      time += Math.min(now - last, 50) / 1000;
      last = now;
      draw();
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (reduced || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const ro = new ResizeObserver(() => {
      resize();
      draw();
    });
    ro.observe(host);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(host);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={cn("relative h-full w-full overflow-hidden bg-[#080300]", className)}
    >
      <style>{`
        @keyframes bh-spin-back { to { transform: translate(-50%, -50%) rotate(-360deg) } }
        @keyframes bh-twinkle {
          0% { background: transparent; transform: translate(0) scale(1) }
          10% { background: #fff }
          100% { background: #fff; transform: var(--drift) scale(0.5) }
        }
      `}</style>

      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        style={{
          maskImage: "radial-gradient(50% 50% at 50% 50%, #000 60%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(50% 50% at 50% 50%, #000 60%, transparent 100%)",
        }}
      />

      <div
        className="pointer-events-none absolute top-1/2 left-1/2 aspect-square h-[125%] motion-safe:animate-[bh-spin-back_70s_linear_infinite]"
        style={{
          transform: "translate(-50%, -50%)",
          maskImage:
            "radial-gradient(50% 50% at 50% 50%, transparent 27%, #000 48%, rgb(0 0 0 / 0.8) 75%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(50% 50% at 50% 50%, transparent 27%, #000 48%, rgb(0 0 0 / 0.8) 75%, transparent 100%)",
        }}
      >
        {stars.map((s, i) => (
          <span
            key={i}
            className="absolute size-[2px] rounded-full motion-safe:animate-[bh-twinkle_linear_infinite] motion-reduce:bg-white"
            style={
              {
                top: s.top,
                left: s.left,
                opacity: i % 3 === 2 ? 0.5 : 1,
                animationDuration: s.duration,
                animationDelay: s.delay,
                "--drift": s.drift,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
