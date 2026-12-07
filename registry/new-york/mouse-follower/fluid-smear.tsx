"use client";

/**
 * The cursor pushes an invisible fluid across a photo, smearing it along the stroke with a faint spectral fringe on fast swipes.
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";

/*
 * How it works
 * ------------
 * A small GPU fluid simulation stores only velocity, no dye. Each frame the pointer's
 * movement since the last frame is added to the velocity field as a Gaussian push
 * centred on the pointer. The field is made divergence-free (4 Jacobi pressure steps),
 * advected along itself and slowly damped.
 *
 * The final pass samples the photo at uv − velocity, four times along the push with
 * red weighted at the start and blue at the end, so a fast swipe drags the image
 * and splits it into a soft rainbow edge. When the pointer has been still for 600ms
 * the effect switches off and the loop sleeps.
 */

// Every number below is the reference effect's own value.
const SIM_RESOLUTION = 160; // cells on the short side; the long side follows the aspect
const SPLAT_RADIUS = 0.002 * 1.5; // Gaussian width in height-relative uv²
const SPLAT_FORCE = 3000; // pointer delta (fraction of the canvas) → velocity
const PRESSURE_ITERATIONS = 4;
const VELOCITY_DISSIPATION = 3; // per-frame divide by (1 + 3 × 0.016)
const DISPLACEMENT_STRENGTH = 1; // strength 0.3 / 0.3
const CHROMATIC_BOOST = 0.5; // chromaticStrength 0.002 / 0.004
const LEAVE_DECAY = 0.9; // the push keeps fading at the last point after the pointer leaves
const IDLE_MS = 600; // no movement for this long → effect off, loop sleeps

const quadVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

// The curl-strength term of the reference is 0, so this pass is only the pointer push.
const pushFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uVelocity;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform vec2 uPointerDelta;
  uniform float uSplatRadius;
  uniform float uSplatForce;
  varying vec2 vUv;

  void main() {
    vec2 velocity = texture2D(uVelocity, vUv).xy;
    vec2 diff = vUv - uPointer / uResolution;
    diff.x *= uResolution.x / uResolution.y;
    float mask = exp(-dot(diff, diff) / uSplatRadius);
    velocity += (uPointerDelta / uResolution) * mask * uSplatForce;
    gl_FragColor = vec4(clamp(velocity, vec2(-1000.0), vec2(1000.0)), 0.0, 1.0);
  }
`;

const divergenceFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uVelocity;
  uniform vec2 uTexelSize;
  varying vec2 vUv;

  void main() {
    float l = texture2D(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).x;
    float r = texture2D(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).x;
    float t = texture2D(uVelocity, vUv + vec2(0.0, uTexelSize.y)).y;
    float b = texture2D(uVelocity, vUv - vec2(0.0, uTexelSize.y)).y;
    gl_FragColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
  }
`;

const pressureFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;
  uniform vec2 uTexelSize;
  varying vec2 vUv;

  void main() {
    float l = texture2D(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
    float r = texture2D(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
    float t = texture2D(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
    float b = texture2D(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
    float div = texture2D(uDivergence, vUv).x;
    gl_FragColor = vec4((l + r + t + b - div) * 0.25, 0.0, 0.0, 1.0);
  }
`;

const gradientFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uVelocity;
  uniform sampler2D uPressure;
  uniform vec2 uTexelSize;
  varying vec2 vUv;

  void main() {
    float l = texture2D(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
    float r = texture2D(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
    float t = texture2D(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
    float b = texture2D(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
    vec2 velocity = texture2D(uVelocity, vUv).xy - vec2(r - l, t - b);
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

const advectFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uVelocity;
  uniform vec2 uTexelSize;
  uniform float uDissipation;
  varying vec2 vUv;

  void main() {
    vec2 velocity = texture2D(uVelocity, vUv).xy;
    vec2 coord = clamp(vUv - velocity * uTexelSize * 0.016, 0.0, 1.0);
    vec2 advected = texture2D(uVelocity, coord).xy;
    advected /= 1.0 + uDissipation * 0.016;
    gl_FragColor = vec4(advected, 0.0, 1.0);
  }
`;

const displayFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uImage;
  uniform sampler2D uVelocity;
  uniform vec2 uSimSize;
  uniform vec2 uCoverScale;
  uniform float uDisplacementStrength;
  uniform float uChromaticBoost;
  uniform float uEffectEnabled;
  varying vec2 vUv;

  vec3 spectrum(float x) {
    return cos((x - vec3(0.0, 0.5, 1.0)) * vec3(0.6, 1.0, 0.5) * 3.14);
  }

  vec3 photo(vec2 uv) {
    uv = clamp(uv, 0.0, 1.0);
    return texture2D(uImage, (uv - 0.5) * uCoverScale + 0.5).rgb;
  }

  void main() {
    vec2 velocity = texture2D(uVelocity, vUv).xy;
    vec2 displacement = velocity / uSimSize * uDisplacementStrength * uEffectEnabled;
    float magnitude = length(displacement);

    vec3 color = vec3(0.0);
    vec3 weightSum = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float t = float(i) / 3.0;
      vec3 weight = max(vec3(0.0), cos((t - vec3(0.0, 0.5, 1.0)) * 3.14159 * 0.5));
      color += photo(vUv - displacement * 0.3 * (t + 0.3) * magnitude) * weight;
      weightSum += weight;
    }
    color /= max(weightSum, vec3(0.0001));

    vec3 highlight = spectrum(sin(magnitude * 2.0) * 0.4 + 0.6);
    color += highlight * smoothstep(0.2, 0.8, magnitude) * 0.5 * uChromaticBoost * uEffectEnabled;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

function createRT() {
  return new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

export type FluidSmearProps = {
  /** The image the cursor smears. Cover-fitted to the card. */
  image?: string;
  /** Shown before the image loads and when WebGL is unavailable. */
  background?: string;
  className?: string;
};

export default function FluidSmear({
  image = "/mouse-follower/fluid-smear/glass-ribbons.webp",
  background = "#8fcdf2",
  className,
}: FluidSmearProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
    } catch {
      return; // no WebGL: the background colour remains
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const scene = new THREE.Scene();
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(quadGeo);
    quad.frustumCulled = false;
    scene.add(quad);

    // --- Simulation buffers ----------------------------------------------------
    let velocityRead = createRT();
    let velocityWrite = createRT();
    const pushRT = createRT();
    const divergenceRT = createRT();
    let pressureA = createRT();
    let pressureB = createRT();
    const projectedRT = createRT();
    const targets = () => [
      velocityRead, velocityWrite, pushRT, divergenceRT, pressureA, pressureB, projectedRT,
    ];

    const texel = new THREE.Vector2(1, 1);
    const simSize = new THREE.Vector2(SIM_RESOLUTION, SIM_RESOLUTION);
    const resolution = new THREE.Vector2(1, 1);
    const pointer = new THREE.Vector2(-1, -1);
    const pointerDelta = new THREE.Vector2(0, 0);

    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({
        vertexShader: quadVert,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
      });

    const pushMat = pass(pushFrag, {
      uVelocity: { value: null },
      uResolution: { value: resolution },
      uPointer: { value: pointer },
      uPointerDelta: { value: pointerDelta },
      uSplatRadius: { value: SPLAT_RADIUS },
      uSplatForce: { value: SPLAT_FORCE },
    });
    const divergenceMat = pass(divergenceFrag, {
      uVelocity: { value: null },
      uTexelSize: { value: texel },
    });
    const pressureMat = pass(pressureFrag, {
      uPressure: { value: null },
      uDivergence: { value: null },
      uTexelSize: { value: texel },
    });
    const gradientMat = pass(gradientFrag, {
      uVelocity: { value: null },
      uPressure: { value: null },
      uTexelSize: { value: texel },
    });
    const advectMat = pass(advectFrag, {
      uVelocity: { value: null },
      uTexelSize: { value: texel },
      uDissipation: { value: VELOCITY_DISSIPATION },
    });
    const clearMat = pass("void main() { gl_FragColor = vec4(0.0); }", {});

    // --- Photo -------------------------------------------------------------------
    const blank = new THREE.DataTexture(new Uint8Array([143, 205, 242, 255]), 1, 1);
    blank.colorSpace = THREE.SRGBColorSpace;
    blank.needsUpdate = true;
    let photo: THREE.Texture = blank;
    let photoAspect = 1;

    const displayMat = pass(displayFrag, {
      uImage: { value: blank },
      uVelocity: { value: null },
      uSimSize: { value: simSize },
      uCoverScale: { value: new THREE.Vector2(1, 1) },
      uDisplacementStrength: { value: DISPLACEMENT_STRENGTH },
      uChromaticBoost: { value: CHROMATIC_BOOST },
      uEffectEnabled: { value: 1 },
    });

    const updateCover = () => {
      const planeAspect = resolution.x / resolution.y;
      const s = displayMat.uniforms.uCoverScale.value as THREE.Vector2;
      if (planeAspect > photoAspect) s.set(1, photoAspect / planeAspect);
      else s.set(planeAspect / photoAspect, 1);
    };

    new THREE.TextureLoader().load(image, (t) => {
      if (disposed) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      photo = t;
      photoAspect = t.image.width / t.image.height;
      displayMat.uniforms.uImage.value = photo;
      updateCover();
      if (!running) draw();
    });

    const render = (mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => {
      quad.material = mat;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    };

    // --- Layout --------------------------------------------------------------------
    const layout = () => {
      const r = root.getBoundingClientRect();
      const w = Math.max(1, r.width);
      const h = Math.max(1, r.height);
      renderer.setSize(w, h, false);
      resolution.set(w, h);
      const aspect = w / h;
      const sw = aspect > 1 ? Math.round(SIM_RESOLUTION * aspect) : SIM_RESOLUTION;
      const sh = aspect > 1 ? SIM_RESOLUTION : Math.round(SIM_RESOLUTION / aspect);
      if (sw !== simSize.x || sh !== simSize.y || texel.x === 1) {
        simSize.set(sw, sh);
        texel.set(1 / sw, 1 / sh);
        for (const rt of targets()) {
          rt.setSize(sw, sh);
          render(clearMat, rt);
        }
        renderer.setRenderTarget(null);
      }
      updateCover();
    };

    // --- Pointer ---------------------------------------------------------------------
    // Card-relative CSS pixels, y up (GL convention). The push is scale-free, so CSS
    // pixels behave the same as the reference's device pixels.
    const last = new THREE.Vector2(-1, -1);
    const next = new THREE.Vector2(-1, -1);
    let inside = false;
    let hasNext = false;
    let lastMoveAt = -Infinity;

    const onMove = (e: PointerEvent) => {
      // Ghost cursors dispatch on their own card; ignore the ones meant for other cards.
      if (!e.isTrusted && e.target instanceof Node && !e.target.contains(root)) return;
      const r = root.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = r.bottom - e.clientY;
      if (x < 0 || y < 0 || x > r.width || y > r.height) {
        inside = false;
        return;
      }
      if (!inside) last.set(-1, -1); // entering: no jump from where we left
      inside = true;
      next.set(x, y);
      hasNext = true;
      start();
    };
    const onLeave = () => {
      inside = false;
    };
    // A finger lifting ends the stroke; a mouse button release does not.
    const onTouchEnd = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") inside = false;
    };

    // --- Frame -------------------------------------------------------------------------
    const step = () => {
      pushMat.uniforms.uVelocity.value = velocityRead.texture;
      render(pushMat, pushRT);

      divergenceMat.uniforms.uVelocity.value = pushRT.texture;
      render(divergenceMat, divergenceRT);

      render(clearMat, pressureA);
      pressureMat.uniforms.uDivergence.value = divergenceRT.texture;
      for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
        pressureMat.uniforms.uPressure.value = pressureA.texture;
        render(pressureMat, pressureB);
        [pressureA, pressureB] = [pressureB, pressureA];
      }

      gradientMat.uniforms.uVelocity.value = pushRT.texture;
      gradientMat.uniforms.uPressure.value = pressureA.texture;
      render(gradientMat, projectedRT);

      advectMat.uniforms.uVelocity.value = projectedRT.texture;
      render(advectMat, velocityWrite);
      [velocityRead, velocityWrite] = [velocityWrite, velocityRead];
    };

    const draw = () => {
      displayMat.uniforms.uVelocity.value = velocityRead.texture;
      render(displayMat, null);
    };

    const tick = (now: number) => {
      // Pointer delta per frame, exactly as the reference: measured while inside,
      // decaying by 0.9 per frame at the last point once the pointer has left.
      if (inside && hasNext) {
        if (last.x >= 0) pointerDelta.subVectors(next, last);
        else pointerDelta.set(0, 0);
        pointer.copy(next);
        last.copy(next);
        hasNext = false;
      } else if (inside) {
        pointerDelta.set(0, 0);
      } else {
        pointerDelta.multiplyScalar(LEAVE_DECAY);
      }
      if (inside && pointerDelta.lengthSq() > 1) lastMoveAt = now;

      const active = now - lastMoveAt <= IDLE_MS;
      displayMat.uniforms.uEffectEnabled.value = active ? 1 : 0;
      if (active) step();
      draw();

      if (!active) {
        running = false; // still for 600ms: the effect is off, sleep until the next move
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    function start() {
      if (running || !visible || reducedMotion || disposed) return;
      running = true;
      raf = requestAnimationFrame(tick);
    }
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    // Pause while the card is offscreen.
    const io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (!visible) stop();
    });
    io.observe(root);

    const ro = new ResizeObserver(() => {
      layout();
      if (!running) draw();
    });
    ro.observe(root);
    layout();
    draw();

    if (!reducedMotion) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerup", onTouchEnd, { passive: true });
      window.addEventListener("pointercancel", onTouchEnd, { passive: true });
      root.addEventListener("pointerleave", onLeave);
    }

    return () => {
      disposed = true;
      stop();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onTouchEnd);
      window.removeEventListener("pointercancel", onTouchEnd);
      root.removeEventListener("pointerleave", onLeave);
      for (const rt of targets()) rt.dispose();
      for (const m of [pushMat, divergenceMat, pressureMat, gradientMat, advectMat, clearMat, displayMat])
        m.dispose();
      if (photo !== blank) photo.dispose();
      blank.dispose();
      quadGeo.dispose();
      renderer.dispose();
    };
  }, [image]);

  return (
    <div
      ref={rootRef}
      className={["relative h-full w-full overflow-hidden", className]
        .filter(Boolean)
        .join(" ")}
      style={{ background, touchAction: "pan-y" }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />
    </div>
  );
}
