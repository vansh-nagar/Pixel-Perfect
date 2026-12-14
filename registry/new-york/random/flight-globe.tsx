/**
 * A night-side dotted globe with a molten orange and electric blue rim: coastlines traced in bright dots over a hex-packed land fill, orange flight arcs sweeping between country pins that pulse when a route lands, and labels that fade in as each country turns to face you. Drag to spin.
 */
"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { cn } from "@/lib/utils";

const ORANGE = "#F45300";
const LAND_URL = "https://unpkg.com/world-atlas@2/land-110m.json";

/** [label, lat, lng] */
const PINS: [string, number, number][] = [
  ["UK", 53.81, -2.76], ["Germany", 51.08, 10.27], ["Spain", 40.32, -3.62],
  ["Italy", 42.67, 12.27], ["Turkey", 39.15, 35.12], ["Israel", 31.48, 35],
  ["Egypt", 26.47, 29.86], ["Qatar", 25.32, 51.18], ["Saudi Arabia", 19.09, 44.64],
  ["Kenya", 0.6, 37.79], ["South Africa", -28.92, 25.16], ["USA", 44.76, -103.57],
  ["Canada", 60.48, -96.4], ["Mexico", 23.91, -102.22], ["Brazil", -10.66, -53.17],
  ["Argentina", -34.74, -64.75], ["Colombia", 3.92, -73.07], ["Chile", -43.31, -74.18],
  ["Japan", 37.54, 137.71], ["Hong Kong", 22.31, 113.92], ["Thailand", 14.98, 101],
  ["Singapore", 1.36, 103.99], ["Australia", -25.76, 134.31], ["New Zealand", -41.55, 172.95],
  ["China", 36.68, 103.45],
];

/** [fromLat, fromLng, toLat, toLng] */
const ROUTES: [number, number, number, number][] = [
  [60.48, -96.4, 0.6, 37.79], [23.91, -102.22, 53.81, -2.76], [44.76, -103.57, 40.32, -3.62],
  [3.92, -73.07, 26.47, 29.86], [3.92, -73.07, -41.55, 172.95], [23.91, -102.22, 40.32, -3.62],
  [-34.74, -64.75, 42.67, 12.27], [42.67, 12.27, 37.54, 137.71], [-43.31, -74.18, 39.15, 35.12],
  [-34.74, -64.75, 1.36, 103.99], [-43.31, -74.18, -34.74, -64.75], [-43.31, -74.18, 44.76, -103.57],
  [40.32, -3.62, 14.98, 101], [40.32, -3.62, 22.31, 113.92],
];

const CFG = {
  pointSize: 0.005,
  tileDeg: 1.2,
  backOpacity: 0.15,
  pinSize: 0.006,
  pinAltitude: 0.008,
  haloScale: 7.5,
  arcThickness: 0.002,
  arcAltBase: 0.02,
  arcAltMultiplier: 0.01,
  // The narrow-screen preset: camera further back so the dots meet the rim.
  cameraZ: 2.8,
};

function toVec(lat: number, lng: number, r = 1) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

// ── TopoJSON land → polygons ────────────────────────────────────────────────

type Topo = {
  transform?: { scale: [number, number]; translate: [number, number] };
  arcs: number[][][];
  objects: { land: { type: string; geometries?: TopoGeom[] } & TopoGeom };
};
type TopoGeom = { type: string; arcs: number[][] | number[][][] };
type Ring = [number, number][];

function topoPolygons(topo: Topo): Ring[][] {
  const t = topo.transform;
  const decode = (arc: number[][]): Ring => {
    let x = 0;
    let y = 0;
    return arc.map((p) => {
      if (!t) return [p[0], p[1]];
      x += p[0];
      y += p[1];
      return [x * t.scale[0] + t.translate[0], y * t.scale[1] + t.translate[1]];
    });
  };
  const arcs = topo.arcs.map(decode);
  const ring = (ids: number[]) => {
    const out: Ring = [];
    ids.forEach((id) => {
      const a = id < 0 ? arcs[~id].slice().reverse() : arcs[id];
      if (out.length) out.pop();
      out.push(...a);
    });
    return out;
  };
  const polys: Ring[][] = [];
  const add = (g: TopoGeom) => {
    if (g.type === "Polygon") polys.push((g.arcs as number[][]).map(ring));
    if (g.type === "MultiPolygon") (g.arcs as number[][][]).forEach((p) => polys.push(p.map(ring)));
  };
  const land = topo.objects.land;
  if (land.type === "GeometryCollection") land.geometries!.forEach(add);
  else add(land);
  return polys;
}

// Both samplers run in a worker so building ~40k points never blocks a frame.
const WORKER = `
var PI=Math.PI;
function wrap(l){return ((l+540)%360)-180;}
function vec(lon,lat){var p=(90-lat)*PI/180,t=(lon+180)*PI/180;return [-Math.sin(p)*Math.cos(t),Math.cos(p),Math.sin(p)*Math.sin(t)];}
function edge(ring,step){var out=[],cur=0;out.push(ring[0]);
  for(var i=0;i<ring.length-1;i++){var a=ring[i],b=ring[i+1],dl=b[0]-a[0];
    if(Math.abs(dl)>180){dl+=dl>0?-360:360;}var dt=b[1]-a[1],c=Math.cos((a[1]+b[1])*0.5*PI/180);
    var len=Math.sqrt(dl*c*dl*c+dt*dt),rem=len,t=0;
    while(cur+rem>=step){var mv=step-cur;t+=mv/len;out.push([a[0]+dl*t,a[1]+dt*t]);rem-=mv;cur=0;}cur+=rem;}
  return out;}
function unwrap(r,ref){var o=new Array(r.length),pv=null;for(var i=0;i<r.length;i++){var L=r[i][0],A=r[i][1],d=L-ref;
  if(d>180)L-=360;else if(d<-180)L+=360;if(pv){var s=L-pv[0];if(s>180)L-=360;else if(s<-180)L+=360;}o[i]=[L,A];pv=o[i];}return o;}
function inRing(x,y,r){var ins=false;for(var i=0,j=r.length-1;i<r.length;j=i++){var yi=r[i][1],yj=r[j][1],d=yj-yi;if(d===0)continue;
  if(((yi>y)!==(yj>y))&&(x<(r[j][0]-r[i][0])*(y-yi)/d+r[i][0]))ins=!ins;}return ins;}
function bbox(r){var b=[1e9,-1e9,90,-90];for(var i=0;i<r.length;i++){var L=r[i][0],A=r[i][1];
  if(L<b[0])b[0]=L;if(L>b[1])b[1]=L;if(A<b[2])b[2]=A;if(A>b[3])b[3]=A;}return b;}
onmessage=function(e){var polys=e.data.polys,step=e.data.step,ed=[],fill=[];
  for(var p=0;p<polys.length;p++){var poly=polys[p];
    for(var r=0;r<poly.length;r++){var s=edge(poly[r],step*0.7);for(var i=0;i<s.length;i++){var v=vec(wrap(s[i][0]),s[i][1]);ed.push(v[0],v[1],v[2]);}}
    var r0=unwrap(poly[0],0),bb=bbox(r0),ref=(bb[0]+bb[1])/2;r0=unwrap(poly[0],ref);bb=bbox(r0);
    var holes=[];for(var k=1;k<poly.length;k++)holes.push(unwrap(poly[k],ref));
    for(var lat=Math.floor((bb[2]-1)/step)*step;lat<=Math.ceil((bb[3]+1)/step)*step;lat+=step){
      var odd=Math.round(Math.abs(lat/step))%2,ls=step/Math.max(0.15,Math.cos(lat*PI/180));
      for(var lon=Math.floor((bb[0]-1)/ls)*ls+(odd?ls*0.5:0);lon<=Math.ceil((bb[1]+1)/ls)*ls;lon+=ls){
        var la=Math.max(-90,Math.min(90,lat));if(!inRing(lon,la,r0))continue;var hole=false;
        for(var h=0;h<holes.length;h++)if(inRing(lon,la,holes[h])){hole=true;break;}
        if(!hole){var v2=vec(wrap(lon),la);fill.push(v2[0],v2[1],v2[2]);}}}}
  var a=new Float32Array(ed),b=new Float32Array(fill);postMessage({edge:a,fill:b},[a.buffer,b.buffer]);};`;

function sampleLand(polys: Ring[][], step: number) {
  return new Promise<{ edge: Float32Array; fill: Float32Array }>((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([WORKER], { type: "application/javascript" }));
    const w = new Worker(url);
    const done = () => {
      URL.revokeObjectURL(url);
      w.terminate();
    };
    w.onmessage = (e) => {
      done();
      resolve(e.data);
    };
    w.onerror = (e) => {
      done();
      reject(e);
    };
    w.postMessage({ polys, step });
  });
}

// ── Materials ───────────────────────────────────────────────────────────────

function radialTexture(stops: [number, string][], ring = false) {
  const s = 64;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  const h = s / 2;
  const grad = g.createRadialGradient(h, h, ring ? h * 0.82 : 0, h, h, h);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  if (ring) {
    g.beginPath();
    g.arc(h, h, h - 0.5, 0, Math.PI * 2);
    g.fill();
  } else g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  return tex;
}

/** Round points that shrink near the limb and vanish on the far side. */
function dotMaterial(color: string, size: number, map: THREE.Texture, camPos: { value: THREE.Vector3 }) {
  const m = new THREE.PointsMaterial({
    color,
    size,
    map,
    sizeAttenuation: true,
    transparent: true,
    depthWrite: false,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCamPos = camPos;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uCamPos;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      )
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nfloat ndv = dot(normalize(uCamPos - vWorldPos), normalize(vWorldPos));\ngl_PointSize *= mix(0.6, 1.0, smoothstep(0.0, 0.25, ndv));",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uCamPos;")
      .replace(
        "#include <opaque_fragment>",
        "if (dot(normalize(uCamPos - vWorldPos), normalize(vWorldPos)) <= 0.0) discard;\n#include <opaque_fragment>",
      );
  };
  return m;
}

// ── Component ───────────────────────────────────────────────────────────────

export default function FlightGlobe({
  className,
  speed = 1,
}: {
  className?: string;
  /** Multiplier on the idle spin. */
  speed?: number;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    const root = rootRef.current!;
    const box = boxRef.current!;
    const canvas = canvasRef.current!;
    const labelLayer = labelsRef.current!;
    let disposed = false;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setClearColor(0, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
    camera.position.set(0, 0, CFG.cameraZ);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableZoom = false;
    controls.enablePan = false;
    let dragging = false;
    controls.addEventListener("start", () => {
      dragging = true;
      canvas.style.cursor = "grabbing";
    });
    controls.addEventListener("end", () => {
      dragging = false;
      canvas.style.cursor = "grab";
    });

    const globe = new THREE.Group();
    globe.rotation.set(0.15, 0, 0.05);
    scene.add(globe);

    // Invisible core that writes depth, so arcs and pins behind the globe hide.
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.99, 32, 32),
      new THREE.MeshBasicMaterial({ colorWrite: false }),
    );
    core.renderOrder = -1;
    globe.add(core);

    // Land dots
    const camPos = { value: new THREE.Vector3() };
    const dotTex = radialTexture([[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]], true);
    const edgeMat = dotMaterial("#ffffff", CFG.pointSize, dotTex, camPos);
    const fillMat = dotMaterial("#e2e8f0", Math.max(CFG.pointSize * 0.75, 0.003), dotTex, camPos);
    fetch(LAND_URL, { cache: "force-cache" })
      .then((r) => r.json())
      .then((topo: Topo) => sampleLand(topoPolygons(topo), CFG.tileDeg))
      .then(({ edge, fill }) => {
        if (disposed) return;
        for (const [arr, mat] of [[edge, edgeMat], [fill, fillMat]] as const) {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
          globe.add(new THREE.Points(g, mat));
        }
      })
      .catch(() => {});

    // Pins: a short orange post, an additive halo, a ring that pulses on arrival.
    const haloTex = radialTexture([[0, "rgba(255,255,255,0.4)"], [0.35, "rgba(255,255,255,0.1)"], [1, "rgba(255,255,255,0)"]]);
    const postGeo = new THREE.CylinderGeometry(CFG.pinSize, CFG.pinSize, CFG.pinAltitude, 12, 1, false);
    postGeo.rotateX(Math.PI / 2);
    postGeo.translate(0, 0, CFG.pinAltitude / 2);
    const postMat = new THREE.MeshBasicMaterial({ color: ORANGE });
    const haloMat = new THREE.SpriteMaterial({
      color: ORANGE,
      map: haloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringGeo = new THREE.RingGeometry(0.95, 1, 32);

    type Arrival = { offset: number; delay: number };
    type Pin = { node: THREE.Object3D; ring: THREE.Mesh; label: HTMLDivElement; shown: boolean | null; arrivals: Arrival[] };
    const routes = ROUTES.map(([a, b, c, d], i) => ({
      to: [c, d],
      offset: (0.6180339887 * i) % 1,
      delay: Math.min(0.08, (toVec(a, b).distanceTo(toVec(c, d)) / 1.5) * 0.08),
    }));

    const pins: Pin[] = PINS.map(([name, lat, lng]) => {
      const node = new THREE.Object3D();
      const p = toVec(lat, lng, 1.002);
      node.position.copy(p);
      node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().normalize());
      node.add(new THREE.Mesh(postGeo, postMat));
      const halo = new THREE.Sprite(haloMat);
      halo.scale.setScalar(CFG.pinSize * CFG.haloScale);
      node.add(halo);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: ORANGE,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      node.add(ring);
      globe.add(node);

      const label = document.createElement("div");
      label.textContent = name;
      label.className =
        "absolute left-0 top-0 whitespace-nowrap bg-[#111] px-[0.8em] py-[0.6em] uppercase leading-none text-white opacity-0 blur-[4px] transition-[opacity,filter] duration-300";
      labelLayer.appendChild(label);
      return {
        node,
        ring,
        label,
        shown: null,
        arrivals: routes.filter((r) => Math.abs(r.to[0] - lat) < 0.01 && Math.abs(r.to[1] - lng) < 0.01),
      };
    });

    // Arcs: thin tubes over a lifted great-circle path, trimmed in the shader
    // so a bright head runs from origin to destination and the tail follows.
    let time = 3.8;
    const uTime = { value: time };
    const arcMat = new THREE.MeshBasicMaterial({
      color: ORANGE,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    arcMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aOffset;\nvarying float vProgress;\nvarying float vOffset;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvProgress = uv.x;\nvOffset = aOffset;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vProgress;\nvarying float vOffset;\nuniform float uTime;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float pr = mod(uTime * 2.0 + vOffset, 2.5);
          float st = clamp(pr - 1.0, 0.0, 1.0);
          float en = clamp(pr, 0.0, 1.0);
          if (vProgress < st || vProgress > en) discard;
          diffuseColor.a *= smoothstep(st, en + 0.001, vProgress);`,
        );
    };
    const arcGeos: THREE.TubeGeometry[] = [];
    ROUTES.forEach(([a, b, c, d], i) => {
      const from = toVec(a, b, 1.002);
      const to = toVec(c, d, 1.002);
      const alt = CFG.arcAltBase + Math.min(0.5, from.distanceTo(to) * CFG.arcAltMultiplier);
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 32; s++) {
        const t = s / 32;
        pts.push(from.clone().lerp(to, t).normalize().multiplyScalar(1.002 + 4 * alt * t * (1 - t)));
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, CFG.arcThickness, 4, false);
      geo.setAttribute(
        "aOffset",
        new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(2.5 * routes[i].offset), 1),
      );
      arcGeos.push(geo);
      globe.add(new THREE.Mesh(geo, arcMat));
    });

    // Layout: the globe is a square ~1.2× the card height, pushed right like
    // a hero globe bleeding off the edge.
    let size = 1;
    const layout = () => {
      const w = root.clientWidth;
      const h = root.clientHeight;
      size = Math.max(1, Math.round(Math.min(h * 1.45, w * 1.1)));
      box.style.width = box.style.height = `${size}px`;
      box.style.left = `${Math.round(w * 0.6 - size / 2)}px`;
      box.style.top = `${Math.round((h - size) / 2 + size * 0.08)}px`;
      box.style.fontSize = `${size / 56}px`;
      labelLayer.style.fontSize = `${Math.max(8, size / 60)}px`;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(root);

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: "100px" });
    io.observe(root);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let phi = 3.8;
    let last = performance.now();
    let raf = 0;
    const center = new THREE.Vector3();
    const wp = new THREE.Vector3();
    const out = new THREE.Vector3();
    const toCam = new THREE.Vector3();

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(now - last, 100);
      last = now;
      if (!visible) return;
      const k = reduced ? 0 : dt / 16.666;
      if (!dragging) phi += 0.0015 * speedRef.current * k;
      time += 0.0015 * k;
      uTime.value = time;
      globe.rotation.y = phi;
      globe.updateMatrixWorld();
      globe.getWorldPosition(center);

      for (const pin of pins) {
        let grow = 0;
        let ease = 0;
        for (const r of pin.arrivals) {
          let e = (2 * time + 2.5 * r.offset) % 2.5;
          if (e < 0) e += 2.5;
          const start = 1 + r.delay - 0.05;
          if (e >= start && e <= start + 0.5) {
            const o = 1 - Math.pow(1 - (e - start) / 0.5, 3);
            if (0.02 * o > grow) {
              grow = 0.02 * o;
              ease = o;
            }
          }
        }
        const mat = pin.ring.material as THREE.MeshBasicMaterial;
        if (grow > 0) {
          pin.ring.scale.set(0.02 + grow, 0.02 + grow, 1);
          mat.opacity = 1 - ease;
        } else mat.opacity = 0;

        pin.node.getWorldPosition(wp);
        out.subVectors(wp, center).normalize();
        toCam.subVectors(camera.position, wp).normalize();
        const facing = out.dot(toCam) > 0.05;
        if (pin.shown !== facing) {
          pin.shown = facing;
          pin.label.style.opacity = facing ? "1" : "0";
          pin.label.style.filter = facing ? "blur(0px)" : "blur(4px)";
        }
        if (facing) {
          wp.project(camera);
          const x = (wp.x * 0.5 + 0.5) * size;
          const y = (-wp.y * 0.5 + 0.5) * size;
          pin.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -150%)`;
        }
      }

      camPos.value.copy(camera.position);
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      controls.dispose();
      pins.forEach((p) => p.label.remove());
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => mat?.dispose());
      });
      arcGeos.forEach((g) => g.dispose());
      dotTex.dispose();
      haloTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={cn("relative h-full w-full overflow-hidden bg-[#050302]", className)}
      style={{
        backgroundImage:
          "radial-gradient(120% 90% at 0% 0%, rgba(120,62,20,0.35), transparent 55%), radial-gradient(80% 70% at 100% 100%, rgba(10,30,120,0.25), transparent 60%)",
      }}
    >
      <Stars />
      <div ref={boxRef} className="absolute aspect-square select-none rounded-full">
        {/* The rim: stacked inset/outer box-shadows on black discs, turned
            180° so the orange burn sits on top and the blue on the bottom. */}
        <div className="pointer-events-none absolute inset-[13%] flex rotate-180 items-center justify-center">
          <div
            className="absolute inset-0 rounded-full bg-black"
            style={{
              boxShadow:
                "0 .081em .162em 0 #ffbc75, 0 .647em 1.3em 0 #ff834a, inset 0 -5.5em 3.8em -4.2em #f50, inset 0 -5.6em 8em .57em #321500",
            }}
          />
          <div
            className="absolute inset-0 rounded-full"
            style={{ boxShadow: "inset 0 7.1em 7.2em -2.4em #012fff, inset 0 18.8em 14.2em -4.1em #021777" }}
          />
          <div
            className="absolute inset-0 rounded-full bg-black mix-blend-plus-lighter"
            style={{
              boxShadow:
                "-.081em -.081em .24em -2.5em #75bcff, -.323em -.323em 1.3em -3.1em #4781ff, -.647em -.97em 3.2em 0 #0046dd, inset 0 2.6em 5em -2.1em #8dedff",
            }}
          />
          <div
            className="absolute inset-0 rounded-full bg-black mix-blend-plus-lighter"
            style={{ boxShadow: "inset 0 -2.8em 2.3em -2.1em #ffd1b0" }}
          />
        </div>
        <canvas ref={canvasRef} className="relative z-[2] h-full w-full cursor-grab touch-none" />
        <div ref={labelsRef} className="pointer-events-none absolute inset-0 z-[3] font-mono" />
      </div>
    </div>
  );
}

/** A faint, fixed starfield. Deterministic so server and client agree. */
function Stars() {
  const stars: string[] = [];
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const a = (0.15 + rnd() * 0.45).toFixed(2);
    stars.push(`${(rnd() * 100).toFixed(2)}cqw ${(rnd() * 100).toFixed(2)}cqh 0 ${rnd() < 0.15 ? 1 : 0.5}px rgba(255,255,255,${a})`);
  }
  return (
    <div className="pointer-events-none absolute inset-0 [container-type:size]">
      <div className="absolute left-0 top-0 h-px w-px rounded-full" style={{ boxShadow: stars.join(",") }} />
    </div>
  );
}
