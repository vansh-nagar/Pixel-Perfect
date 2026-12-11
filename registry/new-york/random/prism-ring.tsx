/**
 * A slowly turning ring of image and video cards, rendered in WebGL with a prism pass that splits moving edges into spectral streaks. Drag to spin it.
 */
"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

import { cn } from "@/lib/utils";

const MEDIA = "/playground/shelf-gallery";

export const PRISM_RING_DEFAULT_MEDIA = [
  `${MEDIA}/artifact-6.mp4`,
  `${MEDIA}/ascii-hand.jpg`,
  `${MEDIA}/artifact-1.mp4`,
  `${MEDIA}/dragons.jpg`,
  `${MEDIA}/dot-horse.mp4`,
  `${MEDIA}/pixel-letter.jpg`,
  `${MEDIA}/artifact-4.mp4`,
  `${MEDIA}/foma.jpg`,
  `${MEDIA}/artifact-2.mp4`,
  `${MEDIA}/pixel-brush.jpg`,
  `${MEDIA}/horse-run.mp4`,
  `${MEDIA}/artifact-5.mp4`,
  `${MEDIA}/artifact-3.mp4`,
];

const N = 32;
const BG = "#0c0c0b";
const isVideo = (src: string) => /\.(mp4|webm)$/i.test(src);

// ─── shaders ─────────────────────────────────────────────────────────────

const CARD_VERT = /* glsl */ `
uniform float uBend;
varying vec2 vUv;
varying float vShade;
void main() {
  vUv = uv;
  vec3 p = position;
  float a = p.x * uBend;
  if (abs(uBend) > 1e-3) {
    float r = 1.0 / uBend;
    p.x = sin(a) * r;
    p.z = (1.0 - cos(a)) * r;
  }
  vShade = 0.86 + 0.14 * cos(a * 1.6);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const CARD_FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uReady;
uniform float uTexAspect;
uniform vec2 uSize;
uniform float uRadius;
uniform vec3 uSurface;
varying vec2 vUv;
varying float vShade;

float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = (vUv - 0.5) * uSize;
  float d = sdBox(p, uSize * 0.5, uRadius);
  float aa = max(fwidth(d), 1e-3);
  float alpha = 1.0 - smoothstep(-aa, aa, d);
  if (alpha <= 0.001) discard;

  // cover-fit the media into the card
  vec2 uv = vUv;
  float ca = uSize.x / uSize.y;
  if (ca > uTexAspect) uv.y = 0.5 + (uv.y - 0.5) * (uTexAspect / ca);
  else uv.x = 0.5 + (uv.x - 0.5) * (ca / uTexAspect);
  if (!gl_FrontFacing) uv.x = 1.0 - uv.x;
  vec3 img = mix(uSurface, texture2D(map, uv).rgb, uReady);
  if (!gl_FrontFacing) img *= 0.5;

  vec3 c = img * vShade;
  gl_FragColor = vec4(c * alpha, alpha);
}
`;

const POST_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Every pixel is drawn out into a short ray, each tap along it tinted by its
// own place in the spectrum, so a sharp edge separates into red, green and
// blue. The rays point away from the middle and grow toward the rim and with
// how fast the ring is moving; around the cursor they follow its motion.
const POST_FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform vec2 uSize;
uniform float uPixel;
uniform float uPrism;
uniform float uMotion;
uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform vec3 uBg;
varying vec2 vUv;

vec3 spectrum(float t) {
  vec3 c = clamp(abs(mod(t * 4.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return mix(vec3(1.0), c, 0.85);
}

float ease(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}

vec4 tap(vec2 p) {
  vec2 uv = p / uSize;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  return texture2D(tScene, uv);
}

void main() {
  vec2 px = vUv * uSize;
  vec2 m = vUv - 0.5;
  float aspect = uSize.x / uSize.y;
  float rim = max(abs(2.0 * m.x), abs(2.0 * m.y));
  vec2 radial = normalize(m * vec2(aspect, 1.0) + 1e-5);
  vec2 v = radial * uSize.x * uPrism * ease((rim - 0.25) / 0.75) * (0.25 + 1.6 * uMotion);

  vec2 dp = px - uPointer;
  float r = 0.16 * uSize.y;
  v += uPointerVel * 0.05 * exp(-dot(dp, dp) / (2.0 * r * r));

  float reach = min(length(v), 0.1 * uSize.x);
  vec2 dir = reach > 0.0 ? normalize(v) : vec2(1.0, 0.0);

  vec3 colour;
  vec3 cover;
  if (reach < 0.75 * uPixel) {
    vec4 c = tap(px);
    colour = c.rgb;
    cover = vec3(c.a);
  } else {
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float taps = clamp(ceil(reach / (3.0 * uPixel)), 4.0, 16.0);
    vec3 weights = vec3(0.0);
    colour = vec3(0.0);
    cover = vec3(0.0);
    for (int i = 0; i < 16; i++) {
      if (float(i) >= taps) break;
      float t = (float(i) + grain) / taps;
      vec4 c = tap(px + dir * reach * (t - 0.5));
      vec3 k = spectrum(t);
      colour += c.rgb * k;
      cover += c.a * k;
      weights += k;
    }
    colour /= weights;
    cover /= weights;
  }
  gl_FragColor = vec4(uBg * (1.0 - cover) + colour, 1.0);
}
`;

// ─── motion ──────────────────────────────────────────────────────────────

type Card = {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  w: number;
  h: number;
  bend: number;
  omega: number;
};

type Media = { texture: THREE.Texture; aspect: number; ready: boolean; video?: HTMLVideoElement };

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpV = new THREE.Vector3();

export default function PrismRing({
  media = PRISM_RING_DEFAULT_MEDIA,
  className,
}: {
  /** Image or video URLs; they repeat around the ring. */
  media?: string[];
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas || !media.length) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 1, 20000);
    let target = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });

    const bg = new THREE.Color(BG);
    const post = new THREE.ShaderMaterial({
      vertexShader: POST_VERT,
      fragmentShader: POST_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tScene: { value: target.texture },
        uSize: { value: new THREE.Vector2(1, 1) },
        uPixel: { value: 1 },
        uPrism: { value: 0.06 },
        uMotion: { value: 0 },
        uPointer: { value: new THREE.Vector2(-9999, -9999) },
        uPointerVel: { value: new THREE.Vector2() },
        uBg: { value: new THREE.Vector3(bg.r, bg.g, bg.b) },
      },
    });
    const postScene = new THREE.Scene();
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post);
    postScene.add(quad);

    // one texture per source, shared by every card that shows it
    const loader = new THREE.TextureLoader();
    const sources: Media[] = media.map((src) => {
      if (isVideo(src)) {
        const video = document.createElement("video");
        video.src = src;
        video.crossOrigin = "anonymous";
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = "auto";
        const texture = new THREE.VideoTexture(video);
        texture.colorSpace = THREE.NoColorSpace;
        const m: Media = { texture, aspect: 0.75, ready: false, video };
        video.addEventListener("loadeddata", () => {
          m.aspect = video.videoWidth / video.videoHeight || 0.75;
          m.ready = true;
        });
        return m;
      }
      const m: Media = { texture: new THREE.Texture(), aspect: 0.75, ready: false };
      m.texture = loader.load(src, (t) => {
        const img = t.image as HTMLImageElement;
        m.aspect = img.width / img.height || 0.75;
        m.ready = true;
      });
      m.texture.colorSpace = THREE.NoColorSpace;
      m.texture.anisotropy = 4;
      return m;
    });

    const geo = new THREE.PlaneGeometry(1, 1, 24, 1);
    const surface = new THREE.Color("#1a1a18");
    const cards: Card[] = [];
    for (let i = 0; i < N; i++) {
      const src = sources[i % sources.length];
      const mat = new THREE.ShaderMaterial({
        vertexShader: CARD_VERT,
        fragmentShader: CARD_FRAG,
        transparent: true,
        premultipliedAlpha: true,
        side: THREE.DoubleSide,
        uniforms: {
          map: { value: src.texture },
          uReady: { value: 0 },
          uTexAspect: { value: 0.75 },
          uSize: { value: new THREE.Vector2(1, 1) },
          uRadius: { value: 10 },
          uBend: { value: 0 },
          uSurface: { value: new THREE.Vector3(surface.r, surface.g, surface.b) },
        },
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.index = i;
      scene.add(mesh);
      cards.push({
        mesh,
        pos: new THREE.Vector3(0, 0, -4000),
        vel: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        w: 10,
        h: 13,
        bend: 0,
        omega: 6.5 + ((i * 7) % 5) * 0.45,
      });
    }

    let W = 1;
    let H = 1;
    const resize = () => {
      const box = host.getBoundingClientRect();
      W = Math.max(1, box.width);
      H = Math.max(1, box.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      const dist = H;
      camera.fov = (2 * Math.atan(H / 2 / dist) * 180) / Math.PI;
      camera.aspect = W / H;
      camera.position.set(0, 0, dist);
      camera.updateProjectionMatrix();
      const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
      target.dispose();
      target = new THREE.WebGLRenderTarget(buf.x, buf.y, { samples: 4 });
      post.uniforms.tScene.value = target.texture;
      post.uniforms.uSize.value.copy(buf);
      post.uniforms.uPixel.value = dpr;
    };

    let spin = 0;
    let spinVel = 0;
    let hovered = -1;
    // a rolodex: every card stands on a radius like a page in a fanned book,
    // so the sides show faces and the front shows edges, never a pile-up.
    const ringTarget = (i: number, t: number, out: { p: THREE.Vector3; q: THREE.Quaternion; w: number; h: number }) => {
      const ch = Math.min(H * 0.34, W * 0.22);
      const cw = ch * 0.75;
      const R = Math.min(W * 0.3, H * 0.62);
      const a = spin + (i / N) * Math.PI * 2;
      const lift = i === hovered ? 1 : 0;
      const r = R + lift * cw * 0.35;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r - R * 0.9;
      const y = Math.sin(a + t * 0.35) * H * 0.07 + lift * 8;
      const tilt = 0.4;
      const cz = -R * 0.9;
      out.p.set(x, y * Math.cos(tilt) - (z - cz) * Math.sin(tilt), y * Math.sin(tilt) + (z - cz) * Math.cos(tilt) + cz);
      out.q
        .setFromEuler(tmpE.set(tilt, 0, 0))
        .multiply(tmpQ.setFromEuler(tmpE.set(0, a + Math.PI / 2, Math.cos(a + t * 0.35) * 0.08)));
      out.w = cw * (1 + lift * 0.06);
      out.h = ch * (1 + lift * 0.06);
    };
    const goal = { p: new THREE.Vector3(), q: new THREE.Quaternion(), w: 1, h: 1 };

    // pointer: drag to spin, hover lifts a card
    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, t: 0, down: false, lx: 0, inside: false };
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pick = () => {
      if (!pointer.inside) return -1;
      ndc.set((pointer.x / W) * 2 - 1, -(pointer.y / H) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(cards.map((c) => c.mesh), false)[0];
      return hit ? (hit.object.userData.index as number) : -1;
    };
    const onMove = (e: PointerEvent) => {
      const box = host.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      const now = performance.now();
      const dt = Math.max(8, now - pointer.t) / 1000;
      if (pointer.t) {
        pointer.vx += ((x - pointer.x) / dt - pointer.vx) * 0.5;
        pointer.vy += ((y - pointer.y) / dt - pointer.vy) * 0.5;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.t = now;
      pointer.inside = true;
      if (pointer.down) {
        spinVel += ((x - pointer.lx) / W) * 6;
        pointer.lx = x;
      }
    };
    const onDown = (e: PointerEvent) => {
      pointer.down = true;
      pointer.lx = e.clientX - host.getBoundingClientRect().left;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    };
    const onUp = (e: PointerEvent) => {
      pointer.down = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      canvas.style.cursor = "grab";
    };
    const onLeave = () => {
      pointer.inside = false;
      hovered = -1;
    };
    canvas.style.cursor = "grab";
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);

    // first frame: deal the ring in from deep behind
    cards.forEach((c, i) => {
      ringTarget(i, 0, goal);
      c.pos.copy(goal.p).add(tmpV.set(0, -H * 0.4, -H * 3));
      c.quat.copy(goal.q);
      c.w = goal.w;
      c.h = goal.h;
    });

    const playVideos = (on: boolean) =>
      sources.forEach((s) => {
        if (!s.video) return;
        if (on) s.video.play().catch(() => {});
        else s.video.pause();
      });

    let raf = 0;
    let visible = true;
    let last = performance.now();
    let time = 0;
    let motion = 0;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!visible) {
        last = performance.now();
        return;
      }
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      time += dt;

      if (!pointer.down) spinVel *= Math.pow(0.04, dt);
      spin += ((reduced ? 0 : 0.12) + spinVel) * dt;
      if (!pointer.down) hovered = pick();

      let speedSum = 0;
      cards.forEach((c, i) => {
        ringTarget(i, time, goal);

        const om = reduced ? 30 : c.omega;
        const zeta = 0.78;
        tmpV.copy(goal.p).sub(c.pos).multiplyScalar(om * om);
        tmpV.addScaledVector(c.vel, -2 * zeta * om);
        c.vel.addScaledVector(tmpV, dt);
        c.pos.addScaledVector(c.vel, dt);
        const k = 1 - Math.exp(-dt * om * 0.95);
        c.quat.slerp(goal.q, k);
        c.w += (goal.w - c.w) * k;
        c.h += (goal.h - c.h) * k;

        // bend: the card curls against its own motion
        tmpV.set(1, 0, 0).applyQuaternion(c.quat);
        const along = c.vel.dot(tmpV);
        tmpV.set(0, 0, 1).applyQuaternion(c.quat);
        const into = c.vel.dot(tmpV);
        const bendTo = THREE.MathUtils.clamp(-into / 1300 + along / 2400, -1.5, 1.5) * (reduced ? 0 : 1);
        c.bend += (bendTo - c.bend) * (1 - Math.exp(-dt * 10));
        speedSum += c.vel.length();

        const src = sources[i % sources.length];
        const mesh = c.mesh;
        mesh.position.copy(c.pos);
        mesh.quaternion.copy(c.quat);
        mesh.scale.set(c.w, c.h, c.w);
        const u = mesh.material.uniforms;
        u.uSize.value.set(c.w, c.h);
        u.uRadius.value = Math.min(c.w, c.h) * 0.06;
        u.uBend.value = c.bend;
        u.uTexAspect.value = src.aspect;
        u.uReady.value += ((src.ready ? 1 : 0) - u.uReady.value) * (1 - Math.exp(-dt * 6));
      });

      motion += (Math.min(1, speedSum / N / (H * 1.2)) - motion) * (1 - Math.exp(-dt * 6));
      pointer.vx *= Math.pow(0.02, dt);
      pointer.vy *= Math.pow(0.02, dt);
      const dpr = renderer.getPixelRatio();
      const u = post.uniforms;
      u.uMotion.value = reduced ? 0 : motion;
      u.uPointer.value.set(pointer.inside ? pointer.x * dpr : -9999, (H - pointer.y) * dpr);
      u.uPointerVel.value.set(reduced ? 0 : pointer.vx * dpr, reduced ? 0 : -pointer.vy * dpr);

      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      playVideos(visible);
    });
    io.observe(host);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      sources.forEach((s) => {
        s.texture.dispose();
        if (s.video) {
          s.video.pause();
          s.video.removeAttribute("src");
          s.video.load();
        }
      });
      cards.forEach((c) => c.mesh.material.dispose());
      geo.dispose();
      quad.geometry.dispose();
      post.dispose();
      target.dispose();
      renderer.dispose();
    };
  }, [media]);

  return (
    <div ref={hostRef} className={cn("relative h-full w-full overflow-hidden select-none", className)} style={{ background: BG }}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-pan-y" />
    </div>
  );
}
