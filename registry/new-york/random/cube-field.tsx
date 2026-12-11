/**
 * A still field of iridescent cubes in a prism gradient: click anywhere and the cubes flip a full 360° in a staggered ripple that spreads out from the click.
 */
"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { cn } from "@/lib/utils";

const COUNT = 56; // cubes per side — enough to overfill a wide card at this zoom
const SIZE = 0.5;
const CLICKS = 4; // ripples that can overlap

// Injected before the vertex main().
const VERT_HEADER = /* glsl */ `
uniform float uTime;
uniform vec3 uClicks[${CLICKS}]; // x, z, start time (s)
uniform vec2 uSpin;               // duration (s), stagger (s per unit of distance)

varying float vHue;
varying float vFade;
varying float vSpin; // 0 at rest, 1 mid-flip

mat3 rotation(vec3 axis, float a) {
  float s = sin(a), c = cos(a), oc = 1.0 - c;
  return mat3(oc*axis.x*axis.x + c,        oc*axis.x*axis.y + axis.z*s, oc*axis.z*axis.x - axis.y*s,
              oc*axis.x*axis.y - axis.z*s, oc*axis.y*axis.y + c,        oc*axis.y*axis.z + axis.x*s,
              oc*axis.z*axis.x + axis.y*s, oc*axis.y*axis.z - axis.x*s, oc*axis.z*axis.z + c);
}
float easeInOutCubic(float t) { return t < 0.5 ? 4.0*t*t*t : 1.0 - pow(-2.0*t + 2.0, 3.0) / 2.0; }

void main() {
`;

// Inserted after <beginnormal_vertex>: the flip has to turn the normals too,
// or the lighting would stay frozen while the cube turns.
const VERT_NORMAL = /* glsl */ `
#include <beginnormal_vertex>
vec4 origin = instanceMatrix[3];
mat3 spinRot = mat3(1.0);
float lift = 0.0;
vSpin = 0.0;
for (int i = 0; i < ${CLICKS}; i++) {
  vec2 toCube = origin.xz - uClicks[i].xy;
  float d = length(toCube);
  float t = clamp((uTime - uClicks[i].z - d * uSpin.y) / uSpin.x, 0.0, 1.0);
  float e = easeInOutCubic(t);
  // Flip outward: roll around the axis at right angles to the ripple's direction.
  vec2 dir = d > 0.001 ? toCube / d : vec2(1.0, 0.0);
  vec3 axis = normalize(vec3(dir.y, 0.0, -dir.x));
  spinRot = rotation(axis, e * 6.28318) * spinRot;
  float bump = sin(t * 3.14159);
  lift += bump * 0.45;
  vSpin = max(vSpin, bump);
}
objectNormal = spinRot * objectNormal;
`;

// Inserted after <begin_vertex>.
const VERT_POSITION = /* glsl */ `
#include <begin_vertex>
transformed = spinRot * transformed;
transformed.y += lift;

float toCenter = length(origin.xz);
vHue = toCenter * 0.045 + (origin.x - origin.z) * 0.018;
vFade = clamp(1.0 - toCenter * 0.085, 0.0, 1.0);
`;

const FRAG_HEADER = /* glsl */ `
uniform vec3 uDeep;
uniform float uSaturation;
varying float vHue;
varying float vFade;
varying float vSpin;

// Cosine palette (iq): a soft full-spectrum prism.
vec3 prism(float t) {
  return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
}

void main() {
`;

const FRAG_COLOR = /* glsl */ `
vec3 spectrum = prism(vHue);
spectrum = mix(vec3(dot(spectrum, vec3(0.333))), spectrum, uSaturation);
vec3 prismColor = mix(uDeep, spectrum, pow(vFade, 1.6));
diffuseColor.rgb = prismColor;
`;

// Cubes glow while they're mid-flip.
const FRAG_EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
totalEmissiveRadiance += prism(vHue + 0.25) * vSpin * 0.55;
`;

export type CubeFieldShape = "cube" | "cylinder" | "torus" | "icosahedron";

export default function CubeField({
  background = "#05040a",
  deep = "#0b0820",
  shape = "cube",
  saturation = 0.9,
  spinDuration = 0.9,
  stagger = 0.06,
  className,
}: {
  background?: string;
  /** Colour the prism fades into at the rim. */
  deep?: string;
  shape?: CubeFieldShape;
  /** 0 is greyscale, 1 is the full spectrum. */
  saturation?: number;
  /** Seconds for one cube's 360° flip. */
  spinDuration?: number;
  /** Seconds of delay per unit of distance from the click. */
  stagger?: number;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(6.5, 1, 1, 200);
    camera.position.set(40, 40, 40);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xb8b0ff, 0x1a1030, 1.6));
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const fill = new THREE.DirectionalLight(0x8fd8ff, 1.6);
    fill.position.set(-10, 5, 10);
    scene.add(fill);
    const key = new THREE.DirectionalLight(0xffffff, 5);
    key.position.set(10, 5, 10);
    key.castShadow = true;
    Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 50 });
    key.shadow.mapSize.set(2048, 2048);
    scene.add(key);

    const geometry =
      shape === "cylinder"
        ? new THREE.CylinderGeometry(SIZE, SIZE, SIZE)
        : shape === "torus"
          ? new THREE.TorusGeometry(SIZE * 0.5, SIZE * 0.3)
          : shape === "icosahedron"
            ? new THREE.IcosahedronGeometry(SIZE, 0)
            : new RoundedBoxGeometry(SIZE, SIZE, SIZE, 4, 0.1);
    // Thin-film iridescence adds a view-dependent rainbow on top of the gradient,
    // so faces shift colour as they turn.
    const material = new THREE.MeshPhysicalMaterial({
      metalness: 0.1,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      iridescence: 1,
      iridescenceIOR: 1.6,
      iridescenceThicknessRange: [180, 620],
    });
    const mesh = new THREE.InstancedMesh(geometry, material, COUNT * COUNT);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const half = (COUNT * SIZE) / 2;
    const dummy = new THREE.Object3D();
    for (let x = 0, i = 0; x < COUNT; x++) {
      for (let z = 0; z < COUNT; z++, i++) {
        dummy.position.set(x * SIZE - half + SIZE / 2, 0, z * SIZE - half + SIZE / 2);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
    }

    const uniforms = {
      uTime: { value: 0 },
      uClicks: { value: Array.from({ length: CLICKS }, () => new THREE.Vector3(0, 0, -1e3)) },
      uSpin: { value: new THREE.Vector2(spinDuration, stagger) },
      uDeep: { value: new THREE.Color(deep) },
      uSaturation: { value: saturation },
    };
    const patchVertex = (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", VERT_HEADER)
        .replace("#include <beginnormal_vertex>", VERT_NORMAL)
        .replace("#include <begin_vertex>", VERT_POSITION);
      Object.assign(shader.uniforms, uniforms);
    };
    material.onBeforeCompile = (shader) => {
      patchVertex(shader);
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", FRAG_HEADER)
        .replace("#include <color_fragment>", FRAG_COLOR)
        .replace("#include <emissivemap_fragment>", FRAG_EMISSIVE);
    };
    // The shadow pass needs the same motion, or shadows stay flat. The depth
    // shader has no normal chunk, so give it a stand-in objectNormal.
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", VERT_HEADER)
        .replace("#include <begin_vertex>", `vec3 objectNormal = vec3(0.0, 1.0, 0.0);\n${VERT_NORMAL.replace("#include <beginnormal_vertex>", "")}\n${VERT_POSITION}`);
      Object.assign(shader.uniforms, uniforms);
    };
    mesh.customDepthMaterial = depth;
    scene.add(mesh);

    // Render on demand: only while a ripple is still travelling.
    let time = 0;
    let busyUntil = 0;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    const render = () => renderer.render(scene, camera);
    const frame = (now: number) => {
      time += Math.min((now - last) / 1000, 0.05);
      last = now;
      uniforms.uTime.value = time;
      render();
      raf = time < busyUntil && visible ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    // Click → ground plane (y = 0) → start a ripple there.
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const maxReach = Math.SQRT2 * half * 2; // corner to opposite corner
    let slot = 0;
    const onDown = (e: PointerEvent) => {
      if (reduced) return;
      const r = host.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(ground, hit)) return;
      uniforms.uClicks.value[slot].set(hit.x, hit.z, time);
      slot = (slot + 1) % CLICKS;
      busyUntil = time + maxReach * stagger + spinDuration + 0.1;
      kick();
    };
    host.addEventListener("pointerdown", onDown);

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      render();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && time < busyUntil) kick();
    });
    io.observe(host);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener("pointerdown", onDown);
      geometry.dispose();
      material.dispose();
      depth.dispose();
      mesh.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [deep, shape, saturation, spinDuration, stagger]);

  return (
    <div
      ref={hostRef}
      className={cn("relative h-full w-full cursor-pointer overflow-hidden", className)}
      style={{ background }}
      role="img"
      aria-label="A field of prism-coloured cubes; click to flip them in a ripple"
    >
      {/* Soft vignette so the field sinks into the frame and overlaid text stays readable. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background: `radial-gradient(120% 90% at 50% 40%, transparent 55%, ${background}cc 100%), linear-gradient(to top, ${background}b3, transparent 22%)`,
        }}
      />
    </div>
  );
}
