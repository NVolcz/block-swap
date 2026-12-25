import type { Color } from "../game/board.ts";
import {
  createSprite,
  fillPattern,
  fillRect,
  type PixelContext,
} from "./pixels.ts";

export const CELL = 16;

const OUTLINE = "#0b0820";

type Look = {
  light: string;
  body: string;
  shade: string;
  dark: string;
  symbol: readonly string[];
};

/** Each color also has its own symbol, so the game works without color vision. */
const LOOKS: readonly Look[] = [
  {
    light: "#ff9aa8",
    body: "#e8304f",
    shade: "#a8143c",
    dark: "#5e0a2c",
    symbol: [
      ".##....##.",
      "####..####",
      "##########",
      "##########",
      "##########",
      ".########.",
      "..######..",
      "...####...",
      "....##....",
    ],
  },
  {
    light: "#a5f6ff",
    body: "#1fb6d9",
    shade: "#0f7ea8",
    dark: "#0a4169",
    symbol: [
      "....##....",
      "....##....",
      "...####...",
      "...####...",
      "..######..",
      "..######..",
      ".########.",
      ".########.",
      "##########",
    ],
  },
  {
    light: "#fff3a0",
    body: "#f0b41c",
    shade: "#b87a10",
    dark: "#6b3a0a",
    symbol: [
      "....##....",
      "....##....",
      "...####...",
      "##########",
      ".########.",
      "..######..",
      "..######..",
      ".########.",
      ".###..###.",
    ],
  },
  {
    light: "#b8ffa8",
    body: "#38c244",
    shade: "#1c8a3a",
    dark: "#0c4a30",
    symbol: [
      "...####...",
      ".########.",
      ".########.",
      "##########",
      "##########",
      "##########",
      ".########.",
      ".########.",
      "...####...",
    ],
  },
  {
    light: "#efb5ff",
    body: "#a648e8",
    shade: "#7424b8",
    dark: "#3e1270",
    symbol: [
      "....##....",
      "...####...",
      "..######..",
      ".########.",
      "##########",
      ".########.",
      "..######..",
      "...####...",
      "....##....",
    ],
  },
];

export const blockSprites = LOOKS.map((look) =>
  createSprite(CELL, CELL, (context) => drawBlock(context, look)),
);

/** Shown while a match clears. */
export const happyBlockSprites = LOOKS.map((look) =>
  createSprite(CELL, CELL, (context) => {
    drawBlock(context, look);
    drawFace(context);
  }),
);

export const flashingBlockSprite = createSprite(CELL, CELL, (context) =>
  drawBlock(context, {
    light: "#ffffff",
    body: "#f4f0ff",
    shade: "#cfc6f5",
    dark: "#a99be0",
    symbol: [],
  }),
);

/** A block with arms and legs, for the menus. */
export function createBuddySprite(color: Color): HTMLCanvasElement {
  return createSprite(CELL + 4, CELL + 3, (context) => {
    const look = LOOKS[color]!;
    for (const x of [0, CELL + 1]) {
      fillRect(context, OUTLINE, x, 7, 3, 4);
      fillRect(context, look.body, x + (x === 0 ? 1 : 0), 8, 2, 2);
    }
    for (const x of [5, 11]) {
      fillRect(context, OUTLINE, x, CELL - 1, 4, 4);
      fillRect(context, look.shade, x + 1, CELL, 2, 2);
    }
    context.translate(2, 0);
    drawBlock(context, look);
    drawFace(context);
  });
}

function drawBlock(context: PixelContext, look: Look): void {
  fillRect(context, OUTLINE, 1, 0, 14, 16);
  fillRect(context, OUTLINE, 0, 1, 16, 14);
  fillRect(context, look.body, 1, 1, 14, 14);
  // Lit from the top left.
  fillRect(context, look.light, 2, 1, 12, 1);
  fillRect(context, look.light, 1, 2, 1, 11);
  fillRect(context, look.shade, 2, 13, 13, 2);
  fillRect(context, look.shade, 14, 2, 1, 12);
  fillRect(context, look.dark, 2, 14, 12, 1);
  fillRect(context, "#ffffff", 2, 2, 2, 1);
  fillRect(context, "#ffffff", 2, 3, 1, 1);

  fillPattern(context, look.dark, look.symbol, 3, 4);
  fillPattern(context, look.light, look.symbol, 3, 3);
}

function drawFace(context: PixelContext): void {
  fillRect(context, OUTLINE, 6, 6, 1, 3);
  fillRect(context, OUTLINE, 9, 6, 1, 3);
  fillRect(context, OUTLINE, 7, 10, 2, 1);
}

export type GarbageLook = {
  light: string;
  body: string;
  shade: string;
};

export function drawGarbageBlock(
  context: PixelContext,
  look: GarbageLook,
  mood: "grumpy" | "shocked",
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  fillRect(context, OUTLINE, x + 1, y, width - 2, height);
  fillRect(context, OUTLINE, x, y + 1, width, height - 2);
  fillRect(context, look.body, x + 1, y + 1, width - 2, height - 2);
  fillRect(context, look.light, x + 2, y + 1, width - 4, 1);
  fillRect(context, look.light, x + 1, y + 2, 1, height - 4);
  fillRect(context, look.shade, x + 2, y + height - 3, width - 3, 2);
  fillRect(context, look.shade, x + width - 2, y + 2, 1, height - 4);

  const centerX = x + width / 2;
  const centerY = y + height / 2;
  for (let studY = y + 5; studY < y + height - 5; studY += 8) {
    for (let studX = x + 5; studX < x + width - 5; studX += 8) {
      if (Math.abs(studX - centerX) > 11 || Math.abs(studY - centerY) > 8) {
        fillRect(context, look.shade, studX, studY, 3, 3);
        fillRect(context, look.light, studX, studY, 2, 1);
      }
    }
  }

  const isShocked = mood === "shocked";
  for (const side of [-1, 1]) {
    const eyeX = centerX + side * 5 - 2;
    fillRect(context, "#ffffff", eyeX, centerY - 4, 4, 5);
    fillRect(context, OUTLINE, eyeX + (side === -1 ? 2 : 0), centerY - 2, 2, 3);
    if (!isShocked) {
      fillRect(context, OUTLINE, eyeX - 1, centerY - 5, 6, 2);
    }
  }
  if (isShocked) {
    fillRect(context, OUTLINE, centerX - 1, centerY + 2, 2, 3);
  } else {
    fillRect(context, OUTLINE, centerX - 2, centerY + 3, 4, 1);
  }
}
