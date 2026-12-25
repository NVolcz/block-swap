import { type Board, COLUMNS, type Panel, ROWS } from "../game/board.ts";

/** Lets a finger or mouse grab a panel and drag it sideways. */
export class PointerInput {
  private grabbed: Panel | undefined;
  private targetColumn = 0;

  constructor(private readonly board: Board) {}

  press(event: PointerEvent): void {
    const canvas = event.currentTarget as HTMLElement;
    const { top, height } = canvas.getBoundingClientRect();
    const fromBottom = ROWS * (1 - (event.clientY - top) / height);
    canvas.setPointerCapture(event.pointerId);

    this.board.cursor.visible = false;
    this.targetColumn = columnAt(event);
    this.grabbed = this.board.restingPanelAt(
      this.targetColumn,
      Math.floor(fromBottom - this.board.view().rise),
    );
  }

  move(event: PointerEvent): void {
    this.targetColumn = columnAt(event);
  }

  release(): void {
    this.grabbed = undefined;
  }

  tick(): void {
    if (!this.grabbed || this.grabbed.state.type === "swapping") {
      return;
    }
    const position = this.board.positionOf(this.grabbed);
    if (!position || this.grabbed.state.type !== "idle") {
      this.grabbed = undefined;
      return;
    }
    const { x, y } = position;
    if (this.targetColumn !== x) {
      this.board.swap(this.targetColumn > x ? x : x - 1, y);
    }
  }
}

function columnAt(event: PointerEvent): number {
  const { left, width } = (
    event.currentTarget as HTMLElement
  ).getBoundingClientRect();
  const column = Math.floor(((event.clientX - left) / width) * COLUMNS);
  return Math.min(Math.max(column, 0), COLUMNS - 1);
}
