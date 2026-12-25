export type PixelContext = CanvasRenderingContext2D;

/** Draws a small picture once so that it can be stamped many times. */
export function createSprite(
  width: number,
  height: number,
  draw: (context: PixelContext) => void,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  return canvas;
}

export function fillRect(
  context: PixelContext,
  color: string,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  context.fillStyle = color;
  context.fillRect(x, y, width, height);
}

/** Paints the `#` characters of a text picture. */
export function fillPattern(
  context: PixelContext,
  color: string,
  pattern: readonly string[],
  left: number,
  top: number,
): void {
  context.fillStyle = color;
  for (const [y, row] of pattern.entries()) {
    for (const [x, character] of [...row].entries()) {
      if (character === "#") {
        context.fillRect(left + x, top + y, 1, 1);
      }
    }
  }
}

/** A circle with hard pixel edges, which `arc` would smooth. */
export function fillCircle(
  context: PixelContext,
  color: string,
  centerX: number,
  centerY: number,
  radius: number,
): void {
  context.fillStyle = color;
  for (let y = -radius; y <= radius; y++) {
    const halfWidth = Math.round(Math.sqrt(radius * radius - y * y + radius));
    context.fillRect(
      Math.round(centerX - halfWidth),
      Math.round(centerY + y),
      halfWidth * 2,
      1,
    );
  }
}
