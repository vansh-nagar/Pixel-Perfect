import { lapTime, length, point, wrap, type Race } from "./circuit";
import { randomSource } from "./world";

type Pen = CanvasRenderingContext2D;
const ink = "#0d0e20",
  cream = "#fff6db",
  gold = "#ffcc37";
const glyphs: Record<string, string> = {
  A: "0e11111f111111",
  B: "1e11111e11111e",
  C: "0f10101010100f",
  D: "1e11111111111e",
  E: "1f10101e10101f",
  F: "1f10101e101010",
  G: "0f10101711110f",
  H: "1111111f111111",
  I: "1f04040404041f",
  J: "0702020212120c",
  K: "11121418141211",
  L: "1010101010101f",
  M: "111b1515111111",
  N: "11191513111111",
  O: "0e11111111110e",
  P: "1e11111e101010",
  Q: "0e11111115120d",
  R: "1e11111e141211",
  S: "0f10100e01011e",
  T: "1f040404040404",
  U: "1111111111110e",
  V: "11111111110a04",
  W: "11111115151b11",
  X: "11110a040a1111",
  Y: "11110a04040404",
  Z: "1f01020408101f",
  "0": "0e11131519110e",
  "1": "040c040404040e",
  "2": "1e01010e10101f",
  "3": "1e01010e01011e",
  "4": "02060a121f0202",
  "5": "1f10101e01011e",
  "6": "0e10101e11110e",
  "7": "1f010204080808",
  "8": "0e11110e11110e",
  "9": "0e11110f01010e",
  ":": "00040400040400",
  ".": "00000000000606",
  "/": "01010204081010",
  "-": "0000001f000000",
  " ": "00000000000000",
};
export function print(
  c: Pen,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: "left" | "center" | "right" = "center",
) {
  const width = (text.length * 6 - 1) * size;
  const start = Math.round(
    x - (align === "left" ? 0 : align === "center" ? width / 2 : width),
  );
  c.fillStyle = color;
  for (let i = 0; i < text.length; i++) {
    const rows = glyphs[text[i]] ?? glyphs[" "];
    for (let row = 0; row < 7; row++) {
      const bits = parseInt(rows.slice(row * 2, row * 2 + 2), 16);
      for (let col = 0; col < 5; col++)
        if (bits & (16 >> col))
          c.fillRect(
            start + (i * 6 + col) * size,
            Math.round(y) + row * size,
            size,
            size,
          );
    }
  }
}
function rect(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function polygon(c: Pen, fill: string, ...coords: number[]) {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.closePath();
  c.fill();
}
export function panorama(w: number, h: number) {
  const sky = document.createElement("canvas");
  const horizon = Math.ceil(h * 0.44);
  sky.height = h;
  sky.width = Math.round(Math.max(w, h * 1.47) * 3.45);
  const width = sky.width;
  const c = sky.getContext("2d")!;
  const random = randomSource(81);
  const gradient = c.createLinearGradient(0, 0, 0, horizon);
  for (const [stop, color] of [
    [0, "#333080"],
    [0.22, "#854b9f"],
    [0.47, "#ed677d"],
    [0.72, "#ff995f"],
    [1, "#ffdc87"],
  ] as const)
    gradient.addColorStop(stop, color);
  c.fillStyle = gradient;
  c.fillRect(0, 0, width, h);
  const sunX = Math.round(width / 2 + w * 0.072),
    sunY = Math.round(horizon * 0.72),
    radius = Math.round(horizon * 0.186);
  const glow = c.createRadialGradient(
    sunX,
    sunY,
    radius * 0.5,
    sunX,
    sunY,
    radius * 3,
  );
  glow.addColorStop(0, "#ffec81a8");
  glow.addColorStop(1, "#ff9c4500");
  c.fillStyle = glow;
  c.fillRect(0, 0, width, horizon);
  for (let y = -radius; y <= radius; y++) {
    const dx = Math.round(Math.sqrt(radius ** 2 - y ** 2));
    if (y > radius * 0.25 && y % 5 === 0) continue;
    rect(c, sunX - dx, sunY + y, 2 * dx, 1, y < 0 ? "#fffad0" : "#ffde83");
  }
  for (let i = 0; i < width / 5; i++) {
    const x = random() * width,
      y = random() * horizon * 0.9,
      span = 6 + random() * 67;
    if (Math.abs(sunX - x) < radius * 2 && Math.abs(sunY - y) < radius)
      continue;
    const color = y < horizon * 0.45 ? "#ff989641" : "#ffe68a65";
    for (let k = 0; k < 4; k++)
      rect(c, x + k * 6, y + k * 2, span * random(), 1 + random() * 2, color);
  }
  for (let layer = 0; layer < 3; layer++) {
    let noise = 0;
    for (let x = 0; x < width; x++) {
      noise = noise * 0.95 + (random() - 0.5) * 2.2;
      const a = (x / width) * Math.PI * 2;
      const y =
        horizon *
          (0.83 +
            layer * 0.078 +
            0.052 * Math.sin(a * 17 + layer) +
            0.064 * Math.cos(a * 9 - layer) +
            0.036 * Math.sin(a * 43 + layer)) +
        noise;
      const color = ["#b96077", "#784b79", "#473863"][layer];
      rect(c, x, y, 1, horizon, color);
      if (layer === 2 && random() > 0.82) {
        const height = 3 + random() * 14;
        rect(c, x, y - height, 5, height + 3, color);
        if (random() > 0.45) rect(c, x + 1, y - height + 2, 1, 1, "#ffbb79");
      }
    }
  }
  return sky;
}

export function background(c: Pen, sky: HTMLCanvasElement, yaw: number) {
  const { width: w, height: h } = c.canvas;
  const x = Math.round((sky.width - w) / 2 + (yaw / (2 * Math.PI)) * sky.width);
  c.drawImage(sky, -x, 0);
  if (x < 0) c.drawImage(sky, -sky.width - x, 0);
  if (x + w > sky.width) c.drawImage(sky, sky.width - x, 0);
  rect(c, 0, h * 0.44, w, h, "#956850");
}

export function logo(c: Pen) {
  const { width: w, height: h } = c.canvas;
  const size = Math.max(3, Math.floor(Math.min(w / 104, h / 52)));
  c.save();
  c.translate(Math.round(w / 2), Math.round(h * 0.078));
  c.transform(1, 0, -0.26, 1, 0, 0);
  const edge = 30 * size;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const span = (8 - i * 1.6) * size;
      rect(
        c,
        side === 1 ? edge + size : -edge - size - span,
        i * size * 2 + size,
        span,
        size * 1.32,
        ["#fff6bb", "#ffbf30", "#ff5821"][i],
      );
    }
  }
  const label = "SLIPSTREAM";
  for (let y = 1; y >= 0; y--) {
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1])
        print(c, label, dx * 2, y * size + dy * 2, size, ink);
  }
  print(c, label, 0, Math.round(size * 0.64), size, "#f34230");
  print(c, label, 0, 0, size, cream);
  c.save();
  c.beginPath();
  c.rect(-edge, size * 4, edge * 2, size * 3);
  c.clip();
  print(c, label, 0, 0, size, "#ffcd56");
  c.restore();
  c.restore();
}

function wheel(c: Pen, race: Race) {
  const speed = Math.round(race.speed * 3.6);
  const gear =
    speed === 0 ? "N" : String(Math.min(8, 1 + Math.floor(speed / 39)));
  const rpm = speed === 0 ? 0 : Math.min(16, 3 + Math.floor((speed % 39) / 3));
  c.save();
  c.translate(0, 96);
  c.rotate(race.steer * 0.24);
  polygon(
    c,
    ink,
    -72,
    -10,
    -58,
    -26,
    -31,
    -26,
    -27,
    -33,
    27,
    -33,
    31,
    -26,
    58,
    -26,
    72,
    -10,
    68,
    26,
    42,
    42,
    -42,
    42,
    -68,
    26,
  );
  rect(c, -32, -29, 64, 57, "#333349");
  rect(c, -30, -27, 60, 54, "#161629");
  rect(c, -25, -16, 50, 31, "#020815");
  rect(c, -24, -15, 48, 1, "#5b657e");
  for (let i = 0; i < 16; i++)
    rect(
      c,
      -24 + i * 3,
      -24,
      2,
      4,
      i < rpm
        ? i < 7
          ? "#72ff9b"
          : i < 12
            ? "#ffb726"
            : "#ff4343"
        : "#42405a",
    );
  print(c, String(speed).padStart(3, "0"), -6, -11, 2, "#a5fff6");
  rect(c, 13, -11, 9, 13, "#a3ffdf");
  print(c, gear, 17, -8, 1, ink);
  print(c, "KM/H", 0, 6, 1, "#7486ad");
  for (const side of [1, -1]) {
    c.save();
    c.scale(side, 1);
    rect(c, 34, -20, 20, 42, "#29283d");
    for (let j = 0; j < 3; j++) {
      const y = -17 + j * 11;
      rect(c, 36, y, 8, 8, ink);
      rect(c, 37, y + 1, 6, 5, ["#fa3d49", "#48baff", "#ffdb50"][j]);
      rect(c, 38, y + 1, 4, 1, cream);
    }
    // Gauntlet, thumb and reflective seams.
    polygon(
      c,
      ink,
      50,
      -12,
      57,
      -25,
      73,
      -21,
      85,
      -9,
      91,
      11,
      117,
      40,
      57,
      42,
      47,
      14,
    );
    polygon(
      c,
      "#9e1635",
      53,
      -12,
      58,
      -22,
      72,
      -19,
      83,
      -8,
      89,
      13,
      113,
      40,
      61,
      40,
      49,
      14,
    );
    polygon(
      c,
      "#ff3931",
      55,
      -12,
      60,
      -21,
      72,
      -17,
      81,
      -7,
      84,
      9,
      64,
      20,
      53,
      10,
    );
    polygon(c, "#ff8360", 57, -12, 61, -19, 71, -16, 79, -8, 64, -12);
    polygon(c, cream, 61, 19, 85, 7, 89, 15, 67, 27);
    polygon(c, "#e8c5ac", 66, 27, 89, 15, 91, 18, 68, 30);
    polygon(c, "#c72331", 48, -11, 54, -13, 64, -1, 59, 10, 50, 5);
    polygon(c, "#ff5943", 48, -10, 54, -12, 60, -4, 55, 1, 48, -4);
    rect(c, 65, -6, 9, 3, cream);
    rect(c, 68, -9, 3, 10, cream);
    c.restore();
  }
  c.restore();
}

export function cockpit(c: Pen, race: Race, touch: boolean) {
  const { width: w, height: h } = c.canvas;
  const scale = Math.min(w / 361, h / (touch ? 306 : 268));
  c.save();
  const lift = touch && h > w ? Math.round(h * 0.115) : 0;
  if (lift) rect(c, 0, h - lift - 1, w, lift + 1, ink);
  c.translate(Math.round(w / 2), Math.round(h - 118 * scale) - lift);
  c.scale(scale, scale);
  const edge = Math.ceil(w / (2 * scale)) + 1;
  for (const side of [1, -1]) {
    c.save();
    c.scale(side, 1);
    // Wishbones and front slicks.
    for (const [y, dy] of [
      [47, 17],
      [76, -12],
      [64, -28],
    ]) {
      polygon(c, ink, 18, y, 144, y + dy, 144, y + dy + 7, 18, y + 10);
      polygon(c, "#61566a", 18, y, 144, y + dy, 144, y + dy + 2, 18, y + 2);
    }
    c.save();
    c.translate(139, 45);
    c.transform(1, 0, -side * race.steer * 0.12, 1, 0, 0);
    polygon(
      c,
      ink,
      -29,
      -28,
      -23,
      -38,
      -14,
      -42,
      18,
      -42,
      27,
      -36,
      34,
      -14,
      37,
      36,
      29,
      46,
      -26,
      41,
      -32,
      7,
    );
    polygon(
      c,
      "#252231",
      -26,
      -27,
      -20,
      -36,
      -13,
      -40,
      17,
      -40,
      25,
      -34,
      30,
      -14,
      30,
      6,
      -27,
      3,
    );
    polygon(
      c,
      "#474051",
      -22,
      -33,
      -14,
      -40,
      17,
      -40,
      24,
      -34,
      26,
      -27,
      -24,
      -27,
    );
    rect(c, -15, -40, 30, 2, "#bf7980");
    for (let x = -20; x <= 20; x += 10) {
      rect(c, x, -36, 2, 35, "#171727");
      for (let j = 0; j < 6; j++)
        rect(
          c,
          x + 3,
          -35 + ((j * 6 + race.distance * 8) % 36),
          4,
          1,
          "#60556369",
        );
    }
    polygon(c, "#da3640", -27, -26, -22, -33, -26, -15, -26, 21, -29, 9);
    c.restore();
    // Mirror glass catches a sliver of track and evening sky.
    polygon(c, ink, 50, 83, 94, 41, 103, 41, 69, 86);
    polygon(c, "#af1532", 74, 20, 120, 17, 127, 24, 124, 44, 77, 47, 70, 39);
    rect(c, 76, 20, 43, 2, "#ff7750");
    rect(c, 77, 23, 44, 19, ink);
    rect(c, 79, 25, 40, 14, "#ff926d");
    rect(c, 79, 31, 40, 8, "#494160");
    polygon(c, "#837686", 81, 39, 95, 31, 102, 31, 115, 39);
    polygon(c, cream, 109, 39, 101, 32, 103, 32, 114, 39);
    for (const rival of race.rivals) {
      const gap = wrap(race.distance - rival.distance);
      const relativeX = (rival.x - race.x) * side;
      if (gap < 1 || gap > 45 || relativeX < -0.3) continue;
      const x = 99 + Math.min(13, (relativeX * 30) / gap);
      const y = 31 + 20 / (gap + 3);
      const width = Math.max(3, Math.round(66 / (gap + 4)));
      rect(c, x - width / 2, y, width, Math.ceil(width * 0.38), ink);
      rect(
        c,
        x - width / 2 + 1,
        y,
        width - 2,
        Math.ceil(width * 0.22),
        rival.color,
      );
    }
    // Sidepods, pinstripes and the raised cockpit rim.
    polygon(c, "#790f2e", 0, 118, 0, 26, 29, 33, 69, 66, edge, 100, edge, 121);
    polygon(c, "#ee252b", 20, 38, 61, 61, edge, 93, edge, 118, 91, 94);
    polygon(c, "#ff6851", 70, 67, edge, 92, edge, 99, 106, 80);
    polygon(c, cream, 88, 80, edge, 107, edge, 114, 112, 92);
    polygon(c, ink, 31, 48, 74, 68, 139, 118, 14, 118);
    polygon(c, "#383043", 34, 52, 70, 69, 119, 113, 91, 101);
    c.restore();
  }
  polygon(c, "#8b142c", -42, 68, -16, 24, 16, 24, 42, 68);
  polygon(c, "#ff3730", -36, 60, -14, 24, 14, 24, 36, 60);
  polygon(c, cream, -16, 57, -7, 24, 7, 24, 16, 57);
  print(c, "7", 0, 32, 1, ink);
  polygon(c, ink, -74, 82, -43, 55, 43, 55, 74, 82);
  rect(c, -40, 55, 80, 2, "#51495c");
  wheel(c, race);
  c.restore();
}

const mapLine = Array.from({ length: 180 }, (_, i) =>
  point((i / 180) * length),
);
export function hud(c: Pen, race: Race) {
  const { width: w, height: h } = c.canvas;
  const large = w >= 440 ? 2 : 1;
  function text(
    value: string,
    x: number,
    y: number,
    size: number,
    color: string,
    align: "left" | "right" | "center",
  ) {
    print(c, value, x + 1, y + 1, size, ink, align);
    print(c, value, x, y, size, color, align);
  }
  text("P" + race.place + "/8", 12, 11, large, cream, "left");
  text("LAP " + race.lap + "/3", 12, 17 + large * 7, 1, gold, "left");
  text(lapTime(race.time - race.lapStart), w / 2, 11, large, cream, "center");
  if (race.best < Infinity)
    text(
      "BEST " + lapTime(race.best),
      w / 2,
      17 + large * 7,
      1,
      gold,
      "center",
    );
  const scale = Math.min(0.78, w / 630);
  c.save();
  c.translate(12, 35 + large * 7);
  c.scale(scale, scale);
  const mapX = (x: number) => x * 0.145,
    mapY = (z: number) => (z + 250) * 0.145;
  c.beginPath();
  for (const p of mapLine) c.lineTo(mapX(p.x), mapY(p.z));
  c.closePath();
  c.lineJoin = "round";
  c.lineWidth = 5;
  c.strokeStyle = "#15152e99";
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = "#fff4dbde";
  c.stroke();
  for (const car of [...race.rivals, race]) {
    const p = point(wrap(car.distance)),
      x = mapX(p.x),
      y = mapY(p.z);
    const player = car === race,
      r = player ? 3 : 2;
    rect(c, x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2, ink);
    rect(c, x - r, y - r, r * 2, r * 2, player ? gold : "#ff5656");
  }
  c.restore();
  if (race.countdown > -0.65) {
    const count = race.countdown > 0 ? String(Math.ceil(race.countdown)) : "GO";
    text(count, w / 2, h * 0.21, large * 3, gold, "center");
  } else if (race.split > 0)
    text("LAP " + lapTime(race.lastLap), w / 2, h * 0.22, 1, gold, "center");
  if (race.impact > 0.24) {
    c.strokeStyle = "#ff432c88";
    c.lineWidth = 5;
    c.strokeRect(0, 0, w, h);
  }
}
