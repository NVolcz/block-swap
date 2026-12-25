import {
  type BoardView,
  COLUMNS,
  FLASH_TICKS,
  type Garbage,
  type Panel,
  type Popup,
  ROWS,
  SWAP_TICKS,
} from "../game/board.ts";
import {
  blockSprites,
  CELL,
  drawGarbageBlock,
  flashingBlockSprite,
  type GarbageLook,
  happyBlockSprites,
} from "./blocks.ts";
import { createSprite, fillRect, type PixelContext } from "./pixels.ts";
import { drawScene, DUSK, NIGHT, type Scenery } from "./scene.ts";

export type Side = "own" | "opponent";

export const BOARD_WIDTH = COLUMNS * CELL;
export const BOARD_HEIGHT = ROWS * CELL;

const BLUE: GarbageLook = {
  light: "#8fc4ff",
  body: "#3a6cf0",
  shade: "#2446b8",
};
const RED: GarbageLook = {
  light: "#ffa8a0",
  body: "#d83a54",
  shade: "#a01c44",
};
const FLASH: GarbageLook = {
  light: "#ffffff",
  body: "#efeaff",
  shade: "#c4b8f0",
};

/** Garbage has the color of the player who sent it. */
const THEMES: Record<
  Side,
  { background: HTMLCanvasElement; garbage: GarbageLook }
> = {
  own: { background: backgroundFrom(NIGHT), garbage: RED },
  opponent: { background: backgroundFrom(DUSK), garbage: BLUE },
};

/** Draws at SNES resolution; `scale` is the number of canvas pixels per pixel. */
export function drawBoard(
  context: PixelContext,
  view: BoardView,
  side: Side,
  scale: number,
): void {
  const { background, garbage: garbageLook } = THEMES[side];
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.imageSmoothingEnabled = false;
  context.drawImage(background, 0, 0);
  if (view.inDanger) {
    const pulse = 0.2 + 0.12 * Math.sin(view.elapsedTicks / 6);
    fillRect(
      context,
      `rgb(255 40 70 / ${pulse})`,
      0,
      0,
      BOARD_WIDTH,
      BOARD_HEIGHT,
    );
  }

  const topOf = (y: number) => Math.round((ROWS - 1 - y - view.rise) * CELL);

  for (const { x, y, panel } of view.panels) {
    // Resting blocks hop when the stack touches the top.
    const hop =
      view.inDanger && panel.state.type === "idle"
        ? Math.max(0, Math.round(2 * Math.sin(view.elapsedTicks / 4 + x)))
        : 0;
    drawPanel(context, panel, x * CELL, topOf(y) - hop);
  }
  for (const garbage of view.garbage) {
    drawGarbage(
      context,
      garbage,
      garbageLook,
      topOf(garbage.y + garbage.height - 1),
    );
  }
  for (const [x, color] of view.nextRow.entries()) {
    context.drawImage(blockSprites[color]!, x * CELL, topOf(-1));
  }
  fillRect(context, "rgb(11 8 40 / 0.6)", 0, topOf(-1), BOARD_WIDTH, CELL);

  if (view.cursor.visible) {
    const isWide = view.elapsedTicks % 40 < 20;
    drawCursor(
      context,
      view.cursor.x * CELL,
      topOf(view.cursor.y),
      isWide ? 1 : 0,
    );
  }
  for (const popup of view.popups) {
    drawPopup(context, popup, topOf(popup.y));
  }
  drawIncoming(context, view, garbageLook);
}

function backgroundFrom(scenery: Scenery): HTMLCanvasElement {
  return createSprite(BOARD_WIDTH, BOARD_HEIGHT, (context) =>
    drawScene(context, scenery, BOARD_WIDTH, BOARD_HEIGHT),
  );
}

function drawPanel(
  context: PixelContext,
  { color, state }: Panel,
  left: number,
  top: number,
): void {
  if (state.type === "swapping") {
    const lag = Math.round((state.ticksLeft / SWAP_TICKS) * CELL);
    context.drawImage(blockSprites[color]!, left - state.direction * lag, top);
  } else if (state.type !== "matched") {
    context.drawImage(blockSprites[color]!, left, top);
  } else if (state.age < FLASH_TICKS) {
    const isWhite = state.age % 8 < 4;
    context.drawImage(
      isWhite ? flashingBlockSprite : blockSprites[color]!,
      left,
      top,
    );
  } else if (state.age < state.popAt) {
    context.drawImage(happyBlockSprites[color]!, left, top);
  } else {
    drawSparks(context, state.age - state.popAt, left, top);
  }
}

/** Four sparks that fly apart where a block popped. */
function drawSparks(
  context: PixelContext,
  age: number,
  left: number,
  top: number,
): void {
  const duration = 14;
  if (age >= duration) {
    return;
  }
  const distance = 2 + Math.round((age / duration) * 8);
  const size = age < duration / 2 ? 3 : 2;
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) {
      fillRect(
        context,
        age % 4 < 2 ? "#ffffff" : "#ffe870",
        left + CELL / 2 - 1 + dx * distance,
        top + CELL / 2 - 1 + dy * distance,
        size,
        size,
      );
    }
  }
}

function drawGarbage(
  context: PixelContext,
  { x, width, height, state }: Garbage,
  look: GarbageLook,
  top: number,
): void {
  const isClearing = state.type === "clearing";
  drawGarbageBlock(
    context,
    isClearing && state.age % 8 < 4 ? FLASH : look,
    isClearing ? "shocked" : "grumpy",
    x * CELL,
    top,
    width * CELL,
    height * CELL,
  );
}

/** Corner brackets around both cells. */
function drawCursor(
  context: PixelContext,
  left: number,
  top: number,
  spread: number,
): void {
  const right = left + 2 * CELL;
  const bottom = top + CELL;
  // The dark pass is one pixel larger on every side.
  for (const [color, edge] of [
    ["#0b0820", 1],
    ["#ffffff", 0],
  ] as const) {
    const bar = (x: number, y: number, width: number, height: number) =>
      fillRect(
        context,
        color,
        x - edge,
        y - edge,
        width + 2 * edge,
        height + 2 * edge,
      );
    for (const y of [top - spread, bottom + spread - 2]) {
      bar(left - spread, y, 6, 2);
      bar(left + CELL - 3, y, 6, 2);
      bar(right + spread - 6, y, 6, 2);
    }
    for (const x of [left - spread, right + spread - 2]) {
      bar(x, top - spread, 2, 5);
      bar(x, bottom + spread - 5, 2, 5);
    }
  }
}

function drawPopup(
  context: PixelContext,
  { x, kind, count, age }: Popup,
  top: number,
): void {
  const text = kind === "chain" ? `x${count}` : String(count);
  const width = Math.max(CELL, text.length * 8 + 5);
  const left = Math.min(x * CELL, BOARD_WIDTH - width);
  const y = top - Math.min(Math.round(age / 2), 12);
  const [body, light] =
    kind === "chain" ? ["#178a4a", "#9cf5a8"] : ["#c81e6a", "#ffb0d4"];

  fillRect(context, "#0b0820", left, y, width, CELL);
  fillRect(context, light, left + 1, y + 1, width - 2, CELL - 2);
  fillRect(context, body, left + 2, y + 2, width - 4, CELL - 4);
  context.fillStyle = "#ffffff";
  context.font = '8px "Press Start 2P"';
  context.textAlign = "center";
  context.textBaseline = "top";
  context.fillText(text, left + width / 2 + 0.5, y + 4);
}

/** Small copies along the top warn about garbage that is about to drop. */
function drawIncoming(
  context: PixelContext,
  { incoming }: BoardView,
  look: GarbageLook,
): void {
  let left = 3;
  for (const garbage of incoming) {
    const width = garbage.width * 3;
    const height = 3 + garbage.height * 2;
    fillRect(context, "#0b0820", left - 1, 2, width + 2, height + 2);
    fillRect(context, look.light, left, 3, width, height);
    fillRect(context, look.body, left + 1, 4, width - 1, height - 1);
    left += width + 4;
  }
}
