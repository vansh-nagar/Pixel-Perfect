import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

export type Action = "left" | "right" | "gas" | "brake";
const { clamp, damp } = THREE.MathUtils;
const period = 36;
const cruise = 2.4;

// Metres along the street, lateral displacement and heading relative to the lane.
export class Drive {
  distance = 0;
  speed = cruise;
  lateral = 0;
  heading = 0;
  steering = 0;
  braking = false;
  private stopping = 0;
  update(dt: number, input: Set<Action>, manual: boolean) {
    if (!manual) this.stopping = 0;
    const gas = manual && input.has("gas");
    this.braking = manual && input.has("brake");
    if (!manual) {
      this.speed = damp(this.speed, cruise, 1.8, dt);
    } else if (this.braking) {
      if (this.speed > 0) this.speed = Math.max(0, this.speed - 8 * dt);
      else {
        this.stopping += dt;
        if (this.stopping > 0.38)
          this.speed = Math.max(-3, this.speed - 3.5 * dt);
      }
    } else {
      this.stopping = 0;
      if (gas)
        this.speed = Math.min(
          13.5,
          this.speed + (this.speed < 0 ? 8 : 4.5) * dt,
        );
      else this.speed = damp(this.speed, 0, this.speed < 0 ? 2 : 0.21, dt);
    }
    const turn = Number(input.has("right")) - Number(input.has("left"));
    const lane = manual ? turn * 0.68 : 0;
    const aim = clamp((lane - this.lateral) * 0.74, -0.211, 0.211);
    const grip = Math.min(1, Math.abs(this.speed) / 1.25);
    const yaw = (manual && !turn ? 0 : aim) * Math.sign(this.speed);
    this.steering = damp(this.steering, manual ? turn * 0.33 : yaw, 10, dt);
    this.heading = damp(this.heading, yaw, grip * 7, dt);
    const travel = this.speed * dt;
    this.lateral = clamp(
      this.lateral + travel * Math.sin(this.heading),
      -0.7,
      0.7,
    );
    this.distance += travel * Math.cos(this.heading);
  }
}

function groundMap(shadow: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const pen = c.getContext("2d")!;
  if (shadow) {
    pen.fillStyle = "#010001";
    for (const blur of [19, 9, 4]) {
      pen.filter = "blur(" + blur + "px)";
      pen.beginPath();
      pen.roundRect(60, 36, 136, 184, 34);
      pen.fill();
    }
  } else {
    const g = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.3, "#ffffff80");
    g.addColorStop(1, "#ffffff00");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(c);
}

export async function createScene(canvas: HTMLCanvasElement, path: string) {
  const [{ scene: car }, street, sky] = await Promise.all([
    new GLTFLoader().loadAsync(path + "/911.glb"),
    new THREE.TextureLoader().loadAsync(path + "/street.webp"),
    new HDRLoader().loadAsync(path + "/sanjo.hdr"),
  ]);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  renderer.toneMapping = THREE.AgXToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 48);
  // Keep the 9:16 shot at the original focal scale, revealing more street on desktop.
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = clamp(w / h, 0.4, 2.3);
    const height = Math.max(
      4.81 / ratio,
      6.4,
      8.55 / (1 + 0.34 * Math.max(0, ratio - 0.65)),
    );
    camera.top = height / 2;
    camera.bottom = -camera.top;
    camera.right = (height * ratio) / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    const scale = Math.min(2, window.devicePixelRatio * 1.24);
    const pixels = Math.min(h * scale, (w * scale) / ratio, 1440, 1680 / ratio);
    renderer.setSize(Math.round(pixels * ratio), Math.round(pixels), false);
    renderer.render(scene, camera);
  }
  const target = new THREE.Vector3(0, 1.12, 0);
  const offset = new THREE.Vector3(-8, 6.68, 7);
  camera.position.copy(target).add(offset);
  camera.lookAt(target);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = sky;
  scene.environmentIntensity = 0.92;
  // Orthographic Cycles bake. Its long axis is the projected street direction,
  // so advancing exactly 36 m repeats the block without a cut.
  const normal = offset.clone().normalize();
  const up = new THREE.Vector3(0, 0, -1).projectOnPlane(normal);
  const depth = period * up.length();
  up.normalize();
  const right = new THREE.Vector3().crossVectors(up, normal);
  street.colorSpace = THREE.SRGBColorSpace;
  street.wrapT = THREE.RepeatWrapping;
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(
      (depth * street.image.width) / street.image.height,
      depth,
    ),
    new THREE.MeshBasicMaterial({ map: street, toneMapped: false }),
  );
  backdrop.setRotationFromMatrix(
    new THREE.Matrix4().makeBasis(right, up, normal),
  );
  backdrop.position.copy(target).addScaledVector(normal, -12);
  scene.add(backdrop, car);
  const wheels = ["FL", "FR", "RL", "RR"].map((s) =>
    car.getObjectByName("Wheel" + s)!,
  );
  const brakes = new Set<THREE.MeshStandardMaterial>();
  car.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const material = obj.material as THREE.MeshStandardMaterial;
    if (material.name === "911 Brake") brakes.add(material);
    if (material.name === "911 Smoked glass") {
      material.roughness = 0.136;
      material.envMapIntensity = 1.6;
      material.metalness = 0.12;
    }
  });
  const shadow = groundMap(true),
    glow = groundMap(false);
  function patch(
    x: number,
    z: number,
    w: number,
    h: number,
    color: number,
    strength: number,
    dark = false,
  ) {
    const material = new THREE.MeshBasicMaterial({
      map: dark ? shadow : glow,
      color,
      transparent: true,
      opacity: strength,
      depthWrite: false,
      toneMapped: false,
      blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, 0.007, z);
    car.add(plane);
    return material;
  }
  patch(0, 0, 3.33, 6.12, 0xffffff, 0.96, true);
  const reds: THREE.MeshBasicMaterial[] = [];
  for (const side of [-1, 1]) {
    patch(0.74 * side, -1.13, 0.61, 1.12, 0xffffff, 0.9, true);
    patch(0.75 * side, 1.166, 0.61, 1.12, 0xffffff, 0.9, true);
    patch(side * 0.59, -2.97, 1.47, 2.8, 0xffcf9c, 0.23);
    reds.push(patch(side * 0.58, 2.64, 0.74, 2.3, 0xff2605, 0.37));
    const tail = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xff1800,
        opacity: 0.31,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    tail.scale.set(0.71, 0.41, 1);
    tail.position.set(side * 0.62, 0.61, 2.113);
    car.add(tail);
  }
  const fill = new THREE.HemisphereLight(0xfff4e6, 0x422c3d, 0.33);
  const rim = new THREE.DirectionalLight(0xb7c5ff, 0.32);
  rim.position.set(-3, 6, 4);
  scene.add(fill, rim);
  const shops = [
    [1.7, 0xff9b54, 31],
    [7.1, 0x81baff, 27],
    [11, 0xff6250, 31],
    [16.1, 0xffcd82, 44],
    [22.5, 0xf7603e, 22],
    [26.8, 0xffaf5f, 32],
    [31.3, 0x669fff, 22],
  ].map(([pos, color, power]) => {
    const light = new THREE.PointLight(color, power * 0.72, 8, 2);
    scene.add(light);
    return { light, pos };
  });
  // The long strip softboxes travel past the roof and rear windscreen.
  RectAreaLightUniformsLib.init();
  const strips = [0xffe2b0, 0xb8d8ff, 0xffae7e].map((color, index) => {
    const panel = new THREE.RectAreaLight(color, 0, 2.55, 0.48);
    panel.rotation.order = "YXZ";
    panel.rotation.y = Math.PI / 2;
    panel.rotation.x = -Math.PI / 3.2;
    scene.add(panel);
    return { panel, phase: index * 6 };
  });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const radius = 0.319;
  return {
    draw(d: Drive) {
      const pos = THREE.MathUtils.euclideanModulo(d.distance, period);
      street.offset.y = pos / period - 0.5;
      camera.position.x = offset.x + d.lateral * 0.63;
      car.position.x = d.lateral;
      car.rotation.y = -d.heading;
      for (const [i, w] of wheels.entries())
        w.rotation.set(-d.distance / radius, i < 2 ? -d.steering : 0, 0, "YXZ");
      for (const m of brakes) m.emissiveIntensity = d.braking ? 7 : 2.5;
      for (const m of reds) m.opacity = d.braking ? 0.84 : 0.48;
      for (const { light, pos: shop } of shops) {
        const z =
          THREE.MathUtils.euclideanModulo(pos - shop + period / 2, period) -
          period / 2;
        light.position.set(2.35, 3.25, z);
      }
      for (const { panel, phase } of strips) {
        const z = THREE.MathUtils.euclideanModulo(pos - phase + 9, 18) - 9;
        panel.position.set(1.62, 4, z);
        panel.intensity =
          14 * (1 - THREE.MathUtils.smoothstep(Math.abs(z), 4, 9));
      }
      scene.environmentRotation.y =
        0.5 * Math.sin((pos * 2 * Math.PI) / 12) + 1.12;
      renderer.render(scene, camera);
    },
    dispose() {
      observer.disconnect();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      for (const t of [street, sky, glow, shadow]) t.dispose();
      renderer.dispose();
    },
  };
}
