"use client";

/**
 * A photo run through drifting gradient maps, with crop-marked windows that re-render the same spot as dither, halftone, pixel, mono and x-ray, snapping to a pixel grid as they reshuffle, plus a lens that follows the cursor.
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";

/** Five colours per map, darkest tone first. */
export type Palette = [string, string, string, string, string];

const DEFAULT_PALETTES: Palette[] = [
  ["#0b0d12", "#1a24d6", "#5a73ff", "#c8ff3a", "#f3f0e8"], // volt: ink, electric blue, acid lime, paper
  ["#120a0a", "#5a1020", "#ff4d1a", "#ffc46b", "#fbf3e6"], // ember
  ["#0d0718", "#4b1fa8", "#ff3fa4", "#ffd5ec", "#faf6fb"], // ultraviolet
];

const FILTERS = ["Dither", "Halftone", "Pixel", "Mono", "X-ray"] as const;

type Rect = [x: number, y: number, w: number, h: number]; // fractions of the box

type PanelDef = {
  /** Index into FILTERS. */
  mode: number;
  /** One rect per layout; panels tween between layouts on every beat. */
  layouts: Rect[];
  /** Parallax strength against the pointer. */
  depth: number;
  labelSide: "left" | "right";
};

const PANELS: PanelDef[] = [
  {
    mode: 1,
    depth: 0.6,
    labelSide: "left",
    layouts: [
      [0.06, 0.08, 0.2, 0.34],
      [0.58, 0.06, 0.17, 0.3],
      [0.05, 0.5, 0.16, 0.42],
    ],
  },
  {
    mode: 0,
    depth: 1,
    labelSide: "right",
    layouts: [
      [0.1, 0.52, 0.2, 0.44],
      [0.04, 0.44, 0.18, 0.5],
      [0.76, 0.46, 0.18, 0.42],
    ],
  },
  {
    mode: 2,
    depth: 1.3,
    labelSide: "left",
    layouts: [
      [0.66, 0.1, 0.2, 0.34],
      [0.24, 0.12, 0.18, 0.36],
      [0.38, 0.06, 0.2, 0.32],
    ],
  },
  {
    mode: 3,
    depth: 0.5,
    labelSide: "left",
    layouts: [
      [0.47, 0.42, 0.24, 0.52],
      [0.46, 0.46, 0.26, 0.48],
      [0.2, 0.42, 0.26, 0.52],
    ],
  },
  {
    mode: 4,
    depth: 1.6,
    labelSide: "right",
    layouts: [
      [0.32, 0.16, 0.12, 0.24],
      [0.8, 0.5, 0.12, 0.26],
      [0.66, 0.08, 0.12, 0.26],
    ],
  },
];

const LENS_W = 0.16;
const LENS_H = 0.28;
const COUNT = PANELS.length + 1; // + the cursor lens, drawn last (on top)

const BEAT = 2.4; // seconds between layout changes
const MOVE = 0.95; // seconds a layout change takes
const STAGGER = 0.05;
const GRID = 8; // panel edges snap to this many CSS px
const HOLD = 7; // seconds each palette holds
const FADE = 2.5; // seconds to cross-fade to the next

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;

  #define COUNT ${COUNT}

  uniform sampler2D uTex;
  uniform vec2 uTexSize;
  uniform vec2 uSize;      // CSS px
  uniform float uDpr;
  uniform float uTime;
  uniform vec2 uFocus;
  uniform vec2 uLevels;
  uniform float uLod;      // mip level that matches one screen pixel
  uniform vec2 uMouse;     // CSS px
  uniform vec2 uMouseN;    // 0..1, smoothed
  uniform float uHeat;
  uniform float uIntro;
  uniform vec3 uPalA[5];
  uniform vec3 uPalB[5];
  uniform float uPalMix;
  uniform vec4 uRects[COUNT];  // x, y, w, h in CSS px (top-left origin)
  uniform vec2 uMeta[COUNT];   // mode, visible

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

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + 11.7;
      a *= 0.5;
    }
    return v;
  }

  // Cover-fit UV for a CSS-px position: focus point, breathing push-in, pointer parallax
  // and a slow flowing warp. Windows sample through this too, so they stay aligned.
  vec2 sceneUv(vec2 px) {
    vec2 n = px / uSize;
    float boxAspect = uSize.x / uSize.y;
    float texAspect = uTexSize.x / uTexSize.y;
    vec2 scale = boxAspect > texAspect ? vec2(1.0, texAspect / boxAspect) : vec2(boxAspect / texAspect, 1.0);
    float zoom = 1.03 + 0.04 * sin(uTime * 0.11) + 0.02 * sin(uTime * 0.047 + 1.3);
    vec2 p = vec2(n.x - 0.5, 0.5 - n.y) + (uMouseN - 0.5) * 0.025;
    // Textures are flipped on upload, so v runs bottom-up while focus is given top-down.
    vec2 uv = vec2(uFocus.x, 1.0 - uFocus.y) + p * scale / zoom;
    float t = uTime * 0.06;
    vec2 q = n * vec2(boxAspect, 1.0) * 2.2;
    vec2 warp = vec2(fbm(q + vec2(t, -t * 0.7)), fbm(q + vec2(-t * 0.8, t) + 5.2)) - 0.5;
    return uv + warp * 0.03;
  }

  // Levelled luminance with a soft blur (ring of taps on a blurry mip). The mip level is
  // explicit: the windows sample per cell, and implicit derivatives would jump to the
  // blurriest mip along every cell edge.
  float tone(vec2 uv, float radius, float bias) {
    const vec3 W = vec3(0.299, 0.587, 0.114);
    float lod = uLod + bias;
    float acc = dot(textureLod(uTex, uv, lod).rgb, W) * 2.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785398;
      acc += dot(textureLod(uTex, uv + vec2(cos(a), sin(a)) * radius, lod).rgb, W);
    }
    return smoothstep(uLevels.x, uLevels.y, acc / 10.0);
  }

  float poster(float t, float n, float soft) {
    float x = t * n;
    return (floor(x) + smoothstep(0.5 - soft, 0.5 + soft, fract(x))) / n;
  }

  vec3 stop(int i) {
    vec3 a = uPalA[0];
    vec3 b = uPalB[0];
    for (int k = 0; k < 5; k++) if (k == i) { a = uPalA[k]; b = uPalB[k]; }
    return mix(a, b, uPalMix);
  }

  vec3 gmap(float t) {
    t = clamp(t, 0.0, 1.0) * 4.0;
    vec3 c = mix(stop(0), stop(1), smoothstep(0.0, 1.0, t));
    c = mix(c, stop(2), smoothstep(1.0, 2.0, t));
    c = mix(c, stop(3), smoothstep(2.0, 3.0, t));
    c = mix(c, stop(4), smoothstep(3.0, 4.0, t));
    return c;
  }

  float bayer4(vec2 p) {
    vec2 c = mod(floor(p), 4.0);
    int i = int(c.x + c.y * 4.0);
    float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    float v = 0.0;
    for (int k = 0; k < 16; k++) if (k == i) v = m[k];
    return (v + 0.5) / 16.0;
  }

  vec3 windowColor(float mode, vec2 px, vec4 r, float heat) {
    vec3 ink = stop(0);
    vec3 paper = stop(4);
    if (mode < 0.5) {
      // DITHER: 2px cells, ordered 4x4 Bayer, ink on the accent.
      vec2 cell = floor(px / 2.0);
      float l = tone(sceneUv(cell * 2.0 + 1.0), 0.004, 1.5) + heat * 0.15;
      return l > bayer4(cell) ? stop(3) : ink;
    } else if (mode < 1.5) {
      // HALFTONE: a 45° dot screen, dot size from the tone at each cell's centre.
      const float S = 7.0;
      mat2 rot = mat2(0.7071, -0.7071, 0.7071, 0.7071);
      vec2 g = rot * px / S;
      vec2 c = floor(g) + 0.5;
      vec2 centre = transpose(rot) * (c * S);
      float l = tone(sceneUv(centre), 0.006, 2.0) + heat * 0.15;
      float radius = sqrt(clamp(1.0 - l, 0.0, 1.0)) * 0.62;
      float dotMask = 1.0 - smoothstep(radius - 0.06, radius + 0.06, length(g - c));
      return mix(paper, stop(1), dotMask);
    } else if (mode < 2.5) {
      // PIXEL: 12px mosaic aligned to the window, mapped in four flat steps.
      vec2 cell = floor((px - r.xy) / 12.0);
      vec2 centre = r.xy + cell * 12.0 + 6.0;
      float l = tone(sceneUv(centre), 0.008, 2.5) + heat * 0.15;
      vec3 col = gmap(floor(clamp(l, 0.0, 0.999) * 5.0) / 4.0);
      vec2 f = fract((px - r.xy) / 12.0);
      float seam = step(f.x, 1.0 / 12.0) + step(f.y, 1.0 / 12.0);
      return mix(col, ink, min(seam, 1.0) * 0.12);
    } else if (mode < 3.5) {
      // MONO: sharp, contrasty greyscale.
      float l = tone(sceneUv(px), 0.002, 0.5) + heat * 0.1;
      return vec3(smoothstep(0.08, 0.92, l)) * 0.92 + 0.04;
    }
    // X-RAY: inverted tones with bright edges, ink to blue to paper.
    vec2 uv = sceneUv(px);
    float l = tone(uv, 0.003, 1.0);
    float e = abs(l - tone(uv + vec2(0.004, 0.0), 0.003, 1.0)) + abs(l - tone(uv + vec2(0.0, 0.004), 0.003, 1.0));
    float inv = 1.0 - l;
    vec3 col = mix(ink, stop(1), smoothstep(0.0, 0.55, inv));
    col = mix(col, stop(2), smoothstep(0.75, 1.0, inv));
    return col + paper * smoothstep(0.02, 0.12, e) * 0.8;
  }

  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr; // CSS px, top-left
    float grain = hash(floor(px * uDpr) + floor(uTime * 24.0) * 1.7) - 0.5;

    float d = length((px - uMouse) / uSize.y);
    float heat = uHeat * exp(-d * d / 0.035);

    int hit = -1;
    vec4 rect = vec4(0.0);
    float mode = 0.0;
    for (int i = 0; i < COUNT; i++) {
      vec4 r = uRects[i];
      if (uMeta[i].y > 0.5 && px.x >= r.x && px.y >= r.y && px.x < r.x + r.z && px.y < r.y + r.w) {
        hit = i;
        rect = r;
        mode = uMeta[i].x;
      }
    }

    vec3 col;
    if (hit < 0) {
      vec2 n = px / uSize;
      float t = uTime * 0.06;
      vec2 q = n * vec2(uSize.x / uSize.y, 1.0) * 2.2;
      float band = fbm(q * 1.7 - t * 2.0) - 0.5;
      float raw = tone(sceneUv(px), 0.007, 2.0) + 0.05 + band * 0.07 + heat * 0.22 + (uMouseN.x - 0.5) * 0.06;
      col = gmap(poster(raw, 6.0, 0.2));
      // Iso-lines where the dark tones tip into the midtones: an inked contour with a paper halo.
      float w = 0.012 + 0.012 * fbm(q * 3.0 + t);
      float inkLine = 1.0 - smoothstep(0.0, w, abs(raw - 0.3));
      float rim = 1.0 - smoothstep(0.0, w * 2.6, abs(raw - 0.33));
      col = mix(col, stop(4), rim * 0.45);
      col = mix(col, stop(0), inkLine * 0.9);
      col += grain * 0.02;
    } else {
      col = windowColor(mode, px, rect, heat);
    }

    col = mix(stop(4), col, uIntro);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const snap = (v: number, g: number) => Math.round(v / g) * g;

export default function PixelLens({
  src = "/playground/pixel-lens/portrait.jpg",
  focus = [0.5, 0.4],
  palettes = DEFAULT_PALETTES,
  className = "",
}: {
  /** Image (or .mp4 / .webm video) to render. */
  src?: string;
  /** Point of the image kept in view when it is cover-cropped, as 0–1 fractions. */
  focus?: [number, number];
  /** Gradient maps to drift between, five colours each, darkest first. The first is the default. */
  palettes?: Palette[];
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lensLabelRef = useRef<HTMLSpanElement>(null);
  const [fx, fy] = focus;
  const paletteKey = JSON.stringify(palettes);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const maps = (JSON.parse(paletteKey) as Palette[]).map((p) => p.map((c) => new THREE.Color(c)));
    if (!maps.length) maps.push(DEFAULT_PALETTES[0].map((c) => new THREE.Color(c)));

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geometry = new THREE.PlaneGeometry(2, 2);

    const rects = Array.from({ length: COUNT }, () => new THREE.Vector4());
    const meta = Array.from({ length: COUNT }, (_, i) => new THREE.Vector2(i < PANELS.length ? PANELS[i].mode : 0, 0));
    const palA = Array.from({ length: 5 }, () => new THREE.Color());
    const palB = Array.from({ length: 5 }, () => new THREE.Color());

    const uniforms = {
      uTex: { value: null as THREE.Texture | null },
      uTexSize: { value: new THREE.Vector2(1, 1) },
      uSize: { value: new THREE.Vector2(1, 1) },
      uDpr: { value: 1 },
      uTime: { value: 0 },
      uFocus: { value: new THREE.Vector2(fx, fy) },
      uLevels: { value: new THREE.Vector2(0.06, 0.85) },
      uLod: { value: 0 },
      uMouse: { value: new THREE.Vector2(-9999, -9999) },
      uMouseN: { value: new THREE.Vector2(0.5, 0.5) },
      uHeat: { value: 0 },
      uIntro: { value: reduced ? 1 : 0 },
      uPalA: { value: palA },
      uPalB: { value: palB },
      uPalMix: { value: 0 },
      uRects: { value: rects },
      uMeta: { value: meta },
    };

    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms });
    scene.add(new THREE.Mesh(geometry, material));

    // ---- Source: image or video ----
    let texture: THREE.Texture | null = null;
    let video: HTMLVideoElement | null = null;
    let ready = false;
    let disposed = false;

    if (/\.(mp4|webm)(\?|$)/i.test(src)) {
      video = document.createElement("video");
      video.src = src;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.crossOrigin = "anonymous";
      video.addEventListener(
        "loadeddata",
        () => {
          if (disposed || !video) return;
          uniforms.uTexSize.value.set(video.videoWidth, video.videoHeight);
          ready = true;
          start();
        },
        { once: true },
      );
      texture = new THREE.VideoTexture(video);
      texture.minFilter = THREE.LinearFilter;
      uniforms.uTex.value = texture;
      video.play().catch(() => {});
    } else {
      new THREE.TextureLoader().load(src, (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
        const img = tex.image as HTMLImageElement;
        uniforms.uTexSize.value.set(img.width, img.height);
        uniforms.uTex.value = tex;
        texture = tex;
        ready = true;
        start();
      });
    }

    // ---- Frame state ----
    let width = 1;
    let height = 1;
    let layout = 0;
    let from = 0;
    let beatAt = 0;
    let clock = 0;
    let last = 0;
    let raf = 0;
    let running = false;
    let visible = true;
    let introStart = -1;

    const resize = () => {
      const r = root.getBoundingClientRect();
      width = Math.max(1, r.width);
      height = Math.max(1, r.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      uniforms.uSize.value.set(width, height);
      uniforms.uDpr.value = dpr;
      // Texels per screen pixel along the covered axis, as a mip level.
      const [tw, th] = [uniforms.uTexSize.value.x, uniforms.uTexSize.value.y];
      const cover = Math.min(tw / width, th / height);
      uniforms.uLod.value = Math.max(0, Math.log2(cover / dpr));
      if (!running) render(clock);
    };

    // ---- Pointer ----
    const pointer = { x: 0.5, y: 0.5, inside: false, px: -9999, py: -9999 };
    const smooth = { x: 0.5, y: 0.5, heat: 0, lx: 0, ly: 0, lens: 0 };
    let lensMode = 0;
    let lastMove = 0;
    let speed = 0;

    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      if (pointer.inside) speed += Math.hypot(px - pointer.px, py - pointer.py) / height;
      else {
        smooth.lx = px;
        smooth.ly = py;
      }
      pointer.px = px;
      pointer.py = py;
      pointer.x = px / width;
      pointer.y = py / height;
      pointer.inside = true;
      lastMove = performance.now();
      if (!running) render(clock);
    };
    const onLeave = () => {
      pointer.inside = false;
      if (!running) render(clock);
    };
    const onClick = () => {
      lensMode = (lensMode + 1) % FILTERS.length;
      meta[COUNT - 1].x = lensMode;
      if (lensLabelRef.current) lensLabelRef.current.textContent = FILTERS[lensMode];
      if (!running) render(clock);
    };

    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("click", onClick);

    const placePanel = (i: number, x: number, y: number, w: number, h: number, show: boolean) => {
      rects[i].set(x, y, w, h);
      meta[i].y = show && w > 1 && h > 1 ? 1 : 0;
      const el = panelRefs.current[i];
      if (el) {
        // left/top rather than transform: no stacking context, so the crop marks'
        // difference blend reaches the canvas underneath.
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.visibility = meta[i].y ? "visible" : "hidden";
      }
    };

    const setPalettes = (time: number) => {
      const n = maps.length;
      const cycle = HOLD + FADE;
      const phase = reduced || n < 2 ? 0 : time / cycle;
      const a = Math.floor(phase) % n;
      const local = (phase - Math.floor(phase)) * cycle;
      const k = local < HOLD ? 0 : (local - HOLD) / FADE;
      const m = k * k * (3 - 2 * k);
      for (let i = 0; i < 5; i++) {
        palA[i].copy(maps[a][i]);
        palB[i].copy(maps[(a + 1) % n][i]);
      }
      uniforms.uPalMix.value = m;
    };

    const render = (time: number) => {
      if (!ready) return;
      const k = reduced ? 1 : 0.08;

      smooth.x = lerp(smooth.x, pointer.inside ? pointer.x : 0.5, k * 0.6);
      smooth.y = lerp(smooth.y, pointer.inside ? pointer.y : 0.5, k * 0.6);
      speed *= 0.9;
      const idle = performance.now() - lastMove > 1200;
      smooth.heat = lerp(smooth.heat, pointer.inside ? (idle ? 0.45 : 0.6 + Math.min(speed * 6, 0.6)) : 0, 0.06);
      smooth.lx = lerp(smooth.lx, pointer.px, reduced ? 1 : 0.16);
      smooth.ly = lerp(smooth.ly, pointer.py, reduced ? 1 : 0.16);
      smooth.lens = lerp(smooth.lens, pointer.inside ? 1 : 0, reduced ? 1 : 0.14);
      uniforms.uMouseN.value.set(smooth.x, smooth.y);
      uniforms.uMouse.value.set(smooth.lx, smooth.ly);
      uniforms.uHeat.value = smooth.heat;

      if (introStart < 0) introStart = time;
      const intro = reduced ? 10 : time - introStart;
      uniforms.uIntro.value = easeOutExpo(Math.min(intro / 1.4, 1));

      setPalettes(time);

      if (!reduced && time - beatAt > BEAT + MOVE) {
        from = layout;
        layout = (layout + 1) % PANELS[0].layouts.length;
        beatAt = time;
      }

      // Windows: tween between layouts, then snap every edge to the pixel grid.
      const mx = smooth.x - 0.5;
      const my = smooth.y - 0.5;
      PANELS.forEach((panel, i) => {
        const a = panel.layouts[from];
        const b = panel.layouts[layout];
        const local = reduced ? 1 : easeOutExpo(Math.min(Math.max((time - beatAt - i * STAGGER) / MOVE, 0), 1));
        const open = reduced ? 1 : easeOutExpo(Math.min(Math.max((intro - 0.35 - i * 0.09) / 0.9, 0), 1));
        const x = snap(lerp(a[0], b[0], local) * width - mx * panel.depth * 22, GRID);
        const y = snap(lerp(a[1], b[1], local) * height - my * panel.depth * 14, GRID);
        const w = snap(lerp(a[2], b[2], local) * width, GRID);
        const h = snap(lerp(a[3], b[3], local) * height * open, GRID);
        placePanel(i, x, y, w, h, open > 0.001);
      });

      // Lens: follows the pointer on a finer grid.
      const lw = snap(LENS_W * width * (0.6 + 0.4 * smooth.lens), GRID / 2);
      const lh = snap(LENS_H * height * smooth.lens, GRID / 2);
      placePanel(
        COUNT - 1,
        snap(smooth.lx - lw / 2, GRID / 2),
        snap(smooth.ly - lh / 2, GRID / 2),
        lw,
        lh,
        smooth.lens > 0.02,
      );

      uniforms.uTime.value = reduced ? 8 : time;
      renderer.render(scene, camera);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      clock += dt;
      render(clock);
    };

    function start() {
      resize();
      if (reduced) {
        render(clock);
        return;
      }
      if (running || !visible) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(root);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        video?.play().catch(() => {});
        if (ready) start();
      } else {
        stop();
        video?.pause();
      }
    });
    io.observe(root);

    return () => {
      disposed = true;
      stop();
      ro.disconnect();
      io.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("click", onClick);
      texture?.dispose();
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, [src, fx, fy, paletteKey]);

  const label =
    "absolute -bottom-px bg-[#0b0d12] px-1.5 py-[3px] font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[9px] leading-none tracking-[0.08em] text-[#f3f0e8] uppercase whitespace-nowrap";

  return (
    <div
      ref={rootRef}
      className={`relative h-full w-full cursor-crosshair overflow-hidden bg-[#f3f0e8] select-none ${className}`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {[...PANELS, null].map((panel, i) => (
          <div
            key={i}
            ref={(el) => {
              panelRefs.current[i] = el;
            }}
            className="invisible absolute top-0 left-0"
          >
            <CropMarks />
            <span
              ref={panel ? undefined : lensLabelRef}
              className={`${label} ${panel?.labelSide === "right" ? "-right-px" : "-left-px"}`}
            >
              {panel ? `${String(i + 1).padStart(2, "0")} ${FILTERS[panel.mode]}` : FILTERS[0]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Print-style crop marks just outside each corner. `difference` keeps them visible on any
 * tone; positioned with offsets (no transforms) so nothing isolates the blend.
 */
function CropMarks() {
  const arm = "absolute bg-white mix-blend-difference";
  const h = `${arm} h-px w-[9px]`;
  const v = `${arm} h-[9px] w-px`;
  return (
    <>
      <span className="absolute -top-3 -left-3 size-3">
        <span className={`${h} right-[3px] bottom-0`} />
        <span className={`${v} right-0 bottom-[3px]`} />
      </span>
      <span className="absolute -top-3 -right-3 size-3">
        <span className={`${h} bottom-0 left-[3px]`} />
        <span className={`${v} bottom-[3px] left-0`} />
      </span>
      <span className="absolute -bottom-3 -left-3 size-3">
        <span className={`${h} top-0 right-[3px]`} />
        <span className={`${v} top-[3px] right-0`} />
      </span>
      <span className="absolute -right-3 -bottom-3 size-3">
        <span className={`${h} top-0 left-[3px]`} />
        <span className={`${v} top-[3px] left-0`} />
      </span>
    </>
  );
}
