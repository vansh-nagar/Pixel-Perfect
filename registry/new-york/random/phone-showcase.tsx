"use client";

/**
 * A 3D phone inside a ring of ticks; each scroll step spins it a full 360° while its finish changes colour and the ring fills.
 */

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

// --- Phone model -------------------------------------------------------------
// Pro-style proportions: flat aluminium sides, an all-black front with an island
// cut-out, and a square three-lens camera plateau on the back.

const PHONE = { w: 0.715, h: 1.496, d: 0.0825, r: 0.118 };

function roundedRect(w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Flat rounded panel with 0–1 UVs across it, so a texture fills it exactly once. */
function panel(w: number, h: number, r: number) {
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 32);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Extruded rounded block with a small bevel, centred on the origin. */
function block(w: number, h: number, r: number, depth: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(
    roundedRect(w - bevel * 2, h - bevel * 2, r),
    {
      depth: Math.max(0.001, depth - bevel * 2),
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 6,
      curveSegments: 40,
    },
  );
  g.center();
  return g;
}

const ICON_COLORS = [
  ["#5fd3ff", "#1a7bff"],
  ["#ffd36b", "#ff8a1f"],
  ["#7cf29a", "#1fb455"],
  ["#ff8ab0", "#ff2d6f"],
  ["#c3a6ff", "#7b4dff"],
  ["#f5f5f7", "#c9c9ce"],
  ["#6ee7d8", "#0fa5a0"],
  ["#ffb38a", "#ff5f3a"],
  ["#9fb4ff", "#3d5afe"],
  ["#2b2b2e", "#111113"],
  ["#ffe66b", "#f7b500"],
  ["#a6f0ff", "#36b4ff"],
  ["#ff9f9f", "#e53935"],
  ["#d6f56b", "#7cc11f"],
  ["#ffc6f0", "#d65cff"],
  ["#b4c0cc", "#5c6b7a"],
];

/** Home screen: tinted wallpaper, status bar, a 4×4 icon grid with simple glyphs, page dots and a dock. */
function homeScreen(finish: string) {
  const W = 600;
  const H = 1300;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const tint = new THREE.Color(finish);

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(
    0,
    tint.clone().lerp(new THREE.Color("#ffffff"), 0.25).getStyle(),
  );
  bg.addColorStop(0.55, tint.clone().multiplyScalar(0.55).getStyle());
  bg.addColorStop(1, tint.clone().multiplyScalar(0.18).getStyle());
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const blob = ctx.createRadialGradient(420, 420, 0, 420, 420, 420);
  blob.addColorStop(0, "rgba(255,255,255,0.35)");
  blob.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = blob;
  ctx.fillRect(0, 0, W, H);

  // Status bar.
  ctx.fillStyle = "#fff";
  ctx.font =
    "600 34px -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif";
  ctx.fillText("10:24", 72, 82);
  [0, 1, 2, 3].forEach((i) =>
    ctx.fillRect(418 + i * 11, 74 - i * 6, 7, 8 + i * 6),
  );
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(475, 56, 50, 26, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(479, 60, 36, 18, 5);
  ctx.fill();

  const icon = (x: number, y: number, s: number, i: number) => {
    const [a, b] = ICON_COLORS[i % ICON_COLORS.length];
    const g = ctx.createLinearGradient(x, y, x, y + s);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, s, s, s * 0.24);
    ctx.fill();
    // A simple white glyph per icon, so the grid reads as apps without copying any.
    ctx.fillStyle = i % ICON_COLORS.length === 5 ? "#1d1d1f" : "#fff";
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = s * 0.07;
    const cx = x + s / 2;
    const cy = y + s / 2;
    switch (i % 6) {
      case 0:
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.24, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 1:
        ctx.beginPath();
        ctx.roundRect(
          cx - s * 0.22,
          cy - s * 0.17,
          s * 0.44,
          s * 0.34,
          s * 0.06,
        );
        ctx.fill();
        break;
      case 2:
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.24);
        ctx.lineTo(cx + s * 0.24, cy + s * 0.2);
        ctx.lineTo(cx - s * 0.24, cy + s * 0.2);
        ctx.closePath();
        ctx.fill();
        break;
      case 3:
        [-1, 0, 1].forEach((k) =>
          ctx.fillRect(
            cx - s * 0.2,
            cy + k * s * 0.13 - s * 0.03,
            s * 0.4,
            s * 0.06,
          ),
        );
        break;
      case 4:
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.26, -0.6, 3.8);
        ctx.stroke();
        break;
      default:
        [-1, 1].forEach((kx) =>
          [-1, 1].forEach((ky) => {
            ctx.beginPath();
            ctx.arc(
              cx + kx * s * 0.12,
              cy + ky * s * 0.12,
              s * 0.075,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }),
        );
    }
  };

  const s = 112;
  const gap = (W - 96 - s * 4) / 3;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      icon(48 + col * (s + gap), 168 + row * 160, s, row * 4 + col);
    }
  }

  // Page dots and dock.
  [-1, 0, 1].forEach((k) => {
    ctx.fillStyle = k === -1 ? "#fff" : "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(W / 2 + k * 22, 1080, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.roundRect(26, 1112, W - 52, 150, 54);
  ctx.fill();
  [0, 1, 2, 3].forEach((i) =>
    icon(48 + i * (s + gap), 1131, s, [6, 3, 0, 12][i]),
  );

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function PhoneModel({ finish }: { finish: string }) {
  const { w, h, d, r } = PHONE;

  const geo = useMemo(
    () => ({
      body: block(w, h, r, d, 0.011),
      glass: panel(w - 0.012, h - 0.012, r - 0.006),
      screen: panel(w - 0.042, h - 0.042, r - 0.022),
      island: panel(0.2, 0.058, 0.029),
      back: panel(w - 0.012, h - 0.012, r - 0.006),
      plateau: block(0.385, 0.405, 0.092, 0.014, 0.006),
    }),
    [w, h, d, r],
  );
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  const screenTex = useMemo(() => homeScreen(finish), [finish]);
  useEffect(() => () => screenTex.dispose(), [screenTex]);

  const front = d / 2;
  const back = -d / 2;
  // Plateau is top-left seen from behind, which is +x in model space.
  const px = w / 2 - 0.03 - 0.1925;
  const py = h / 2 - 0.03 - 0.2025;

  const metal = (
    <meshPhysicalMaterial
      color={finish}
      metalness={0.85}
      roughness={0.32}
      clearcoat={0.25}
      userData={{ finish: true }}
    />
  );

  // Lenses: two stacked on the outer side, one centred on the inner side.
  const lenses: [number, number][] = [
    [0.088, 0.093],
    [0.088, -0.093],
    [-0.088, 0],
  ];

  return (
    <group>
      <mesh geometry={geo.body}>{metal}</mesh>

      {/* Front: black glass to the edge, display, island. */}
      <mesh geometry={geo.glass} position={[0, 0, front + 0.0005]}>
        <meshPhysicalMaterial color="#020202" roughness={0.05} clearcoat={1} />
      </mesh>
      <mesh geometry={geo.screen} position={[0, 0, front + 0.001]}>
        <meshBasicMaterial
          map={screenTex}
          toneMapped={false}
          userData={{ wallpaper: true }}
        />
      </mesh>
      <mesh geometry={geo.island} position={[0, h / 2 - 0.075, front + 0.0016]}>
        <meshBasicMaterial color="#000" />
      </mesh>

      {/* Back: matte glass in the finish, glossy camera plateau. */}
      <mesh
        geometry={geo.back}
        position={[0, 0, back - 0.0005]}
        rotation={[0, Math.PI, 0]}
      >
        <meshPhysicalMaterial
          color={finish}
          metalness={0.15}
          roughness={0.62}
          userData={{ finish: true }}
        />
      </mesh>
      <group position={[px, py, back - 0.007]}>
        <mesh geometry={geo.plateau}>
          <meshPhysicalMaterial
            color={finish}
            metalness={0.3}
            roughness={0.12}
            clearcoat={1}
            userData={{ finish: true }}
          />
        </mesh>
        {lenses.map(([lx, ly]) => (
          <group
            key={`${lx}-${ly}`}
            position={[lx, ly, -0.016]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <mesh>
              <cylinderGeometry args={[0.074, 0.074, 0.02, 48]} />
              {metal}
            </mesh>
            <mesh position={[0, -0.0105, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 0.002, 48]} />
              <meshPhysicalMaterial
                color="#05070b"
                roughness={0.03}
                clearcoat={1}
              />
            </mesh>
            <mesh position={[0, -0.0118, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.001, 32]} />
              <meshPhysicalMaterial
                color="#1c2c4a"
                metalness={0.5}
                roughness={0.08}
              />
            </mesh>
          </group>
        ))}
        {/* Flash and depth sensor on the inner side. */}
        <mesh position={[-0.092, 0.122, -0.0075]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.022, 32]} />
          <meshBasicMaterial color="#f3ead2" />
        </mesh>
        <mesh position={[-0.092, -0.122, -0.0075]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.018, 32]} />
          <meshBasicMaterial color="#0b0b0d" />
        </mesh>
      </group>

      {/* Left: action, volume up, volume down. Right: power and the camera button. */}
      {[
        { x: -w / 2 - 0.0025, y: 0.47, len: 0.055, c: finish },
        { x: -w / 2 - 0.0025, y: 0.34, len: 0.1, c: finish },
        { x: -w / 2 - 0.0025, y: 0.21, len: 0.1, c: finish },
        { x: w / 2 + 0.0025, y: 0.3, len: 0.16, c: finish },
        { x: w / 2 + 0.0015, y: -0.16, len: 0.085, c: "#2a2a2c" },
      ].map((b) => (
        <mesh key={`${b.x}-${b.y}`} position={[b.x, b.y, 0]}>
          <boxGeometry args={[0.01, b.len, 0.028]} />
          <meshPhysicalMaterial
            color={b.c}
            metalness={0.85}
            roughness={0.3}
            userData={{ finish: b.c === finish }}
          />
        </mesh>
      ))}
    </group>
  );
}

// --- Showcase ----------------------------------------------------------------
// Each colour change is one full revolution about the vertical axis. Each turn starts slow, whips through the middle and settles
// (expo in-out), with a short hold between turns, and the finish blends to the
// next colour during the turn.

const FINISHES = ["#5d2434", "#c9c8c4", "#2c3e57", "#e8692c", "#2b2b2d"];
const FINISH_COLORS = FINISHES.map((hex) => new THREE.Color(hex));
const TURNS = FINISHES.length - 1;
/** Share of each step held still at either end, so every colour gets a moment. */
const HOLD = 0.16;

const expoInOut = (t: number) =>
  t <= 0
    ? 0
    : t >= 1
      ? 1
      : t < 0.5
        ? 2 ** (20 * t - 10) / 2
        : (2 - 2 ** (-20 * t + 10)) / 2;

type Drag = { active: boolean; x: number; y: number };

const luminance = (c: THREE.Color) =>
  0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/**
 * Marks an external model's finish materials so they can be recoloured: untextured
 * materials with a clearly tinted base colour (the anodised frame, back, plateau).
 * Each keeps its brightness relative to the others, so the shading survives a hue change.
 */
function tagFinishMaterials(root: THREE.Object3D) {
  const found = new Set<THREE.MeshStandardMaterial>();
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      if (!(m instanceof THREE.MeshStandardMaterial) || m.map) continue;
      const { r, g, b } = m.color;
      if (r > 0.03 && r > g * 1.4 && r > b * 1.2) found.add(m);
    }
  });
  const shades = [...found]
    .map((m) => luminance(m.color))
    .sort((a, b) => a - b);
  const ref = shades[Math.floor(shades.length / 2)] || 1;
  // The display carries its wallpaper as an emissive texture.
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      if (m instanceof THREE.MeshStandardMaterial && m.emissiveMap)
        m.userData.wallpaper = true;
    }
  });
  found.forEach((m) => {
    m.userData.finish = true;
    m.userData.shade = Math.min(2.5, luminance(m.color) / ref);
  });

  // The back glass usually carries its colour in a texture. Find the full-size,
  // textured panel behind the centre, drop its texture, and tint it with the rest.
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const centre = new THREE.Vector3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material;
    if (!(m instanceof THREE.MeshStandardMaterial) || !m.map) return;
    box.setFromObject(mesh).getSize(size);
    box.getCenter(centre);
    if (size.x > PHONE.w * 0.75 && size.y > PHONE.h * 0.75 && centre.z < 0) {
      m.map = null;
      m.needsUpdate = true;
      m.userData.finish = true;
      m.userData.shade = 0.9;
    }
  });
}

/**
 * Optional external model (glTF). Textures given as `.ktx` URIs are routed to
 * KTX2Loader; the transcoder is expected at `<transcoderPath>`. Returns null until
 * loaded, or if loading fails, so the built-in phone shows instead.
 */
function useExternalModel(url?: string, transcoderPath = "/basis/") {
  const gl = useThree((st) => st.gl);
  const [model, setModel] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    if (!url) return;
    const manager = new THREE.LoadingManager();
    const ktx2 = new KTX2Loader(manager)
      .setTranscoderPath(transcoderPath)
      .detectSupport(gl);
    manager.addHandler(/\.ktx2?$/i, ktx2);
    let cancelled = false;
    new GLTFLoader(manager).load(
      url,
      (gltf) => {
        if (cancelled) return;
        // Centre it and scale it to the built-in phone's height, whatever units it uses.
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const s = PHONE.h / Math.max(size.x, size.y, size.z);
        root.scale.setScalar(s);
        root.position.copy(
          box.getCenter(new THREE.Vector3()).multiplyScalar(-s),
        );
        tagFinishMaterials(root);
        const wrap = new THREE.Group();
        wrap.add(root);
        setModel(wrap);
      },
      undefined,
      () => setModel(null),
    );
    return () => {
      cancelled = true;
      ktx2.dispose();
    };
  }, [url, transcoderPath, gl]);

  return url ? model : null;
}

/**
 * Recolours a wallpaper material's texture to `tint`: each texel keeps its brightness
 * but takes the tint's hue, so the glow lines and shading survive the colour change.
 * Works on the texture in `map` (built-in screen) or `emissiveMap` (external model).
 */
function tintWallpaper(m: THREE.Material, tint: { value: THREE.Color }) {
  const recolour = (v: string) => `
    {
      vec3 hue = uWallTint / max(dot(uWallTint, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
      ${v}.rgb = hue * dot(${v}.rgb, vec3(0.2126, 0.7152, 0.0722));
    }`;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWallTint = tint;
    shader.fragmentShader = `uniform vec3 uWallTint;\n${shader.fragmentShader}`
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>\n${(m as THREE.MeshStandardMaterial).emissiveMap ? "" : recolour("diffuseColor")}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${recolour("totalEmissiveRadiance")}`,
      );
  };
  m.customProgramCacheKey = () => "wallpaper-tint";
  m.needsUpdate = true;
}

function Scene({
  progress,
  drag,
  modelUrl,
  transcoderPath,
}: {
  progress: MutableRefObject<number>;
  drag: MutableRefObject<Drag>;
  modelUrl?: string;
  transcoderPath?: string;
}) {
  const external = useExternalModel(modelUrl, transcoderPath);
  const group = useRef<THREE.Group>(null);
  const offset = useRef({ x: 0, y: 0 });
  const smooth = useRef(0);
  const finishMats = useRef<THREE.MeshStandardMaterial[]>([]);
  const tint = useMemo(() => new THREE.Color(), []);
  const wallTint = useMemo(() => ({ value: new THREE.Color(FINISHES[0]) }), []);

  // Collect whichever phone is mounted's finish materials.
  useEffect(() => {
    const list = new Set<THREE.MeshStandardMaterial>();
    group.current?.traverse((o) => {
      const mat = (o as THREE.Mesh).material;
      for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        if (m instanceof THREE.MeshStandardMaterial && m.userData.finish)
          list.add(m);
        if (m.userData.wallpaper && !m.userData.tinted) {
          m.userData.tinted = true;
          tintWallpaper(m, wallTint);
        }
      }
    });
    finishMats.current = [...list];
  }, [external, wallTint]);

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const o = offset.current;
    const follow = drag.current.active ? 12 : 4;
    o.x = THREE.MathUtils.damp(o.x, drag.current.x, follow, dt);
    o.y = THREE.MathUtils.damp(o.y, drag.current.y, follow, dt);

    // Smooth the raw scroll so wheel steps glide instead of jumping.
    smooth.current = THREE.MathUtils.damp(
      smooth.current,
      progress.current,
      6,
      dt,
    );
    const x = smooth.current * TURNS;
    const i = Math.min(TURNS - 1, Math.floor(x));
    const local = THREE.MathUtils.clamp((x - i - HOLD) / (1 - 2 * HOLD), 0, 1);
    const e = expoInOut(local);
    // One full 360° per colour step.
    const turn = i + e;

    const t = clock.elapsedTime;
    // Rest pose shows the back (π), angled a little, so the finish reads first.
    g.rotation.y = Math.PI - 0.45 + turn * Math.PI * 2 + o.x + Math.sin(t * 0.6) * 0.03;
    g.rotation.x = 0.06 + o.y + Math.sin(turn * Math.PI * 2) * 0.08;
    // A small dip in scale mid-turn makes each whip read as a throw and catch.
    g.scale.setScalar(1 - 0.07 * Math.sin(e * Math.PI));
    g.position.y = Math.sin(t * 0.8) * 0.012;

    tint.copy(FINISH_COLORS[i]).lerp(FINISH_COLORS[i + 1], e);
    for (const m of finishMats.current) {
      m.color.copy(tint).multiplyScalar(m.userData.shade ?? 1);
    }
    wallTint.value.copy(tint);
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[2, 3, 4]} intensity={1.6} />
      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={4}
          position={[0, 3, 2]}
          scale={[6, 1.4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.5}
          position={[-4, 0, 1]}
          rotation-y={Math.PI / 2}
          scale={[4, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3}
          position={[4, 0.5, -1]}
          rotation-y={-Math.PI / 2}
          scale={[3, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          position={[0, -3, 1]}
          rotation-x={-Math.PI / 2}
          scale={[6, 2, 1]}
        />
      </Environment>
      <group ref={group}>
        {external ? (
          <primitive object={external} />
        ) : (
          <PhoneModel finish={FINISHES[0]} />
        )}
      </group>
    </>
  );
}

// Ring after cominvi.com.mx: 180 radial ticks in a 616 box, a faint copy under a
// solid copy, with the solid one revealed clockwise from the top as you progress.
const TICKS = Array.from({ length: 180 }, (_, i) => {
  const a = (i / 180) * Math.PI * 2 - Math.PI / 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return {
    x1: 308 + c * 296,
    y1: 308 + s * 296,
    x2: 308 + c * 308,
    y2: 308 + s * 308,
  };
});

function Ring({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="-1 -1 618 618"
      className={className}
      style={style}
      aria-hidden
    >
      {TICKS.map((t, i) => (
        <line key={i} {...t} stroke="#151515" strokeWidth={1.4} />
      ))}
    </svg>
  );
}

type PhoneShowcaseProps = {
  /** glTF to show instead of the built-in phone; falls back to it if loading fails. */
  modelUrl?: string;
  /** Folder holding basis_transcoder.js/.wasm, for models with KTX2 textures. */
  transcoderPath?: string;
};

export default function PhoneShowcase({
  modelUrl,
  transcoderPath,
}: PhoneShowcaseProps = {}) {
  const ringFill = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const drag = useRef<Drag>({ active: false, x: 0, y: 0 });
  const start = useRef({ px: 0, py: 0, x: 0, y: 0 });
  const scroller = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);

  // Holding the bar scrubs the scroll: the pointer's place on the track sets scrollTop.
  const thumbFrac = 1 / (TURNS + 1);
  const scrubTo = (track: HTMLElement, clientY: number, offset: number) => {
    const el = scroller.current;
    if (!el) return;
    const r = track.getBoundingClientRect();
    const travel = r.height * (1 - thumbFrac);
    const p = THREE.MathUtils.clamp((clientY - r.top - offset) / travel, 0, 1);
    el.scrollTop = p * (el.scrollHeight - el.clientHeight);
  };

  // Scrolling inside the card drives the turn, the colour and the ring.
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    const p = max > 0 ? el.scrollTop / max : 0;
    progress.current = p;
    ringFill.current?.style.setProperty("--p", String(p));
  };

  const release = () => {
    drag.current = { active: false, x: 0, y: 0 };
  };

  return (
    <div
      ref={scroller}
      onScroll={onScroll}
      className="relative h-full min-h-[480px] w-full overflow-y-auto bg-white text-[#151515] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ containerType: "size" }}
    >
      {/* One screen of scroll per turn, plus one; the stage stays pinned. */}
      <div style={{ height: `${(TURNS + 1) * 100}cqh` }}>
        <div
          ref={ringFill}
          className="sticky top-0 h-[100cqh]"
          style={{ "--p": 0 } as React.CSSProperties}
        >
          {/* Always-visible scrollbar (macOS overlay bars hide when idle). Hold and drag
              it to scrub; a press on the track jumps there. Wide hit area, thin line. */}
          <div
            className="absolute right-1.5 top-1/2 h-[64%] w-4 -translate-y-1/2 cursor-grab touch-none active:cursor-grabbing"
            onPointerDown={(e) => {
              const track = e.currentTarget;
              track.setPointerCapture(e.pointerId);
              const r = track.getBoundingClientRect();
              const thumbH = r.height * thumbFrac;
              const thumbTop = progress.current * (r.height - thumbH);
              const y = e.clientY - r.top;
              // On the thumb: keep the grab point. On the track: centre the thumb on it.
              grab.current =
                y >= thumbTop && y <= thumbTop + thumbH ? y - thumbTop : thumbH / 2;
              scrubTo(track, e.clientY, grab.current);
            }}
            onPointerMove={(e) => {
              if (grab.current === null) return;
              scrubTo(e.currentTarget, e.clientY, grab.current);
            }}
            onPointerUp={() => (grab.current = null)}
            onPointerCancel={() => (grab.current = null)}
          >
            <div className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-[#151515]/10">
              <div
                className="absolute inset-x-0 rounded-full bg-[#151515]"
                style={{
                  height: `${thumbFrac * 100}%`,
                  top: `calc(var(--p) * ${100 - thumbFrac * 100}%)`,
                }}
              />
            </div>
          </div>
          <div className="absolute left-1/2 top-1/2 aspect-square w-[min(84cqh,52cqw)] -translate-x-1/2 -translate-y-1/2">
            <Ring className="absolute inset-0 size-full opacity-[0.18]" />
            <div className="absolute inset-0">
              <Ring
                className="size-full"
                style={{
                  maskImage:
                    "conic-gradient(#000 calc(var(--p) * 1turn), transparent 0)",
                  WebkitMaskImage:
                    "conic-gradient(#000 calc(var(--p) * 1turn), transparent 0)",
                }}
              />
            </div>
            <div
              className="absolute inset-[3%] cursor-grab overflow-hidden rounded-full touch-pan-y active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current.active = true;
                start.current = {
                  px: e.clientX,
                  py: e.clientY,
                  x: drag.current.x,
                  y: drag.current.y,
                };
              }}
              onPointerMove={(e) => {
                if (!drag.current.active) return;
                drag.current.x =
                  start.current.x + (e.clientX - start.current.px) * 0.01;
                drag.current.y = THREE.MathUtils.clamp(
                  start.current.y + (e.clientY - start.current.py) * 0.006,
                  -0.6,
                  0.6,
                );
              }}
              onPointerUp={release}
              onPointerCancel={release}
            >
              <Canvas
                camera={{ position: [0, 0, 4.4], fov: 30 }}
                dpr={[1, 2]}
                gl={{ antialias: true, alpha: true }}
              >
                <Scene
                  progress={progress}
                  drag={drag}
                  modelUrl={modelUrl}
                  transcoderPath={transcoderPath}
                />
              </Canvas>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
