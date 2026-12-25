import type { Board } from "../game/board.ts";

const REPEAT_DELAY_TICKS = 12;
const REPEAT_INTERVAL_TICKS = 3;

const DIRECTIONS: Record<string, readonly [dx: number, dy: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, 1],
  KeyS: [0, -1],
};
const SWAP_KEYS = new Set(["Space", "KeyZ", "KeyX", "Enter"]);
const RAISE_KEYS = new Set(["ShiftLeft", "ShiftRight", "KeyR"]);

/** Moves the cursor, repeating while a key is held at a rate the OS can't change. */
export class KeyboardInput {
  private heldKey: string | undefined;
  private heldTicks = 0;
  private isRaising = false;

  constructor(private readonly board: Board) {}

  press(event: KeyboardEvent): void {
    const { code } = event;
    const direction = DIRECTIONS[code];
    const isRaiseKey = RAISE_KEYS.has(code);
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      !(direction || isRaiseKey || SWAP_KEYS.has(code))
    ) {
      return;
    }
    event.preventDefault();
    if (event.repeat) {
      return;
    }

    this.board.cursor.visible = true;
    if (direction) {
      this.board.moveCursor(...direction);
      this.heldKey = code;
      this.heldTicks = 0;
    } else if (isRaiseKey) {
      this.isRaising = true;
    } else {
      this.board.swapAtCursor();
    }
  }

  release({ code }: KeyboardEvent): void {
    if (code === this.heldKey) {
      this.heldKey = undefined;
    }
    if (RAISE_KEYS.has(code)) {
      this.isRaising = false;
    }
  }

  releaseAll(): void {
    this.heldKey = undefined;
    this.isRaising = false;
  }

  tick(): void {
    if (this.isRaising) {
      this.board.raise();
    }
    if (this.heldKey === undefined) {
      return;
    }
    const repeatTicks = ++this.heldTicks - REPEAT_DELAY_TICKS;
    if (repeatTicks >= 0 && repeatTicks % REPEAT_INTERVAL_TICKS === 0) {
      this.board.moveCursor(...DIRECTIONS[this.heldKey]!);
    }
  }
}
