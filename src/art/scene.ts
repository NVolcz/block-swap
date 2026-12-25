import { createRandom, type Random } from "../game/random.ts";
import { fillCircle, fillRect, type PixelContext } from "./pixels.ts";

export type Scenery = {
  sky: readonly string[];
  orb: string;
  stars: string | undefined;
  cloud: { light: string; shade: string };
  hills: readonly { top: string; body: string; shade: string }[];
  flowers: readonly string[];
};

export const DAY: Scenery = {
  sky: ["#3f8cf0", "#5aa8f8", "#7cc4fc", "#a6dcff", "#d4f1ff"],
  orb: "#fff6b8",
  stars: undefined,
  cloud: { light: "#ffffff", shade: "#c3dcfa" },
  hills: [
    { top: "#a4e4c0", body: "#74cca4", shade: "#5ab694" },
    { top: "#a0ea70", body: "#64c84c", shade: "#48ac44" },
    { top: "#7ada48", body: "#38a83c", shade: "#248c38" },
  ],
  flowers: ["#ff78b8", "#ffffff", "#ffd84a", "#ff6a6a", "#d8a0ff"],
};

export const NIGHT: Scenery = {
  sky: ["#10104a", "#17185e", "#212474", "#2e3488", "#40469a"],
  orb: "#8c92d8",
  stars: "#7f8ad8",
  cloud: { light: "#454da4", shade: "#343b8c" },
  hills: [
    { top: "#333c8e", body: "#28307c", shade: "#222a70" },
    { top: "#28387c", body: "#1c2a68", shade: "#17235c" },
    { top: "#1e3468", body: "#142454", shade: "#101d48" },
  ],
  flowers: ["#4d56ac", "#3e6aa8", "#6a56b0"],
};

export const DUSK: Scenery = {
  sky: ["#35103e", "#4a164c", "#601e58", "#782a60", "#903a68"],
  orb: "#d88890",
  stars: "#b06a98",
  cloud: { light: "#94446c", shade: "#762f5e" },
  hills: [
    { top: "#742c5e", body: "#602250", shade: "#541c48" },
    { top: "#621f50", body: "#4c1842", shade: "#42143a" },
    { top: "#541a44", body: "#3a1034", shade: "#300c2c" },
  ],
  flowers: ["#a04a78", "#b05c5c", "#8c4aa0"],
};

/** Ordered dithering thresholds, the way 16-bit games blended colors. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

export function drawScene(
  context: PixelContext,
  scenery: Scenery,
  width: number,
  height: number,
): void {
  const random = createRandom(7);
  drawSky(context, scenery, width, height);
  if (scenery.stars) {
    for (let i = 0; i < (width * height) / 260; i++) {
      const x = random(width);
      const y = random(Math.round(height * 0.6));
      fillRect(context, scenery.stars, x, y, 1, 1);
      if (i % 6 === 0) {
        fillRect(context, scenery.stars, x - 1, y, 3, 1);
        fillRect(context, scenery.stars, x, y - 1, 1, 3);
      }
    }
  }
  fillCircle(
    context,
    scenery.orb,
    Math.round(width * 0.78),
    Math.round(height * 0.16),
    10,
  );
  for (let x = 0, i = 0; x < width + 20; x += 34 + random(26), i++) {
    const y = height * (0.12 + (i % 3) * 0.15) + random(10);
    drawCloud(context, scenery, x, Math.round(y), random);
  }
  for (const [i, hill] of scenery.hills.entries()) {
    const base = Math.round(height * (0.68 + i * 0.1));
    drawHill(context, hill, width, height, base, 7 - i * 2, i * 2.1);
  }
  drawFlowers(context, scenery, width, height, random);
}

function drawSky(
  context: PixelContext,
  { sky }: Scenery,
  width: number,
  height: number,
): void {
  const horizon = height * 0.75;
  for (let y = 0; y < height; y++) {
    const position = Math.min(y / horizon, 1) * (sky.length - 1);
    const band = Math.min(Math.floor(position), sky.length - 2);
    fillRect(context, sky[band]!, 0, y, width, 1);
    context.fillStyle = sky[band + 1]!;
    for (const [column, threshold] of BAYER[
      (y % 4) as 0 | 1 | 2 | 3
    ].entries()) {
      if (position - band > (threshold + 0.5) / 16) {
        for (let x = column; x < width; x += 4) {
          context.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

function drawCloud(
  context: PixelContext,
  { cloud }: Scenery,
  x: number,
  y: number,
  random: Random,
): void {
  const puffs = [
    { dx: -9, dy: 1, radius: 4 },
    { dx: -2, dy: -3, radius: 6 + random(3) },
    { dx: 7, dy: -1, radius: 5 },
    { dx: 13, dy: 2, radius: 3 },
  ];
  for (const { dx, dy, radius } of puffs) {
    fillCircle(context, cloud.shade, x + dx, y + dy + 2, radius);
  }
  for (const { dx, dy, radius } of puffs) {
    fillCircle(context, cloud.light, x + dx, y + dy, radius);
  }
}

function drawHill(
  context: PixelContext,
  hill: Scenery["hills"][number],
  width: number,
  height: number,
  base: number,
  swell: number,
  phase: number,
): void {
  for (let x = 0; x < width; x++) {
    const top = Math.round(
      base +
        swell * Math.sin(x / 21 + phase) +
        swell * 0.5 * Math.sin(x / 9 + phase * 2),
    );
    fillRect(context, hill.body, x, top, 1, height - top);
    fillRect(context, hill.top, x, top, 1, 2 + (x % 2));
    context.fillStyle = hill.shade;
    for (let y = top + 8; y < height; y++) {
      // Sparse tufts near the crest that fill in further down.
      if ((x * 7 + y * 13) % 29 < Math.min((y - top) / 6, 6)) {
        context.fillRect(x, y, 1, 1);
      }
    }
  }
}

function drawFlowers(
  context: PixelContext,
  { flowers }: Scenery,
  width: number,
  height: number,
  random: Random,
): void {
  const top = Math.round(height * 0.92);
  for (let i = 0; i < width / 5; i++) {
    const x = random(width);
    const y = top + random(Math.max(1, height - top));
    const color = flowers[random(flowers.length)]!;
    fillRect(context, color, x - 1, y, 3, 1);
    fillRect(context, color, x, y - 1, 1, 3);
    fillRect(context, "#fff2a0", x, y, 1, 1);
  }
}
