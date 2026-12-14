import * as T from "three";

export const laps = 3;
export const palette = [
  "#ffac19",
  "#298eff",
  "#ef355c",
  "#c7fb30",
  "#895af9",
  "#1de4cb",
  "#ffc313",
];
export const clamp = T.MathUtils.clamp;
const curve = new T.CatmullRomCurve3(
  [
    [0, 0],
    [0, -160],
    [55, -238],
    [170, -250],
    [235, -181],
    [195, -96],
    [271, -34],
    [398, -97],
    [468, -30],
    [431, 104],
    [310, 206],
    [180, 225],
    [132, 139],
    [62, 116],
    [1, 80],
  ].map(([x, z]) => new T.Vector3(x, 0, z)),
  true,
);
curve.arcLengthDivisions = 3000;
export const length = Math.round(curve.getLength());
export const wrap = (s: number) => ((s % length) + length) % length;

// Cache the arc-length parameterization so the cars and road share the same frames.
const samples = Array.from({ length }, (_, i) => curve.getPointAt(i / length));
export function point(distance: number) {
  const s = wrap(distance),
    i = Math.floor(s);
  return samples[i].clone().lerp(samples[(i + 1) % length], s - i);
}
export function direction(s: number) {
  return point(s + 1)
    .sub(point(s - 1))
    .normalize();
}
export function offset(s: number, x: number, y = 0) {
  const tangent = direction(s);
  return point(s).add(new T.Vector3(-tangent.z * x, y, tangent.x * x));
}
export function bend(s: number) {
  const a = direction(s - 5),
    b = direction(s + 5);
  return (a.x * b.z - a.z * b.x) / 10;
}
export const lapTime = (seconds: number) => {
  const ms = Math.floor(seconds * 1000);
  return (
    Math.floor(ms / 60000) +
    ":" +
    String(Math.floor(ms / 1000) % 60).padStart(2, "0") +
    "." +
    String(ms % 1000).padStart(3, "0")
  );
};

export class Race {
  distance = 0;
  speed = 0;
  x = 0;
  steer = 0;
  lateral = 0;
  time = 0;
  countdown = 3;
  impact = 0;
  split = 0;
  lastLap = 0;
  lapStart = 0;
  best = Infinity;
  rivals = palette.map((color, i) => ({
    color,
    distance: 10 + i * 6,
    x: (i % 2 ? 1 : -1) * 2.2,
    speed: 0,
  }));
  get lap() {
    return Math.min(laps, 1 + Math.floor(this.distance / length));
  }
  get place() {
    return 1 + this.rivals.filter((r) => r.distance > this.distance).length;
  }
  get finished() {
    return this.distance >= laps * length;
  }
  update(dt: number, turn: number, gas: boolean, brake: boolean) {
    this.countdown -= dt;
    if (this.countdown > 0 || this.finished) return;
    this.time += dt;
    this.impact = Math.max(0, this.impact - dt);
    this.split = Math.max(0, this.split - dt);
    const grass = Math.abs(this.x) > 6.3;
    const throttle = gas ? 16 * (1 - (this.speed / 84) ** 2) : -5;
    this.speed = clamp(
      this.speed +
        dt * ((brake ? -32 : throttle) - (grass ? this.speed * 0.66 : 0)),
      0,
      84,
    );
    this.steer = T.MathUtils.damp(this.steer, turn, 12, dt);
    // Steering assistance follows the road tangent. Carrying speed into bends
    // still pushes the car wide, especially on the two tight hairpins.
    const slip = bend(this.distance) * this.speed ** 2 * 0.058;
    const recovery = grass
      ? Math.sign(this.x) * Math.min(3, this.speed * 0.2)
      : 0;
    const desired =
      this.steer * Math.min(14, this.speed * 0.62) - slip - recovery;
    this.lateral = T.MathUtils.damp(this.lateral, desired, 8, dt);
    this.x += this.lateral * dt;
    if (Math.abs(this.x) > 8) {
      this.x = Math.sign(this.x) * 7.65;
      this.lateral = 0;
      if (!this.impact) {
        this.speed *= 0.7;
        this.impact = 0.6;
      }
    }
    const oldLap = Math.floor(this.distance / length);
    this.distance += this.speed * dt;
    for (const [i, rival] of this.rivals.entries()) {
      const curveAhead = Math.max(
        Math.abs(bend(rival.distance + 24)),
        Math.abs(bend(rival.distance + 58)),
      );
      const target = clamp(61 + i * 2.6 - curveAhead * 850, 34 + i, 78);
      rival.speed = clamp(
        target,
        rival.speed - 21 * dt,
        rival.speed + (10 + i * 0.5) * dt,
      );
      rival.distance += rival.speed * dt;
      const lane =
        (i % 2 ? 1 : -1) * 2.25 + Math.sin(rival.distance * 0.016 + i) * 0.95;
      rival.x = T.MathUtils.damp(rival.x, lane, 2, dt);
      const delta =
        wrap(rival.distance - this.distance + length / 2) - length / 2;
      const gap = this.x - rival.x;
      if (Math.abs(delta) < 4.25 && Math.abs(gap) < 2.05) {
        if (!this.impact) {
          this.speed *= 0.77;
          this.impact = 0.35;
        }
        const side = gap >= 0 ? 1 : -1;
        const separation = 2.08 - Math.abs(gap);
        this.x += side * separation * 0.58;
        rival.x -= side * separation * 0.42;
        this.lateral = 0;
      }
    }
    if (Math.floor(this.distance / length) > oldLap) {
      this.lastLap = this.time - this.lapStart;
      this.best = Math.min(this.best, this.lastLap);
      this.lapStart = this.time;
      this.split = 2.3;
    }
  }
}
