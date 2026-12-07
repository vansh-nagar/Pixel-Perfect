"use client";

/**
 * The cursor drags a fluid ink trail across a giant wordmark, and where the ink crosses the letters they flip to a photo.
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";

/*
 * How it works
 * ------------
 * A small GPU fluid simulation (advect → divergence → pressure solve → gradient subtract)
 * runs every frame. Each frame the pointer moved, one Gaussian splat is added at the
 * pointer: its velocity is the pointer delta × SPLAT_FORCE, and it drops 1.0 of "dye".
 * The fluid carries the dye along and stretches it into a ribbon, and the dye fades a
 * little every frame. The final pass thresholds the dye with a hard smoothstep, which
 * gives the trail its crisp blobby edge, then mixes two layers:
 *   - outside the trail: ink letters on paper
 *   - inside the trail:  the photo inside the letters, ink everywhere else
 * so the trail reads as ink on paper and "inverts" the letters it crosses.
 */

// Simulation numbers, kept identical to the reference effect.
const SIM_RESOLUTION = 256; // reference grid (and our maximum)
const DYE_RESOLUTION_SCALE = 2; // dye grid = 2 × sim grid (512 in the reference)
const VELOCITY_DISSIPATION = 0.962; // per frame
const DYE_DISSIPATION = 0.988; // per frame
const PRESSURE_ITERATIONS = 20;
const SPLAT_FORCE = 5900;
const REVEAL_SIZE = 3.9; // dye gain before the threshold
const EDGE_SOFTNESS = 0.5; // threshold start
const EDGE_WIDTH = 0.01; // threshold width: a near-hard edge

// The reference splat (radius 6e-5 in height-UV², on a 2700px-tall canvas) is a Gaussian
// with σ² ≈ 437px², drawn next to 293px-tall letters. We keep that ratio to the letters,
// so the trail is the same thickness relative to the wordmark at any card size.
const REF_SPLAT_PX2 = 6e-5 * 2700 * 2700;
const REF_CAP_HEIGHT = 293;
// The reference grid is 256² stretched over 1440×2700px, so one sim cell is ≈7.7px
// (geometric mean of 5.6 × 10.5) and the letters are ≈38 cells tall. That coarse grid is
// what keeps the ribbon's edge smooth and blobby, so we size our grid to the same number
// of cells per letter height instead of a fixed 256.
const REF_CELLS_PER_CAP = REF_CAP_HEIGHT / Math.sqrt((1440 / 256) * (2700 / 256));

const IMAGE_HOLD = 4; // seconds each image shows before the next one fades in
const IMAGE_FADE = 1.2; // crossfade duration, seconds

const quadVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const advectionFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uVelocity;
  uniform sampler2D uSource;
  uniform vec2 uTexelSize;
  uniform float uDissipation;
  varying vec2 vUv;

  vec4 bilerp(sampler2D sam, vec2 uv, vec2 tsize) {
    vec2 st = uv / tsize - 0.5;
    vec2 iuv = floor(st);
    vec2 fuv = fract(st);
    vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
    vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
    vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
    vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);
    return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
  }

  void main() {
    vec2 coord = vUv - texture2D(uVelocity, vUv).xy * uTexelSize;
    gl_FragColor = uDissipation * bilerp(uSource, coord, uTexelSize);
  }
`;

const splatFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uTarget;
  uniform float uAspectRatio;
  uniform vec2 uPoint;
  uniform vec3 uColor;
  uniform float uRadius;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - uPoint;
    p.x *= uAspectRatio;
    vec3 splat = exp(-dot(p, p) / uRadius) * uColor;
    gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + splat, 1.0);
  }
`;

const divergenceFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uVelocity;
  uniform vec2 uTexelSize;
  varying vec2 vUv;
  void main() {
    float L = texture2D(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).x;
    float R = texture2D(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).x;
    float T = texture2D(uVelocity, vUv + vec2(0.0, uTexelSize.y)).y;
    float B = texture2D(uVelocity, vUv - vec2(0.0, uTexelSize.y)).y;
    gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
  }
`;

const pressureFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;
  uniform vec2 uTexelSize;
  varying vec2 vUv;
  void main() {
    float L = texture2D(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
    float R = texture2D(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
    float T = texture2D(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
    float B = texture2D(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
    float C = texture2D(uDivergence, vUv).x;
    gl_FragColor = vec4((L + R + B + T - C) * 0.25, 0.0, 0.0, 1.0);
  }
`;

const gradientFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uPressure;
  uniform sampler2D uVelocity;
  uniform vec2 uTexelSize;
  varying vec2 vUv;
  void main() {
    float L = texture2D(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
    float R = texture2D(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
    float T = texture2D(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
    float B = texture2D(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
    vec2 velocity = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B) * 0.5;
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

const compositeFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uDye;
  uniform sampler2D uLetters;
  uniform sampler2D uImageA;
  uniform sampler2D uImageB;
  uniform float uImageAAspect;
  uniform float uImageBAspect;
  uniform float uImageMix;
  uniform float uPlaneAspect;
  uniform vec3 uInk;
  uniform vec3 uPaper;
  uniform float uRevealSize;
  uniform float uEdgeSoftness;
  uniform float uEdgeWidth;
  varying vec2 vUv;

  // object-fit: cover
  vec2 coverUv(vec2 uv, float imageAspect, float planeAspect) {
    vec2 ratio = vec2(
      min(planeAspect / imageAspect, 1.0),
      min(imageAspect / planeAspect, 1.0)
    );
    return clamp(uv * ratio + (1.0 - ratio) * 0.5, 0.001, 0.999);
  }

  void main() {
    float letter = texture2D(uLetters, vUv).r;
    vec3 photo = mix(
      texture2D(uImageA, coverUv(vUv, uImageAAspect, uPlaneAspect)).rgb,
      texture2D(uImageB, coverUv(vUv, uImageBAspect, uPlaneAspect)).rgb,
      uImageMix
    );

    vec3 base = mix(uPaper, uInk, letter);
    vec3 reveal = mix(uInk, photo, letter);

    float raw = texture2D(uDye, vUv).r * uRevealSize;
    float mask = clamp(smoothstep(uEdgeSoftness, uEdgeSoftness + uEdgeWidth, raw), 0.0, 1.0);

    gl_FragColor = vec4(mix(base, reveal, mask), 1.0);
  }
`;

type DoubleFBO = {
  read: THREE.WebGLRenderTarget;
  write: THREE.WebGLRenderTarget;
  swap: () => void;
};

function createRT(size: number, filter: THREE.MagnificationTextureFilter) {
  return new THREE.WebGLRenderTarget(size, size, {
    minFilter: filter,
    magFilter: filter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

function createDoubleFBO(
  size: number,
  filter: THREE.MagnificationTextureFilter,
): DoubleFBO {
  const fbo: DoubleFBO = {
    read: createRT(size, filter),
    write: createRT(size, filter),
    swap() {
      const t = fbo.read;
      fbo.read = fbo.write;
      fbo.write = t;
    },
  };
  return fbo;
}

/** CSS colour → raw sRGB components (our shaders write straight to the screen, no colour management). */
function toShaderColor(css: string) {
  const c = new THREE.Color();
  try {
    c.setStyle(css);
  } catch {
    c.set(0x000000);
  }
  const rgb = { r: 0, g: 0, b: 0 };
  c.getRGB(rgb, THREE.SRGBColorSpace);
  return new THREE.Vector3(rgb.r, rgb.g, rgb.b);
}

/** Resolves a CSS font stack (which may contain var()) to something canvas `ctx.font` accepts. */
function resolveFontFamily(host: HTMLElement, fontFamily: string) {
  const probe = document.createElement("span");
  probe.style.fontFamily = fontFamily;
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  host.appendChild(probe);
  const resolved = getComputedStyle(probe).fontFamily || "sans-serif";
  probe.remove();
  return resolved;
}

export type InkTrailRevealProps = {
  /** The wordmark the trail reveals. Keep it short: it is fitted to the card width. */
  word?: string;
  /** Photos shown inside the letters where the ink crosses them. Several images crossfade. */
  images?: string[];
  /** Colour of the letters and the trail. */
  ink?: string;
  /** Background colour. */
  paper?: string;
  /** CSS font stack for the wordmark. Must already be loaded on the page. */
  fontFamily?: string;
  /** Font weight for the wordmark. */
  fontWeight?: number;
  className?: string;
};

const DEFAULT_IMAGES = [
  "/mouse-follower/ink-trail-reveal/chrome-ribbons.webp",
  "/mouse-follower/ink-trail-reveal/liquid-chrome.webp",
];

export default function InkTrailReveal({
  word = "PIXEL",
  images = DEFAULT_IMAGES,
  ink = "#000000",
  paper = "#ffffff",
  fontFamily = "var(--font-inter-tight), 'Inter Tight', Inter, system-ui, sans-serif",
  fontWeight = 700,
  className,
}: InkTrailRevealProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesKey = images.join("|");

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let running = false;
    let visible = true;
    let disposed = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return; // no WebGL: the paper-coloured root and the sr-only word remain
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.autoClear = false;

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const scene = new THREE.Scene();
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(quadGeo);
    quad.frustumCulled = false;
    scene.add(quad);

    // --- Fluid buffers -------------------------------------------------------
    let simRes = SIM_RESOLUTION;
    const velocity = createDoubleFBO(simRes, THREE.LinearFilter);
    const pressure = createDoubleFBO(simRes, THREE.NearestFilter);
    const dye = createDoubleFBO(simRes * DYE_RESOLUTION_SCALE, THREE.LinearFilter);
    const divergenceRT = createRT(simRes, THREE.NearestFilter);
    const simTexel = new THREE.Vector2(1 / simRes, 1 / simRes);
    const dyeTexel = new THREE.Vector2();
    const allTargets = () => [
      velocity.read, velocity.write, pressure.read, pressure.write,
      dye.read, dye.write, divergenceRT,
    ];
    const clearTargets = () => {
      for (const rt of allTargets()) {
        renderer.setRenderTarget(rt);
        renderer.clear();
      }
      renderer.setRenderTarget(null);
    };
    const setSimResolution = (res: number) => {
      simRes = res;
      const dyeRes = res * DYE_RESOLUTION_SCALE;
      for (const rt of [velocity.read, velocity.write, pressure.read, pressure.write, divergenceRT])
        rt.setSize(res, res);
      dye.read.setSize(dyeRes, dyeRes);
      dye.write.setSize(dyeRes, dyeRes);
      simTexel.set(1 / res, 1 / res);
      dyeTexel.set(1 / dyeRes, 1 / dyeRes);
      clearTargets();
    };

    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({
        vertexShader: quadVert,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
      });

    const advectionMat = pass(advectionFrag, {
      uVelocity: { value: null },
      uSource: { value: null },
      uTexelSize: { value: simTexel },
      uDissipation: { value: VELOCITY_DISSIPATION },
    });
    const splatMat = pass(splatFrag, {
      uTarget: { value: null },
      uAspectRatio: { value: 1 },
      uPoint: { value: new THREE.Vector2() },
      uColor: { value: new THREE.Vector3() },
      uRadius: { value: 6e-5 },
    });
    const divergenceMat = pass(divergenceFrag, {
      uVelocity: { value: null },
      uTexelSize: { value: simTexel },
    });
    const pressureMat = pass(pressureFrag, {
      uPressure: { value: null },
      uDivergence: { value: null },
      uTexelSize: { value: simTexel },
    });
    const gradientMat = pass(gradientFrag, {
      uPressure: { value: null },
      uVelocity: { value: null },
      uTexelSize: { value: simTexel },
    });

    // --- Letters + photos ----------------------------------------------------
    const lettersCanvas = document.createElement("canvas");
    const lettersTex = new THREE.CanvasTexture(lettersCanvas);
    lettersTex.minFilter = THREE.LinearFilter;
    lettersTex.magFilter = THREE.LinearFilter;
    lettersTex.generateMipmaps = false;

    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blank.needsUpdate = true;

    const sources = imagesKey ? imagesKey.split("|") : [];
    const loader = new THREE.TextureLoader();
    const photos = sources.map((src) => {
      const entry = { texture: blank as THREE.Texture, aspect: 1 };
      loader.load(src, (t) => {
        if (disposed) return t.dispose();
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        entry.texture = t;
        entry.aspect = t.image.width / t.image.height;
        if (!running) draw();
      });
      return entry;
    });

    const compositeMat = pass(compositeFrag, {
      uDye: { value: null },
      uLetters: { value: lettersTex },
      uImageA: { value: blank },
      uImageB: { value: blank },
      uImageAAspect: { value: 1 },
      uImageBAspect: { value: 1 },
      uImageMix: { value: 0 },
      uPlaneAspect: { value: 1 },
      uInk: { value: toShaderColor(ink) },
      uPaper: { value: toShaderColor(paper) },
      uRevealSize: { value: REVEAL_SIZE },
      uEdgeSoftness: { value: EDGE_SOFTNESS },
      uEdgeWidth: { value: EDGE_WIDTH },
    });

    const renderPass = (mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => {
      quad.material = mat;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    };

    // --- Layout --------------------------------------------------------------
    let width = 1;
    let height = 1;
    let splatRadius = 6e-5;
    const family = resolveFontFamily(root, fontFamily);

    const layout = () => {
      const r = root.getBoundingClientRect();
      width = Math.max(1, r.width);
      height = Math.max(1, r.height);
      renderer.setSize(width, height, false);
      compositeMat.uniforms.uPlaneAspect.value = width / height;

      // Draw the letter mask: white letters on black, fitted to the card.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      lettersCanvas.width = Math.round(width * dpr);
      lettersCanvas.height = Math.round(height * dpr);
      const ctx = lettersCanvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);
      const font = (px: number) => `${fontWeight} ${px}px ${family}`;
      ctx.font = font(100);
      if ("letterSpacing" in ctx) ctx.letterSpacing = "-2px"; // -0.02em at 100px
      const m = ctx.measureText(word);
      const capH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 72;
      const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width;
      const scale = Math.min((width * 0.9) / inkW, (height * 0.7) / capH);
      const size = 100 * scale;
      ctx.font = font(size);
      if ("letterSpacing" in ctx) ctx.letterSpacing = `${-0.02 * size}px`;
      const mm = ctx.measureText(word);
      const w = mm.actualBoundingBoxLeft + mm.actualBoundingBoxRight || mm.width;
      const asc = mm.actualBoundingBoxAscent;
      const desc = mm.actualBoundingBoxDescent;
      ctx.fillStyle = "#fff";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(
        word,
        (width - w) / 2 + mm.actualBoundingBoxLeft,
        (height - (asc + desc)) / 2 + asc,
      );
      lettersTex.needsUpdate = true;

      // Trail thickness relative to the letters, matching the reference.
      const capPx = asc + desc || capH * scale;
      const splatPx2 = REF_SPLAT_PX2 * (capPx / REF_CAP_HEIGHT) ** 2;
      splatRadius = splatPx2 / (height * height);

      const res = Math.round(
        Math.min(SIM_RESOLUTION, Math.max(48, (REF_CELLS_PER_CAP * Math.sqrt(width * height)) / capPx)),
      );
      if (res !== simRes || !dyeTexel.x) setSimResolution(res);
    };

    // --- Pointer -------------------------------------------------------------
    const mouse = { x: 0.5, y: 0.5 };
    const prev = { x: 0.5, y: 0.5 };
    let moved = false;
    let inside = false;

    const onMove = (e: PointerEvent) => {
      // Ghost cursors dispatch on their own card; ignore the ones meant for other cards.
      if (!e.isTrusted && e.target instanceof Node && !e.target.contains(root)) return;
      const r = root.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = 1 - (e.clientY - r.top) / r.height;
      const nowInside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (!nowInside) {
        inside = false;
        return;
      }
      mouse.x = x;
      mouse.y = y;
      if (!inside) {
        // Entering: start fresh so we don't splat a long jump from where we left.
        prev.x = x;
        prev.y = y;
        inside = true;
        return;
      }
      moved = true;
      if (!running && !reducedMotion) start();
    };

    // --- Frame ---------------------------------------------------------------
    let currentImage = 0;
    let imageClock = 0;
    let lastTime = performance.now();

    const updateImages = (dt: number) => {
      const u = compositeMat.uniforms;
      const a = photos[currentImage % Math.max(1, photos.length)];
      const b = photos[(currentImage + 1) % Math.max(1, photos.length)];
      if (photos.length > 1 && !reducedMotion) {
        imageClock += dt;
        if (imageClock > IMAGE_HOLD + IMAGE_FADE) {
          imageClock -= IMAGE_HOLD + IMAGE_FADE;
          currentImage = (currentImage + 1) % photos.length;
          return updateImages(0);
        }
      }
      const t = Math.max(0, imageClock - IMAGE_HOLD) / IMAGE_FADE;
      u.uImageA.value = a?.texture ?? blank;
      u.uImageAAspect.value = a?.aspect ?? 1;
      u.uImageB.value = b?.texture ?? blank;
      u.uImageBAspect.value = b?.aspect ?? 1;
      u.uImageMix.value = photos.length > 1 ? t * t * (3 - 2 * t) : 0;
    };

    const step = () => {
      if (moved) {
        const du = mouse.x - prev.x;
        const dv = mouse.y - prev.y;
        if (du !== 0 || dv !== 0) {
          const su = splatMat.uniforms;
          su.uAspectRatio.value = width / height;
          su.uPoint.value.set(mouse.x, mouse.y);
          su.uRadius.value = splatRadius;

          su.uTarget.value = velocity.read.texture;
          // Velocity is stored in grid cells, so scale the force with the grid to keep
          // the same push in card-relative terms as the reference.
          const force = SPLAT_FORCE * (simRes / SIM_RESOLUTION);
          su.uColor.value.set(du * force, dv * force, 0);
          renderPass(splatMat, velocity.write);
          velocity.swap();

          su.uTarget.value = dye.read.texture;
          su.uColor.value.set(1, 1, 1);
          renderPass(splatMat, dye.write);
          dye.swap();
        }
        prev.x = mouse.x;
        prev.y = mouse.y;
        moved = false;
      }

      // Advect velocity by itself, then the dye by the velocity.
      const au = advectionMat.uniforms;
      au.uVelocity.value = velocity.read.texture;
      au.uSource.value = velocity.read.texture;
      au.uTexelSize.value = simTexel;
      au.uDissipation.value = VELOCITY_DISSIPATION;
      renderPass(advectionMat, velocity.write);
      velocity.swap();

      au.uVelocity.value = velocity.read.texture;
      au.uSource.value = dye.read.texture;
      au.uTexelSize.value = dyeTexel;
      au.uDissipation.value = DYE_DISSIPATION;
      renderPass(advectionMat, dye.write);
      dye.swap();

      // Make the velocity field divergence-free.
      divergenceMat.uniforms.uVelocity.value = velocity.read.texture;
      renderPass(divergenceMat, divergenceRT);
      renderer.setRenderTarget(pressure.read);
      renderer.clear();
      pressureMat.uniforms.uDivergence.value = divergenceRT.texture;
      for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
        pressureMat.uniforms.uPressure.value = pressure.read.texture;
        renderPass(pressureMat, pressure.write);
        pressure.swap();
      }
      gradientMat.uniforms.uPressure.value = pressure.read.texture;
      gradientMat.uniforms.uVelocity.value = velocity.read.texture;
      renderPass(gradientMat, velocity.write);
      velocity.swap();
    };

    const draw = () => {
      compositeMat.uniforms.uDye.value = dye.read.texture;
      renderPass(compositeMat, null);
    };


    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      updateImages(dt);
      step();
      draw();
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (running || !visible || reducedMotion || disposed) return;
      running = true;
      lastTime = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    // Pause the simulation while the card is offscreen.
    const io = new IntersectionObserver((entries) => {
      // Entries can batch several changes; the last one is the current state.
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(root);

    const relayout = () => {
      layout();
      updateImages(0);
      draw();
    };
    const ro = new ResizeObserver(relayout);
    ro.observe(root);
    document.fonts
      ?.load(`${fontWeight} 100px ${family}`, word)
      .then(() => !disposed && relayout())
      .catch(() => {});
    relayout();

    window.addEventListener("pointermove", onMove, { passive: true });
    if (!reducedMotion) start();

    return () => {
      disposed = true;
      stop();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      for (const rt of allTargets()) rt.dispose();
      for (const m of [advectionMat, splatMat, divergenceMat, pressureMat, gradientMat, compositeMat])
        m.dispose();
      for (const p of photos) if (p.texture !== blank) p.texture.dispose();
      lettersTex.dispose();
      blank.dispose();
      quadGeo.dispose();
      renderer.dispose();
    };
  }, [word, imagesKey, ink, paper, fontFamily, fontWeight]);

  return (
    <div
      ref={rootRef}
      className={["relative h-full w-full overflow-hidden", className]
        .filter(Boolean)
        .join(" ")}
      style={{ background: paper, touchAction: "pan-y" }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />
      <span className="sr-only">{word}</span>
    </div>
  );
}
