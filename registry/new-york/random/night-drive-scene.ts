import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

export type Action = "left" | "right" | "gas" | "brake" | "boost";
const { clamp, damp, lerp } = THREE.MathUtils;
const period = 36;
const cruise = 2.4;
// There is no top speed. Past this one (m/s) the street smears instead of
// strobing, and the car changes lanes no faster than it does here.
const brisk = 13.5;

// Metres along the street, lateral displacement and heading relative to the lane.
export class Drive {
  distance = 0;
  speed = cruise;
  lateral = 0;
  heading = 0;
  steering = 0;
  braking = false;
  /** How far the boost has kicked in, 0 to 1. */
  boost = 0;
  /** A speed to reach and hold (m/s), until the driver touches a pedal. */
  target: number | null = null;
  private stopping = 0;
  update(dt: number, input: Set<Action>, manual: boolean) {
    if (!manual) this.stopping = 0;
    const gas = manual && input.has("gas");
    this.braking = manual && input.has("brake");
    const boosting = manual && input.has("boost") && !this.braking;
    this.boost = damp(this.boost, boosting ? 1 : 0, boosting ? 9 : 5, dt);
    if (!manual || gas || boosting || this.braking) this.target = null;
    if (!manual) {
      this.speed = damp(this.speed, cruise, 1.8, dt);
    } else if (this.braking) {
      if (this.speed > 0) {
        const force = Math.max(8, this.speed * 0.6);
        this.speed = Math.max(0, this.speed - force * dt);
      } else {
        this.stopping += dt;
        if (this.stopping > 0.38)
          this.speed = Math.max(-3, this.speed - 3.5 * dt);
      }
    } else {
      this.stopping = 0;
      if (boosting) this.speed += 30 * dt;
      else if (gas) this.speed += (this.speed < 0 ? 8 : 4.5) * dt;
      else if (this.target !== null)
        this.speed = damp(this.speed, this.target, 1.8, dt);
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
      this.lateral + Math.min(travel, brisk * dt) * Math.sin(this.heading),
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

// A jet that is white-blue at the pipe and burns out to orange.
function flameMap() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const pen = c.getContext("2d")!;
  const heat = pen.createLinearGradient(0, 0, 0, 256);
  heat.addColorStop(0, "#e8f2ff");
  heat.addColorStop(0.16, "#7fa6ff");
  heat.addColorStop(0.38, "#ff9a3c");
  heat.addColorStop(1, "#ff3c0000");
  pen.fillStyle = heat;
  pen.filter = "blur(5px)";
  pen.beginPath();
  pen.moveTo(24, 10);
  pen.bezierCurveTo(4, 80, 22, 150, 32, 240);
  pen.bezierCurveTo(42, 150, 60, 80, 40, 10);
  pen.fill();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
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
  const asphalt = new THREE.MeshBasicMaterial({
    map: street,
    toneMapped: false,
  });
  // Motion blur along the street, as a fraction of the 36 m loop.
  const smear = { value: 0 };
  asphalt.onBeforeCompile = (shader) => {
    shader.uniforms.smear = smear;
    shader.fragmentShader =
      "uniform float smear;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `if (smear > 0.0) {
          vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
          float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          vec3 sum = vec3(0.0);
          for (int i = 0; i < 24; i++) {
            float along = (float(i) + grain) / 24.0 - 0.5;
            sum += textureGrad(map, vMapUv + vec2(0.0, along * smear), dx, dy).rgb;
          }
          diffuseColor.rgb *= sum / 24.0;
        } else {
          #include <map_fragment>
        }`,
      );
  };
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(
      (depth * street.image.width) / street.image.height,
      depth,
    ),
    asphalt,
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
  let chrome: THREE.Material | undefined, black: THREE.Material | undefined;
  car.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const material = obj.material as THREE.MeshStandardMaterial;
    if (material.name === "911 Brake") brakes.add(material);
    if (material.name === "911 Chrome") chrome = material;
    if (material.name === "911 Black") black = material;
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
  // The model has a single tailpipe on the left; give it a twin on the right.
  const pipe = new THREE.Vector3(0.565, 0.159, 2.184);
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.053, 0.053, 0.243, 32, 1, true),
    chrome,
  );
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.047, 32), black);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(pipe.x, pipe.y, pipe.z - 0.1215);
  bore.position.set(pipe.x, pipe.y, pipe.z - 0.012);
  car.add(tube, bore);
  const jet = flameMap();
  const fire = new THREE.MeshBasicMaterial({
    map: jet,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  // Each flame is two crossed planes, so it has body from the camera's angle.
  const flames = [-1, 1].map((side) => {
    const flame = new THREE.Group();
    flame.position.set(side * pipe.x, pipe.y, pipe.z - 0.02);
    for (const roll of [0, Math.PI / 2]) {
      const plane = new THREE.PlaneGeometry(0.3, 1);
      plane
        .translate(0, -0.5, 0)
        .rotateX(-Math.PI / 2)
        .rotateZ(roll);
      flame.add(new THREE.Mesh(plane, fire));
    }
    car.add(flame);
    return flame;
  });
  const scorch = patch(0, 3, 2.6, 2.6, 0xff8a3a, 0);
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
      const rush = 0.3 * d.boost * clamp(d.speed / brisk, 0, 1);
      const blur = Math.max(0, d.speed - brisk) / 60 + rush;
      smear.value = Math.min(1, blur / period);
      // Passing lights settle into a steady glow before they can flicker.
      const steady = THREE.MathUtils.smoothstep(blur, 0.2, 2);
      camera.position.x = offset.x + d.lateral * 0.63;
      car.position.x = d.lateral;
      // Boost throws the car up the road and lights the exhaust.
      car.position.z = -0.55 * d.boost;
      const now = performance.now();
      const flicker = 0.85 + 0.15 * Math.sin(now * 0.071);
      for (const [i, flame] of flames.entries()) {
        const lick = 1 + 0.18 * Math.sin(now * (0.053 + i * 0.018) + i * 2);
        flame.visible = d.boost > 0.02;
        flame.scale.set(d.boost, d.boost, d.boost * lick);
      }
      scorch.opacity = 0.5 * d.boost * flicker;
      car.rotation.y = -d.heading;
      for (const [i, w] of wheels.entries())
        w.rotation.set(-d.distance / radius, i < 2 ? -d.steering : 0, 0, "YXZ");
      for (const m of brakes) m.emissiveIntensity = d.braking ? 7 : 2.5;
      for (const m of reds) m.opacity = d.braking ? 0.84 : 0.48;
      for (const { light, pos: shop } of shops) {
        const z =
          THREE.MathUtils.euclideanModulo(pos - shop + period / 2, period) -
          period / 2;
        const rest = shop > period / 2 ? period - shop : -shop;
        light.position.set(2.35, 3.25, lerp(z, rest, steady));
      }
      for (const { panel, phase } of strips) {
        const z = THREE.MathUtils.euclideanModulo(pos - phase + 9, 18) - 9;
        const rest = phase - 6;
        const at = lerp(z, rest, steady);
        panel.position.set(1.62, 4, at);
        panel.intensity =
          14 * (1 - THREE.MathUtils.smoothstep(Math.abs(at), 4, 9));
      }
      scene.environmentRotation.y =
        0.5 * (1 - steady) * Math.sin((pos * 2 * Math.PI) / 12) + 1.12;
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
      for (const t of [street, sky, glow, shadow, jet]) t.dispose();
      renderer.dispose();
    },
  };
}
