import * as T from "three";
import { bend, direction, length, offset, palette, type Race } from "./circuit";

type Vec = T.Vector3;
const up = new T.Vector3(0, 1, 0);
const black = "#151526",
  white = "#fff5da",
  red = "#fb3944";
export function randomSource(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// Bake the small pixel-scale details into one static mesh per section.
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  quad(a: Vec, b: Vec, c: Vec, d: Vec, color: string, shade = 1) {
    const base = this.positions.length / 3;
    const rgb = new T.Color(color).multiplyScalar(shade);
    for (const v of [a, b, c, d]) {
      this.positions.push(v.x, v.y, v.z);
      this.colors.push(rgb.r, rgb.g, rgb.b);
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  box(
    center: Vec,
    width: number,
    height: number,
    depth: number,
    color: string,
    forward = new T.Vector3(0, 0, -1),
  ) {
    const right = new T.Vector3(-forward.z, 0, forward.x);
    const corners = [-1, 1].flatMap((y) =>
      [-1, 1].flatMap((z) =>
        [-1, 1].map((x) =>
          center
            .clone()
            .addScaledVector(right, width * x * 0.5)
            .addScaledVector(up, height * y * 0.5)
            .addScaledVector(forward, depth * z * 0.5),
        ),
      ),
    );
    const [a, b, c, d, e, f, g, h] = corners;
    this.quad(a, b, f, e, color, 0.76);
    this.quad(c, d, h, g, color, 0.55);
    this.quad(a, c, g, e, color, 0.42);
    this.quad(b, d, h, f, color, 0.86);
    this.quad(e, f, h, g, color, 1.18);
    this.quad(a, b, d, c, color, 0.32);
  }
  mesh() {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(this.positions, 3),
    );
    geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.indices);
    return new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
  }
}

function car(color: string, index: number) {
  const batch = new Batch();
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) {
    batch.box(new T.Vector3(x, y, z), w, h, d, c);
  }
  block(0, 0.025, 0, 2.18, 0.02, 4.6, "#342f41");
  block(0, 0.23, 0, 1.42, 0.26, 3.65, black);
  block(0, 0.45, 0, 0.85, 0.44, 3.45, color);
  block(0, 0.61, 0.69, 0.55, 0.44, 1.7, color);
  block(0, 0.84, 0.34, 0.34, 0.38, 0.6, black);
  block(0, 1.07, 0.35, 0.27, 0.06, 0.22, "#fbef64");
  block(0, 0.8, -0.39, 0.36, 0.32, 0.38, white);
  block(0, 0.81, -0.56, 0.38, 0.12, 0.14, black);
  block(0, 0.33, -1.87, 0.43, 0.3, 0.85, color);
  block(0, 0.16, -2.07, 1.97, 0.12, 0.37, color);
  block(0, 0.62, 1.8, 0.13, 0.74, 0.16, black);
  block(0, 0.85, 1.88, 1.84, 0.27, 0.32, color);
  block(0, 1.01, 1.88, 1.88, 0.07, 0.36, black);
  block(0, 0.39, 1.86, 0.86, 0.18, 0.46, black);
  block(0, 0.24, 2.02, 1.18, 0.09, 0.24, "#19192a");
  for (let i = -2; i <= 2; i++)
    block(i * 0.22, 0.16, 2.11, 0.045, 0.17, 0.15, "#343146");
  block(0, 0.77, 2.053, 1.65, 0.04, 0.018, "#383849");
  block(0, 0.95, 2.054, 1.65, 0.025, 0.02, white);
  block(0, 0.43, 2.11, 0.17, 0.12, 0.04, "#ff3a21");
  for (const side of [-1, 1]) {
    block(side * 0.9, 0.86, 1.86, 0.08, 0.44, 0.5, black);
    block(side * 0.54, 0.41, 0.18, 0.55, 0.31, 1.52, color);
    block(side * 0.58, 0.53, 0.18, 0.54, 0.065, 1.54, white);
    for (const z of [-1.4, 1.38]) {
      block(side * 0.66, 0.31, z, 0.66, 0.09, 0.25, black);
      const tire = new T.CylinderGeometry(0.39, 0.39, z > 0 ? 0.43 : 0.35, 14);
      tire.rotateZ(Math.PI / 2);
      tire.translate(side * 0.86, 0.39, z);
      const position = tire.getAttribute("position");
      const normal = tire.getAttribute("normal");
      const start = batch.positions.length / 3;
      for (let i = 0; i < position.count; i++) {
        batch.positions.push(
          position.getX(i),
          position.getY(i),
          position.getZ(i),
        );
        const shade = new T.Color(
          normal.getY(i) > 0.65 ? "#383348" : "#12121e",
        );
        batch.colors.push(shade.r, shade.g, shade.b);
      }
      for (const n of tire.index!.array) batch.indices.push(start + n);
      tire.dispose();
      block(side * 1.075, 0.39, z, 0.025, 0.25, 0.25, "#837992");
    }
  }
  // Racing stripes across the rear wing.
  for (let i = 0; i < 2 + (index % 3); i++)
    block(-0.64 + i * 0.14, 0.86, 2.046, 0.08, 0.19, 0.015, white);
  return batch.mesh();
}

export function createWorld(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene();
  scene.fog = new T.Fog("#ffac83", 64, 309);
  const camera = new T.PerspectiveCamera(62, 1, 0.08, 325);
  const random = randomSource(503);
  const pick = (colors: string[]) =>
    colors[Math.floor(random() * colors.length)];
  const turf = ["#75834a", "#838b47", "#a5974e", "#6b824a"];
  const trees = ["#293747", "#344449", "#354e48", "#454e45"];
  const crowd = [
    "#fb614d",
    "#e0b37b",
    "#f4daa6",
    "#426aaa",
    "#ef9c32",
    "#342940",
    "#946486",
    "#ffe8c6",
  ];
  const count = Math.ceil(length / 3);
  const step = length / count;
  for (let start = 0; start < count; start += 24) {
    const batch = new Batch();
    for (let i = start; i < Math.min(count, start + 24); i++) {
      const s = i * step,
        end = (i + 1) * step;
      const f = direction(s + step / 2);
      const box = (
        x: number,
        y: number,
        w: number,
        h: number,
        d: number,
        color: string,
      ) => batch.box(offset(s + step / 2, x, y), w, h, d, color, f);
      function stripe(
        x: number,
        w: number,
        y: number,
        color: string,
        from = s,
        to = end,
      ) {
        batch.quad(
          offset(from, x, y),
          offset(from, x + w, y),
          offset(to, x + w, y),
          offset(to, x, y),
          color,
        );
      }
      const lake = s > 570 && s < 1090;
      stripe(-10.5, 21, -0.1, pick(turf));
      if (lake) {
        for (const side of [-1, 1]) {
          stripe(
            side < 0 ? -85 : 10,
            75,
            -0.6,
            pick(["#597ba1", "#6185a5", "#6586a8"]),
          );
          for (let j = 0; j < 10; j++) {
            const x = side * (11 + random() * 58);
            stripe(
              x,
              0.5 + random() * 4,
              -0.55,
              pick(["#ffba86", "#cfa19b", "#97a6bd"]),
              s,
              s + 0.45,
            );
          }
        }
      } else {
        stripe(-32, 22, -0.12, pick(turf));
        stripe(10, 22, -0.12, pick(turf));
      }
      stripe(-6.5, 13, 0, i % 2 ? "#686379" : "#645f73");
      for (let n = 0; n < 17; n++) {
        const t = s + random() * 2.6;
        stripe(
          random() * 12 - 6,
          0.035 + random() * 0.09,
          0.007,
          pick(["#797183", "#564f68"]),
          t,
          t + 0.24,
        );
      }
      for (const side of [-1, 1]) {
        const left = (center: number, w: number) => center * side - w / 2;
        stripe(left(6.36, 0.16), 0.16, 0.014, white);
        stripe(left(6.86, 0.8), 0.8, 0.008, i % 2 ? white : red);
        stripe(left(7.96, 1.4), 1.4, -0.02, "#bc875d");
        stripe(left(8.52, 0.4), 0.4, 0.01, "#704c57");
        const rail = Math.floor(i / 5) % 2 ? "#f95349" : "#eee0c9";
        const wall = lake ? 0.46 : 0.94;
        batch.quad(
          offset(s, side * 8.7, -0.15),
          offset(end, side * 8.7, -0.15),
          offset(end, side * 8.7, wall),
          offset(s, side * 8.7, wall),
          rail,
        );
        stripe(left(8.8, 0.35), 0.35, wall + 0.01, white);
        if (!lake && i % 2 === 0)
          box(side * 8.95, 1.64, 0.1, 2, 0.1, "#443c54");
        if (!lake) {
          for (const y of [1.38, 2.46])
            batch.quad(
              offset(s, side * 8.95, y),
              offset(end, side * 8.95, y),
              offset(end, side * 8.95, y + 0.055),
              offset(s, side * 8.95, y + 0.055),
              "#524861",
            );
        }
        if (s < 110 || s > length - 20) {
          if (side === -1) {
            for (let row = 0; row < 7; row++) {
              const y = 1.3 + row * 0.74;
              box(-11 - row * 1.1, y, 1.4, 1.2, 3.16, "#544157");
              for (let seat = 0; seat < 5; seat++) {
                const head = offset(
                  s + seat * 0.59,
                  -11 - row * 1.1,
                  y + 1.09 + random() * 0.38,
                );
                batch.box(head, 0.4, 0.85, 0.42, pick(crowd), f);
                batch.box(
                  head.addScaledVector(up, 0.52),
                  0.34,
                  0.32,
                  0.33,
                  pick(crowd),
                  f,
                );
              }
            }
            box(-14, 9.4, 10, 0.42, 3.14, "#382c49");
            box(-9.2, 9.32, 0.26, 0.59, 3.14, "#f37257");
            if (i % 3 === 0) box(-16, 4.75, 0.32, 9.5, 0.3, "#191b30");
          } else {
            box(15, 3.05, 8, 6.1, 3.4, "#d39375");
            for (const y of [1.6, 4.6]) {
              box(10.87, y, 0.4, 1.6, 2.72, "#3d3a5a");
              box(10.62, y + 0.58, 0.08, 0.16, 2.5, "#ad7384");
              box(10.94, y + 1.22, 1.75, 0.26, 3.28, white);
            }
            if (i % 2 === 0) {
              box(12, 7.24, 0.08, 2.8, 0.08, black);
              box(12.84, 8.15, 1.76, 0.91, 0.09, pick(crowd));
            }
          }
        } else if (!lake && i % 2 === 0) {
          for (let j = 0; j < 3; j++) {
            const x = side * (12 + random() * 17),
              h = 3 + random() * 10;
            box(x, h * 0.25, 0.55, h * 0.55, 0.55, "#473347");
            const color = pick(trees);
            for (let k = 0; k < 4; k++) {
              const w = (4 - k) * h * 0.126;
              box(x, h * (0.46 + k * 0.17), w, h * 0.21, w, color);
            }
          }
        }
        if (i % 16 === 2 && !lake) {
          box(side * 9.8, 5.4, 0.2, 11, 0.2, "#312a46");
          box(side * 9.8, 11, 3.6, 1.64, 0.16, black);
          for (let j = 0; j < 6; j++)
            for (let k = 0; k < 3; k++)
              box(
                side * 9.8 - 1.46 + j * 0.58,
                10.5 + k * 0.5,
                0.46,
                0.37,
                0.24,
                "#fff8c5",
              );
        }
        const turn = bend(s);
        if (
          Math.abs(turn) > 0.011 &&
          Math.sign(turn) === -side &&
          i % 3 === 0
        ) {
          box(side * 9, 1.93, 1.9, 1.95, 0.25, black);
          for (let j = -3; j <= 3; j++) {
            batch.box(
              offset(
                s + step / 2 - 0.16,
                side * (8.65 + Math.abs(j) * 0.24),
                1.93 + j * 0.22,
              ),
              0.46,
              0.25,
              0.07,
              "#ffde41",
              f,
            );
          }
        }
      }
    }
    scene.add(batch.mesh());
  }
  const grid = new Batch();
  for (let i = 1; i <= 7; i++) {
    const s = i * 6 + 4,
      x = i % 2 ? -2.2 : 2.2;
    grid.box(offset(s, x, 0.024), 3, 0.015, 0.16, white, direction(s));
    for (const side of [-1, 1])
      grid.box(
        offset(s - 0.65, x + side * 1.44, 0.024),
        0.12,
        0.015,
        1.3,
        white,
        direction(s),
      );
  }
  for (let i = 0; i < 32; i++)
    for (let row = 0; row < 2; row++)
      grid.box(
        offset(-0.55 + row * 0.4, (i - 15.5) * 0.4, 0.023),
        0.405,
        0.014,
        0.405,
        (i + row) % 2 ? black : white,
        direction(0),
      );
  scene.add(grid.mesh());
  const cars = palette.map(car);
  scene.add(...cars);
  const gantry = new T.Group();
  gantry.position.copy(offset(40, 0));
  gantry.rotation.y = Math.atan2(-direction(40).x, -direction(40).z);
  const arch = new Batch();
  for (const side of [-1, 1]) {
    arch.box(new T.Vector3(side * 8.1, 3, 0), 0.5, 6, 0.5, black);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++)
        arch.box(
          new T.Vector3(side * (5 + i * 0.67), 5.9 + j * 0.67, 0),
          0.68,
          0.68,
          0.7,
          (i + j) % 2 ? black : white,
        );
  }
  arch.box(new T.Vector3(0, 6.57, 0), 9.4, 2.04, 0.65, black);
  arch.box(new T.Vector3(0, 5.47, 0), 16.8, 0.18, 0.7, red);
  gantry.add(arch.mesh());
  const lights = Array.from({ length: 5 }, (_, i) => {
    const lamp = new T.Mesh(
      new T.CircleGeometry(0.59, 12),
      new T.MeshBasicMaterial({ color: red }),
    );
    lamp.position.set((i - 2) * 1.72, 6.55, 0.35);
    gantry.add(lamp);
    return lamp;
  });
  scene.add(gantry);
  return {
    resize(w: number, h: number) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = T.MathUtils.radToDeg(
        2 * Math.atan(Math.max(0.525, 0.77 / camera.aspect)),
      );
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[9] = -0.12;
    },
    render(race: Race, ready: boolean) {
      const s = race.distance;
      const tangent = direction(s);
      const shake = race.impact * 0.085 * Math.sin(race.time * 115);
      camera.position.copy(offset(s, race.x, 1.12 + shake));
      const aim = tangent.clone().multiplyScalar(8).add(camera.position);
      aim.addScaledVector(
        new T.Vector3(-tangent.z, 0, tangent.x),
        race.steer * 0.62,
      );
      camera.lookAt(aim);
      for (const [i, car] of cars.entries()) {
        const rival = race.rivals[i],
          f = direction(rival.distance);
        car.position.copy(offset(rival.distance, rival.x));
        car.rotation.y = Math.atan2(-f.x, -f.z);
      }
      lights.forEach((lamp, i) =>
        lamp.material.color.set(
          ready
            ? "#ff3724"
            : race.countdown > 0
              ? i < Math.ceil(((3 - race.countdown) * 5) / 3)
                ? "#ff3420"
                : "#442337"
              : "#69ff77",
        ),
      );
      renderer.render(scene, camera);
      return Math.atan2(tangent.x, -tangent.z) + race.steer * 0.077;
    },
    dispose() {
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
