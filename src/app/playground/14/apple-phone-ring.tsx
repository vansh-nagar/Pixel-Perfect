"use client";

/**
 * LOCAL STUDY ONLY. Loads Apple's iPhone model from public/_study (gitignored, never
 * committed or deployed) inside the tick ring; scrolling turns it between views.
 * The public Random card uses the code-built phone instead.
 */

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

const MODEL = "/_study/iphone-18-pro/RITPniWcLZbEFMu/RITPniWcLZbEFMu.gltf";

type View = { rot: [number, number, number]; zoom: number };
const VIEWS: View[] = [
  { rot: [0.06, -0.55, 0.02], zoom: 1 },
  { rot: [0.1, Math.PI + 0.35, 0], zoom: 1.6 },
  { rot: [0, 0, 0], zoom: 1 },
  { rot: [0.05, Math.PI / 2 - 0.3, 0], zoom: 1.15 },
  { rot: [0.55, -0.85, 0.3], zoom: 1.05 },
];

/**
 * The model references its textures as plain `.ktx` image URIs (KTX2 inside), so a
 * private loading manager hands those URLs to KTX2Loader instead of the image loader.
 */
function useAppleModel() {
  const gl = useThree((s) => s.gl);
  const [scene, setScene] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    const manager = new THREE.LoadingManager();
    const ktx2 = new KTX2Loader(manager)
      .setTranscoderPath("/_study/basis/")
      .detectSupport(gl);
    manager.addHandler(/\.ktx2?$/i, ktx2);
    let cancelled = false;
    new GLTFLoader(manager).load(
      MODEL,
      (gltf) => {
        if (cancelled) return;
        // Normalise: centre it and scale to 1.5 units tall, whatever units it shipped in.
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const centre = box.getCenter(new THREE.Vector3());
        const s = 1.5 / Math.max(size.x, size.y, size.z);
        root.position.sub(centre.multiplyScalar(s));
        root.scale.setScalar(s);
        const wrap = new THREE.Group();
        wrap.add(root);
        setScene(wrap);
      },
      undefined,
      (err) => console.error("[apple-phone] load failed", err),
    );
    return () => {
      cancelled = true;
      ktx2.dispose();
    };
  }, [gl]);

  return scene;
}

function Phone({ view }: { view: View }) {
  const scene = useAppleModel();
  const group = useRef<THREE.Group>(null);

  useFrame(({ camera, clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const k = 3.2;
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, view.rot[0], k, dt);
    g.rotation.y = THREE.MathUtils.damp(
      g.rotation.y,
      view.rot[1] + Math.sin(t * 0.5) * 0.12,
      k,
      dt,
    );
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, view.rot[2], k, dt);
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      4.4 / view.zoom,
      k,
      dt,
    );
  });

  return <group ref={group}>{scene && <primitive object={scene} />}</group>;
}

const TICKS = Array.from({ length: 180 }, (_, i) => {
  const a = (i / 180) * Math.PI * 2 - Math.PI / 2;
  return {
    x1: 308 + Math.cos(a) * 296,
    y1: 308 + Math.sin(a) * 296,
    x2: 308 + Math.cos(a) * 308,
    y2: 308 + Math.sin(a) * 308,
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

export default function ApplePhoneRing() {
  const [active, setActive] = useState(0);
  const ringFill = useRef<HTMLDivElement>(null);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    const p = max > 0 ? el.scrollTop / max : 0;
    ringFill.current?.style.setProperty("--p", String(p));
    const next = Math.min(VIEWS.length - 1, Math.floor(p * VIEWS.length));
    setActive((a) => (a === next ? a : next));
  };

  return (
    <div
      onScroll={onScroll}
      className="relative h-full w-full overflow-y-auto bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ containerType: "size" }}
    >
      <div style={{ height: `${VIEWS.length * 100}cqh` }}>
        <div className="sticky top-0 h-[100cqh]">
          <div className="absolute left-1/2 top-1/2 aspect-square w-[min(84cqh,52cqw)] -translate-x-1/2 -translate-y-1/2">
            <Ring className="absolute inset-0 size-full opacity-[0.18]" />
            <div
              ref={ringFill}
              className="absolute inset-0"
              style={{ "--p": 0 } as React.CSSProperties}
            >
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
            <div className="absolute inset-[3%] overflow-hidden rounded-full">
              <Canvas
                camera={{ position: [0, 0, 4.4], fov: 30 }}
                dpr={[1, 2]}
                gl={{ alpha: true }}
              >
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
                <Suspense fallback={null}>
                  <Phone view={VIEWS[active]} />
                </Suspense>
              </Canvas>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
