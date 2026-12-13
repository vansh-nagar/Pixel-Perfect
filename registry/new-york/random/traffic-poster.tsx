/** A 3D traffic poster with four interactive neon signals. Drag to rotate, tap to toggle each light, and scroll after focusing to zoom. */
"use client";
import { useEffect, useRef } from "react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export default function TrafficPoster() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current!;
    const canvas = host.querySelector("canvas")!;

    const renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-340, 340, 454, -454, 1, 3000);
    camera.position.z = 1500;
    const pmrem = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.035);
    scene.environment = env.texture;
    room.dispose();
    pmrem.dispose();
    scene.environmentIntensity = 1.3;
    const pi = Math.PI;
    function place<O extends T.Object3D>(
      parent: T.Object3D,
      object: O,
      x = 0,
      y = 0,
      z = 0,
    ) {
      parent.add(object);
      object.position.set(x, y, z);
      return object;
    }
    const group = (p: T.Object3D, ...v: number[]) =>
      place(p, new T.Group(), ...v);
    const mesh = (
      p: T.Object3D,
      g: T.BufferGeometry,
      m: T.Material,
      ...v: number[]
    ) => place(p, new T.Mesh(g, m), ...v);
    const metal = (
      color: number,
      roughness = 0.3,
      metalness = 0.78,
      options = {},
    ) =>
      new T.MeshStandardMaterial({ color, roughness, metalness, ...options });
    const paint = (color: number, options = {}) =>
      new T.MeshBasicMaterial({ color, ...options });
    const box = (
      p: T.Object3D,
      w: number,
      h: number,
      d: number,
      r: number,
      m: T.Material,
      ...v: number[]
    ) => mesh(p, new RoundedBoxGeometry(w, h, d, 4, r), m, ...v);
    const cylinder = (
      p: T.Object3D,
      r: number,
      h: number,
      m: T.Material,
      ...v: number[]
    ) => mesh(p, new T.CylinderGeometry(r, r, h, 80), m, ...v);
    function disk(
      p: T.Object3D,
      r: number,
      h: number,
      m: T.Material,
      ...v: number[]
    ) {
      const o = cylinder(p, r, h, m, ...v);
      o.rotation.x = pi / 2;
      return o;
    }
    const ring = (
      p: T.Object3D,
      r: number,
      t: number,
      m: T.Material,
      ...v: number[]
    ) => mesh(p, new T.TorusGeometry(r, t, 12, 96), m, ...v);
    const silver = metal(0xb0bdd3, 0.26, 0.85),
      steel = metal(0x59667f),
      black = metal(0x171928, 0.27, 0.62),
      rubber = metal(0x111221, 0.54, 0.3);
    const root = group(scene);
    place(scene, new T.DirectionalLight(0xfff2e8, 2.5), -320, 500, 480);
    place(scene, new T.DirectionalLight(0x94bcff, 3.2), 350, 50, -200);
    place(scene, new T.DirectionalLight(0xefbbff, 1.6), -350, -500, 10);
    function texture(
      draw: (c: CanvasRenderingContext2D, s: number) => void,
      size = 512,
    ) {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      draw(c.getContext("2d")!, size);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 8;
      return map;
    }
    const stripe = texture((c, s) => {
      c.fillStyle = "#131626";
      c.fillRect(0, 0, s, s);
      c.fillStyle = "#ffb600";
      for (let i = -2; i <= 6; i++) {
        c.beginPath();
        c.moveTo(0, i * 128);
        c.lineTo(s, i * 128 - 256);
        c.lineTo(s, i * 128 - 192);
        c.lineTo(0, i * 128 + 64);
        c.fill();
      }
    });
    stripe.wrapT = T.RepeatWrapping;
    stripe.repeat.y = 4800 / 225;
    cylinder(root, 42, 4800, metal(0xffffff, 0.31, 0.39, { map: stripe }));
    cylinder(root, 43, 542, steel, 0, 11);
    for (const y of [389, 278, 188, 116, 37, -47, -115, -191, -268]) {
      cylinder(root, 45, 11, silver, 0, y);
      cylinder(root, 44, 3, black, 0, y - 6);
      if (y < 380) disk(root, 6, 8, silver, y % 2 ? 22 : -22, y, 39);
    }
    const haloMap = texture((c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      for (const [k, a] of [
        [0, 1],
        [0.33, 0.62],
        [0.57, 0.21],
        [0.8, 0.05],
        [1, 0],
      ])
        g.addColorStop(k, "rgba(255,255,255," + a + ")");
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    }, 128);
    function halo(
      p: T.Object3D,
      color: number,
      size: number,
      x: number,
      y: number,
      z: number,
      opacity: number,
    ) {
      const sprite = place(
        p,
        new T.Sprite(
          new T.SpriteMaterial({
            map: haloMap,
            color,
            transparent: true,
            opacity,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        ),
        x,
        y,
        z,
      );
      sprite.scale.set(size, size, 1);
      return sprite;
    }
    const reflection = texture((c, s) => {
      const g = c.createLinearGradient(0, 0, s * 0.4, s);
      g.addColorStop(0, "#ffffffaa");
      g.addColorStop(0.45, "#ffffff06");
      g.addColorStop(0.46, "#ffffff00");
      g.addColorStop(0.78, "#ffffff00");
      g.addColorStop(1, "#9ccfff87");
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });
    type Signal = {
      face: T.MeshStandardMaterial;
      neon: T.MeshBasicMaterial;
      tinted: T.MeshStandardMaterial;
      bloom: T.Sprite;
      spill: T.PointLight;
      on: boolean;
      type: string;
      parts: T.MeshBasicMaterial[];
      value?: number;
    };
    const lights: Signal[] = [];
    function signal(side: number, y: number, color: number, type: string) {
      const pivot = group(root, side * 79, y, 0);
      pivot.rotation.y = side * 0.55;
      const tinted = metal(color, 0.29, 0.35, {
        emissive: color,
        emissiveIntensity: 0.48,
      });
      const neon = paint(0xfff8dc);
      const hood = metal(0x232530, 0.23, 0.75, { side: T.DoubleSide });
      const face = metal(color, 0.18, 0.19, {
        emissive: color,
        emissiveIntensity: 0.74,
      });
      const bloom = halo(pivot, color, 245, 0, 0, 103, 0.43);
      const spill = place(
        pivot,
        new T.PointLight(color, 11500, 205, 2),
        0,
        0,
        71,
      );
      const info: Signal = {
        face,
        neon,
        tinted,
        bloom,
        spill,
        on: type !== "clover",
        type,
        parts: [],
      };
      lights.push(info);
      for (const sign of [-1, 1]) {
        cylinder(root, 12, 26, black, side * 79, y + sign * 82);
        box(root, 93, 14, 20, 6, steel, side * 53, y + sign * 91, 0);
        cylinder(root, 13, 6, silver, side * 79, y + sign * 86);
      }
      box(pivot, 156, 161, 57, 27, black);
      box(pivot, 152, 157, 56, 25, steel, 0, 0, 5);
      box(pivot, 150, 155, 54, 24, black, 0, 0, 9);
      box(pivot, 144, 149, 49, 21, metal(0x41404e, 0.32, 0.65), 0, 0, 14);
      for (const x of [-60, 60])
        for (const yy of [-61, 61]) {
          disk(pivot, 5, 4, black, x, yy, 39);
          disk(pivot, 3.7, 4, silver, x, yy, 41);
          box(pivot, 5, 1, 1, 0.3, black, x, yy, 43).rotation.z = 0.65;
        }
      disk(pivot, 69, 20, rubber, 0, 0, 44);
      ring(pivot, 65, 5, hood, 0, 0, 53);
      disk(pivot, 61, 10, tinted, 0, 0, 56);
      const lens = mesh(
        pivot,
        new T.SphereGeometry(59, 64, 32),
        face,
        0,
        0,
        59,
      );
      lens.scale.z = 0.19;
      ring(pivot, 58, 2.2, tinted, 0, 0, 63);
      const glass = paint(0xffffff, {
        map: reflection,
        transparent: true,
        depthWrite: false,
      });
      mesh(pivot, new T.CircleGeometry(58, 96), glass, 0, 0, 80);
      // The visor projects farther over the top of the lens.
      const points = [],
        indices = [],
        rim = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i * pi) / 48,
          x = Math.cos(a),
          y = Math.sin(a),
          z = 84 + 28 * y;
        points.push(67 * x, 67 * y, 47, 69 * x, 69 * y, z);
        rim.push(new T.Vector3(69 * x, 69 * y, z));
        const k = i * 2;
        if (i) indices.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
      }
      const shell = new T.BufferGeometry();
      shell.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      shell.setIndex(indices);
      shell.computeVertexNormals();
      mesh(pivot, shell, hood);
      mesh(
        pivot,
        new T.TubeGeometry(new T.CatmullRomCurve3(rim), 96, 1.5, 8),
        hood,
      );
      function tube(coords: number[][], r = 2.8, closed = false) {
        const path = new T.CatmullRomCurve3(
          coords.map(([x, y]) => new T.Vector3(x, y, 73)),
          closed,
        );
        mesh(
          pivot,
          new T.TubeGeometry(path, 96, r + 2, 10, closed),
          tinted,
          0,
          0,
          -3.4,
        );
        mesh(pivot, new T.TubeGeometry(path, 96, r, 10, closed), neon);
      }
      if (type === "heart") {
        tube(
          [
            [0, 21],
            [-18, 37],
            [-35, 33],
            [-44, 15],
            [-38, -6],
            [0, -41],
            [38, -6],
            [44, 15],
            [35, 33],
            [18, 37],
          ],
          2.7,
          true,
        );
      } else if (type === "smile") {
        for (const x of [-15, 15])
          mesh(
            pivot,
            new T.SphereGeometry(1, 24, 16),
            neon,
            x,
            14,
            74,
          ).scale.set(5.5, 14, 5);
        tube(
          [
            [-35, -7],
            [-28, -23],
            [-15, -33],
            [0, -36],
            [15, -33],
            [28, -23],
            [35, -7],
          ],
          3.6,
        );
        for (const x of [-35, 35])
          mesh(pivot, new T.SphereGeometry(5), neon, x, -7, 73);
      } else if (type === "clover") {
        const pts = [];
        for (let i = 0; i < 3; i++) {
          const a = (i * 2 * pi) / 3;
          for (const [x, y] of [
            [-9, 6],
            [-23, 29],
            [-19, 44],
            [-9, 46],
            [0, 38],
            [9, 46],
            [19, 44],
            [23, 29],
            [9, 6],
          ]) {
            pts.push([
              x * Math.cos(a) + y * Math.sin(a),
              y * Math.cos(a) - x * Math.sin(a),
            ]);
          }
        }
        tube(pts, 2, true);
        tube(
          [
            [0, -10],
            [3, -27],
            [2, -47],
          ],
          2.5,
        );
      } else {
        const map = texture((c, s) => {
          const colors = [
            "#9d05ea",
            "#ef24e3",
            "#ff8a9f",
            "#ffe871",
            "#56ee94",
            "#16e4ff",
            "#3e66ff",
            "#8632ff",
          ];
          colors.forEach((v, i) => {
            c.fillStyle = v;
            c.fillRect(0, (i * s) / 8, s, s / 8);
            c.fillStyle = "#ffffff77";
            c.fillRect(0, (i * s) / 8, s, 3);
          });
        });
        const spectrum = paint(0xffffff, { map });
        mesh(pivot, new T.CircleGeometry(57, 80), spectrum, 0, 0, 71);
        info.parts.push(spectrum);
      }
      pivot.traverse((o) => {
        if (o instanceof T.Mesh) o.userData.signal = info;
      });
    }
    signal(1, 225, 0xff1813, "heart");
    signal(-1, 78, 0xff7000, "smile");
    signal(1, -7, 0x00945b, "clover");
    signal(-1, -152, 0xad22ff, "rainbow");
    function sticker(
      x: number,
      y: number,
      size: number,
      angle: number,
      draw: (c: CanvasRenderingContext2D) => void,
    ) {
      const map = texture((c) => {
        c.scale(5.12, 5.12);
        draw(c);
      }, 512);
      const g = group(root, 0, y, 0);
      g.rotation.y = x;
      mesh(
        g,
        new T.PlaneGeometry(size, size),
        paint(0xffffff, { map, alphaTest: 0.25 }),
        0,
        0,
        47,
      ).rotation.z = angle;
    }
    function check(c: CanvasRenderingContext2D) {
      c.fillStyle = "white";
      c.fillRect(0, 0, 100, 100);
      c.fillStyle = "#091024";
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 6; j++)
          if ((i + j) % 2) c.fillRect(5 + i * 15, 5 + j * 15, 15, 15);
    }
    sticker(0.32, -226, 61, -0.04, check);
    sticker(0.78, -153, 52, 0.2, (c) => {
      c.beginPath();
      c.arc(50, 50, 49, 0, 2 * pi);
      c.clip();
      check(c);
      c.strokeStyle = "#1582c9";
      c.lineWidth = 12;
      c.stroke();
      c.fillStyle = "#1582c9";
      c.beginPath();
      c.arc(50, 50, 24, 0, pi * 2);
      c.fill();
    });
    for (const [x, y, s, a, emoji] of [
      [-0.6, 253, 44, 0.25, "⭐"],
      [0.55, 95, 36, -0.3, "🐱"],
      [-0.48, -293, 54, -0.5, "🌈"],
      [-0.78, 170, 53, 0.25, "➡️"],
    ] as const) {
      sticker(x, y, s, a, (c) => {
        c.font = "80px Apple Color Emoji, sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(emoji, 50, 53);
      });
    }
    function toggle(light: Signal) {
      light.on = !light.on;
      requestFrame();
    }
    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(h / 908, w / 680);
      camera.left = -(camera.right = w / (2 * scale));
      camera.bottom = -(camera.top = h / (2 * scale));
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(w, h, false);
      requestFrame();
    }
    const ray = new T.Raycaster();
    let drag: {
        x: number;
        y: number;
        yaw: number;
        tilt: number;
        moved?: boolean;
      } | null = null,
      yaw = 0,
      tilt = 0,
      zoom = 1,
      pending = false,
      frameId = 0;
    function requestFrame() {
      if (!pending) {
        pending = true;
        frameId = requestAnimationFrame(frame);
      }
    }
    function frame() {
      pending = false;
      let moving = false;
      function ease(value: number, target: number) {
        if (Math.abs(value - target) < 0.0005) return target;
        moving = true;
        return T.MathUtils.lerp(value, target, 0.19);
      }
      root.rotation.y = ease(root.rotation.y, yaw);
      root.rotation.x = ease(root.rotation.x, tilt);
      camera.zoom = ease(camera.zoom, zoom);
      camera.updateProjectionMatrix();
      for (const l of lights) {
        const v = (l.value = ease(l.value ?? (l.on ? 1 : 0), l.on ? 1 : 0));
        l.spill.intensity = 4600 * v;
        l.bloom.material.opacity = 0.32 * v;
        l.face.emissiveIntensity = 0.74 * v;
        l.tinted.emissiveIntensity = 0.32 * v;
        l.tinted.color.copy(l.tinted.emissive).multiplyScalar(0.19 + 0.81 * v);
        l.face.color.copy(l.face.emissive).multiplyScalar(0.08 + 0.92 * v);
        l.neon.color
          .set(l.type === "clover" ? 0xbbffdc : 0xfff8dc)
          .multiplyScalar(0.22 + 0.78 * v);
        l.parts.forEach((m) => m.color.setScalar(0.03 + 0.97 * v));
      }
      renderer.render(scene, camera);
      if (moving) requestFrame();
    }
    function reset() {
      yaw = Math.round(root.rotation.y / (pi * 2)) * pi * 2;
      tilt = 0;
      zoom = 1;
      requestFrame();
    }
    const button = host.querySelector<HTMLButtonElement>(".reset")!;
    button.onclick = reset;
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, yaw, tilt };
    };
    canvas.onpointermove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      yaw = drag.yaw + dx * 0.009;
      tilt = T.MathUtils.clamp(drag.tilt + dy * 0.003, -0.38, 0.38);
      host.querySelector<HTMLElement>(".hint")!.style.opacity = "0";
      requestFrame();
    };
    canvas.onpointerup = (e) => {
      if (drag && !drag.moved) {
        const rect = canvas.getBoundingClientRect();
        ray.setFromCamera(
          new T.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            1 - ((e.clientY - rect.top) / rect.height) * 2,
          ),
          camera,
        );
        const hit = ray
          .intersectObject(root)
          .find((h) => h.object instanceof T.Mesh);
        if (hit?.object.userData.signal) toggle(hit.object.userData.signal);
      }
      drag = null;
    };
    canvas.onpointercancel = () => (drag = null);
    canvas.onwheel = (e) => {
      if (document.activeElement !== canvas) return;
      e.preventDefault();
      zoom = T.MathUtils.clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.8, 1.8);
      requestFrame();
    };
    canvas.onkeydown = (e) => {
      if (e.key === "Escape") reset();
      if (e.key === "ArrowLeft") yaw -= 0.25;
      if (e.key === "ArrowRight") yaw += 0.25;
      if (/^[1-4]$/.test(e.key)) toggle(lights[+e.key - 1]);
      requestFrame();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameId);
      button.onclick = null;
      canvas.onpointerdown =
        canvas.onpointerup =
        canvas.onpointermove =
        canvas.onpointercancel =
          null;
      canvas.onkeydown = canvas.onwheel = null;
      const materials = new Set<
        T.MeshStandardMaterial | T.MeshBasicMaterial | T.SpriteMaterial
      >();
      root.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
          if (obj instanceof T.Mesh) obj.geometry.dispose();
          materials.add(obj.material);
        }
      });
      materials.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      env.dispose();
      renderer.dispose();
    };
  }, []);
  return (
    <div
      ref={ref}
      className="traffic-poster"
      style={{
        containerType: "size",
        width: "100%",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <style>{`@scope (.traffic-poster) { h1,b{font-weight: bold}
*{box-sizing:border-box}
.signal-art{color:#090a12;background:radial-gradient(ellipse at 52% 64%,#faf4ff,transparent 68%),linear-gradient(145deg,#b6c2d9,#e4e4f0 65%,#cfd8f3);font-family:Arial,sans-serif}
 .signal-art{height:100%;position:relative;isolation:isolate;--u:min(.14706cqw,.11013cqh);font-size:calc(11 * var(--u));font-weight:500;line-height:1;text-transform:uppercase}
 .signal-art:after{content:"";position:absolute;inset:0;pointer-events:none;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath filter='url(%23n)' opacity='.10' d='M0 0h160v160H0z'/%3E%3C/svg%3E");mix-blend-mode:multiply}
canvas{width:100%;height:100%;position:absolute;inset:0;touch-action:none;cursor:grab}
canvas:active{cursor:grabbing}
header,footer,section{position:absolute;left:3%;right:3%;display:flex;justify-content:space-between;pointer-events:none}
header{top:5.7%}footer{bottom:2.4%;align-items:center}
.side{width:37%;display:flex;justify-content:space-between;align-items:center}
b{font-size:1.87em;line-height:1.13;letter-spacing:-.045em}
.logo,.title{font-family:Impact,'Arial Narrow',sans-serif;font-weight:800;transform:scaleX(.72);transform-origin:left}
.logo{font-size:3.5em;letter-spacing:-.055em;line-height:.87}
small{display:block;font-size:.27em;letter-spacing:-.03em;text-transform:lowercase}
.title{font-size:2em;letter-spacing:-.04em;line-height:1.02}
button{appearance:none;background:transparent;color:inherit;border:0;padding:0;cursor:pointer;pointer-events:auto;font:inherit}
button:hover{transform:scale(1.1)}
.reset{width:3.65em;aspect-ratio:1;border:solid .29em;border-radius:50%}
svg{width:100%;height:100%}
.top{top:20.8%;align-items:center;font-size:.9em}.top b{white-space:nowrap}.top .side{width:39%}
.seal{display:grid;place-content:center;width:3.75em;height:3.75em;border-radius:50%;background:#090a12;color:white;text-align:center;line-height:.88;font-size:1.05em;font-weight:900}
.badges{display:flex;gap:1.2em;align-items:center}
.mid{top:54%}.lower{top:64.5%;text-align:right}
h1{margin:0;text-align:left;font-size:3.65em;line-height:1.1}
.lower b{display:block;font-size:3.5em;margin-top:.24em}
footer span{font-size:.9em}footer b{letter-spacing:.11em}
.hint{position:absolute;bottom:8%;left:3%;pointer-events:none;letter-spacing:.08em;font-size:max(9px, .9em);transition:opacity .5s}
@container(max-aspect-ratio: 3/5){.top .side b,.badges .seal+div,footer span{display:none}.mid{top:53%}.lower{top:61%}.side{width:36%}.hint{bottom:6%;font-size:8px}}
}`}</style>
      <div className="signal-art">
        <canvas
          aria-label="3D traffic lights. Drag to rotate. Tap any light to switch it on or off."
          tabIndex={0}
        ></canvas>
        <header>
          <div className="side">
            <div className="logo">
              CHOR<small>ruby designer</small>
            </div>
            <b>
              同一路口
              <br />
              不同答案
            </b>
          </div>
          <div className="side">
            <div className="title">
              Same　 &amp;
              <br />
              Different
            </div>
            <button
              type="button"
              className="reset"
              aria-label="Reset view"
              title="Reset view"
            >
              <svg
                viewBox="0 0 40 40"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
              >
                <path d="M20 5V33M7 20Q20 22 20 33Q20 22 33 20" />
              </svg>
            </button>
          </div>
        </header>
        <section className="top">
          <div className="side">
            <span>
              Meaning
              <br />
              evaporates beyond
              <br />
              the lines
            </span>
            <b>
              十字路口
              <br />
              閃爍的紅綠燈
            </b>
          </div>
          <div className="badges">
            <div className="seal">
              DES
              <br />
              IGN
            </div>
            <div style={{ textAlign: "center" }}>
              Seasons Beer
              <br />◉<br />
              Est. 2026
            </div>
          </div>
        </section>
        <section className="mid">
          <b>就</b>
          <b>像　 自由</b>
        </section>
        <section className="lower">
          <h1>
            從來
            <br />
            不肯
          </h1>
          <div>
            The great stage of
            <br />
            the United States, Canada
            <br />
            and Mexico<b>停留</b>
          </div>
        </section>
        <footer>
          <div className="side">
            <b>靈 感</b>
            <span>
              Inspiration
              <br />
              comes from life
            </span>
            <b>來源於</b>
          </div>
          <div className="side">
            <span>
              Inspiration
              <br />
              comes from life
            </span>
            <b>生 活</b>
          </div>
        </footer>
        <div className="hint">
          ↔ Drag to spin
          <br />
          <br />● Tap lights
        </div>
      </div>
    </div>
  );
}
