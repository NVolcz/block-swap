import { createRandom, type Random } from "./random.ts";

export const COLUMNS = 6;
/** Visible rows. Row 0 is the lowest visible one. */
export const ROWS = 12;
export const TICKS_PER_SECOND = 60;
export const SWAP_TICKS = 4;
export const FLASH_TICKS = 40;

/** Rows above the visible ones hold garbage that is on its way down. */
const TOTAL_ROWS = ROWS * 3;
const COLORS = 5;
const HOVER_TICKS = 12;
const POP_TICKS = 9;
const GARBAGE_POP_TICKS = 4;
const GARBAGE_WARNING_TICKS = 60;
const MANUAL_RAISE_TICKS_PER_ROW = 10;
/** How long the stack may touch the top before the game is lost. */
const DANGER_LIMIT_TICKS = 2 * TICKS_PER_SECOND;
const POPUP_TICKS = 60;
const TICKS_PER_LEVEL = 20 * TICKS_PER_SECOND;
const MAX_LEVEL = 16;

export type Color = number;

export type PanelState =
  | { type: "idle" }
  /** The panel is already in its new cell; only the picture lags behind. */
  | { type: "swapping"; direction: -1 | 1; ticksLeft: number }
  /** A short pause before falling, during which the panel can't be moved. */
  | { type: "hovering"; ticksLeft: number }
  | { type: "falling" }
  | { type: "matched"; age: number; popAt: number; clearAt: number };

export type Panel = {
  kind: "panel";
  id: number;
  color: Color;
  state: PanelState;
  /** Set on panels dropped by a clear: matching one of them continues the chain. */
  chain: boolean;
};

export type GarbageSize = { width: number; height: number };

export type Garbage = GarbageSize & {
  kind: "garbage";
  id: number;
  /** Bottom-left cell. */
  x: number;
  y: number;
  state:
    | { type: "idle" }
    | { type: "falling" }
    | { type: "clearing"; age: number; clearAt: number };
};

type Cell = Panel | Garbage | null;

export type Popup = {
  x: number;
  y: number;
  kind: "combo" | "chain";
  count: number;
  age: number;
};

/** `semitones` raises the pitch, for blocks that pop later in a clear or chain. */
export type BoardSound = { name: "swap" | "pop" | "thud"; semitones: number };

/** Everything needed to draw a board. Plain JSON, so it can be sent to the opponent. */
export type BoardView = {
  panels: { x: number; y: number; panel: Panel }[];
  garbage: Garbage[];
  nextRow: Color[];
  /** How far the stack has risen towards the next row, from 0 to 1. */
  rise: number;
  cursor: { x: number; y: number; visible: boolean };
  incoming: GarbageSize[];
  inDanger: boolean;
  elapsedTicks: number;
  level: number;
  popups: Popup[];
};

type Position = { x: number; y: number };

const IDLE = { type: "idle" } as const;

export class Board {
  readonly cursor = { x: 2, y: 4, visible: true };
  lost = false;

  private readonly cells: Cell[][];
  private readonly rowRandom: Random;
  /** Separate from `rowRandom` so both players keep getting the same rows. */
  private readonly garbageRandom: Random;
  private nextRow: Color[];
  private nextId = 0;
  private elapsedTicks = 0;
  private rise = 0;
  private raising = false;
  private stopTicks = 0;
  private dangerTicks = 0;
  private chainLength = 1;
  private incoming: (GarbageSize & { ticksLeft: number })[] = [];
  private attacks: GarbageSize[] = [];
  private popups: Popup[] = [];
  private sounds: BoardSound[] = [];

  /** `rows` lists the starting colors from the bottom row up. */
  constructor(seed: number, rows?: (Color | null)[][]) {
    this.rowRandom = createRandom(seed);
    this.garbageRandom = createRandom(seed + 1);
    this.cells = Array.from({ length: TOTAL_ROWS }, () => emptyRow());

    for (const [y, row] of (rows ?? this.startingRows()).entries()) {
      this.cells[y] = row.map((color) =>
        color === null ? null : this.createPanel(color),
      );
    }
    this.nextRow = this.createRow();
  }

  /** Swaps the contents of (x, y) and (x + 1, y), if both can move. */
  swap(x: number, y: number): void {
    const left = this.cellAt(x, y);
    const right = this.cellAt(x + 1, y);
    if (
      (left === null && right === null) ||
      !this.canSwap(x, y) ||
      !this.canSwap(x + 1, y)
    ) {
      return;
    }

    this.sounds.push({ name: "swap", semitones: 0 });
    this.setCell(x, y, right);
    this.setCell(x + 1, y, left);
    if (left?.kind === "panel") {
      left.state = { type: "swapping", direction: 1, ticksLeft: SWAP_TICKS };
    }
    if (right?.kind === "panel") {
      right.state = { type: "swapping", direction: -1, ticksLeft: SWAP_TICKS };
    }
  }

  swapAtCursor(): void {
    this.swap(this.cursor.x, this.cursor.y);
  }

  moveCursor(dx: number, dy: number): void {
    this.cursor.x = clamp(this.cursor.x + dx, 0, COLUMNS - 2);
    this.cursor.y = clamp(this.cursor.y + dy, 0, ROWS - 1);
  }

  /** Lifts the stack quickly until the next row is fully visible. */
  raise(): void {
    this.raising = true;
  }

  receiveGarbage(size: GarbageSize): void {
    this.incoming.push({ ...size, ticksLeft: GARBAGE_WARNING_TICKS });
  }

  /** Returns the garbage earned since the last call. */
  takeAttacks(): GarbageSize[] {
    return this.attacks.splice(0);
  }

  /** Returns what happened since the last call that should be heard. */
  takeSounds(): BoardSound[] {
    return this.sounds.splice(0);
  }

  /** The panel in a cell, if it is at rest and can be picked up. */
  restingPanelAt(x: number, y: number): Panel | undefined {
    const cell = this.cellAt(x, y);
    return isIdlePanel(cell) ? cell : undefined;
  }

  positionOf(panel: Panel): Position | undefined {
    for (const [y, row] of this.cells.entries()) {
      const x = row.indexOf(panel);
      if (x !== -1) {
        return { x, y };
      }
    }
    return undefined;
  }

  view(): BoardView {
    const view: BoardView = {
      panels: [],
      garbage: [],
      nextRow: this.nextRow,
      rise: this.rise,
      cursor: this.cursor,
      incoming: this.incoming.map(({ width, height }) => ({ width, height })),
      inDanger: this.isAtTop(),
      elapsedTicks: this.elapsedTicks,
      level: this.level(),
      popups: this.popups,
    };
    this.forEachCell((cell, x, y) => {
      if (cell.kind === "panel") {
        view.panels.push({ x, y, panel: cell });
      } else if (isAnchor(cell, x, y)) {
        view.garbage.push(cell);
      }
    });
    return view;
  }

  tick(): void {
    if (this.lost) {
      return;
    }
    this.elapsedTicks++;
    this.dropIncomingGarbage();
    this.updateCells();
    this.clearMatches();
    this.endChainWhenSettled();
    this.updateRise();
    this.popups = this.popups.filter((popup) => ++popup.age < POPUP_TICKS);
  }

  // Cells

  private cellAt(x: number, y: number): Cell {
    return this.cells[y]?.[x] ?? null;
  }

  private setCell(x: number, y: number, cell: Cell): void {
    this.cells[y]![x] = cell;
  }

  private forEachCell(
    visit: (cell: Panel | Garbage, x: number, y: number) => void,
  ): void {
    for (const [y, row] of this.cells.entries()) {
      for (const [x, cell] of row.entries()) {
        if (cell !== null) {
          visit(cell, x, y);
        }
      }
    }
  }

  private someCell(
    predicate: (cell: Panel | Garbage, y: number) => boolean,
  ): boolean {
    return this.cells.some((row, y) =>
      row.some((cell) => cell !== null && predicate(cell, y)),
    );
  }

  private canSwap(x: number, y: number): boolean {
    if (x < 0 || x >= COLUMNS || y < 0 || y >= ROWS) {
      return false;
    }
    const cell = this.cellAt(x, y);
    if (cell === null) {
      const above = this.cellAt(x, y + 1);
      return !(above?.kind === "panel" && above.state.type === "hovering");
    }
    return (
      cell.kind === "panel" &&
      (cell.state.type === "idle" || cell.state.type === "falling")
    );
  }

  // Movement

  /** Works from the bottom up so that a falling stack moves as one. */
  private updateCells(): void {
    for (let y = 0; y < TOTAL_ROWS; y++) {
      // Copied because cleared garbage puts new panels in this row.
      for (const [x, cell] of [...this.cells[y]!].entries()) {
        if (cell?.kind === "panel") {
          this.updatePanel(cell, x, y);
        } else if (cell && isAnchor(cell, x, y)) {
          this.updateGarbage(cell);
        }
      }
    }
  }

  private updatePanel(panel: Panel, x: number, y: number): void {
    const { state } = panel;
    switch (state.type) {
      case "matched":
        state.age++;
        if (state.age === state.popAt) {
          this.sounds.push({ name: "pop", semitones: this.popPitch(state) });
        }
        if (state.age >= state.clearAt) {
          this.setCell(x, y, null);
          this.markChainAbove(x, y);
        }
        return;
      case "swapping":
        if (--state.ticksLeft > 0) {
          return;
        }
        panel.state = IDLE;
        break;
      case "hovering":
        if (--state.ticksLeft > 0) {
          return;
        }
        panel.state = { type: "falling" };
        break;
    }

    const below = this.cellAt(x, y - 1);
    if (y > 0 && below === null) {
      if (panel.state.type === "falling") {
        this.setCell(x, y, null);
        this.setCell(x, y - 1, panel);
      } else {
        panel.state = { type: "hovering", ticksLeft: HOVER_TICKS };
      }
    } else if (below?.kind === "panel" && below.state.type === "hovering") {
      panel.state = { ...below.state };
    } else if (below?.kind === "panel" && below.state.type === "falling") {
      panel.state = { type: "falling" };
    } else {
      panel.state = IDLE;
    }
  }

  /** One step up per popped block, and more for every link in the chain. */
  private popPitch({ popAt }: { popAt: number }): number {
    const blocksPopped = (popAt - FLASH_TICKS) / POP_TICKS - 1;
    return Math.min(blocksPopped + 3 * (this.chainLength - 1), 24);
  }

  private markChainAbove(x: number, y: number): void {
    for (let above = y + 1; above < TOTAL_ROWS; above++) {
      const cell = this.cellAt(x, above);
      if (!isIdlePanel(cell)) {
        return;
      }
      cell.chain = true;
    }
  }

  private updateGarbage(garbage: Garbage): void {
    const { state, x, y, width, height } = garbage;
    if (state.type === "clearing") {
      if (++state.age >= state.clearAt) {
        this.turnBottomRowIntoPanels(garbage);
      }
      return;
    }

    const isSupported =
      y === 0 ||
      this.cells[y - 1]!.slice(x, x + width).some((cell) => cell !== null);
    if (isSupported) {
      if (state.type === "falling") {
        this.sounds.push({ name: "thud", semitones: 0 });
      }
      garbage.state = IDLE;
      return;
    }
    garbage.state = { type: "falling" };
    garbage.y--;
    for (let column = x; column < x + width; column++) {
      this.setCell(column, y + height - 1, null);
      this.setCell(column, y - 1, garbage);
    }
  }

  private turnBottomRowIntoPanels(garbage: Garbage): void {
    const { x, y, width } = garbage;
    const colors: Color[] = [];
    for (let i = 0; i < width; i++) {
      const color = this.pickColor(this.garbageRandom, [
        repeated(colors[i - 1], colors[i - 2]),
      ]);
      colors.push(color);
      const panel = this.createPanel(color);
      panel.chain = true;
      panel.state = { type: "hovering", ticksLeft: HOVER_TICKS };
      this.setCell(x + i, y, panel);
    }
    garbage.state = IDLE;
    garbage.y++;
    garbage.height--;
  }

  private dropIncomingGarbage(): void {
    for (const garbage of this.incoming) {
      garbage.ticksLeft--;
    }
    const next = this.incoming[0];
    if (!next || next.ticksLeft > 0 || this.someCell(isClearing)) {
      return;
    }

    const firstEmptyRow =
      this.cells.findLastIndex((row) => row.some((cell) => cell !== null)) + 1;
    const y = Math.max(ROWS, firstEmptyRow);
    if (y + next.height > TOTAL_ROWS) {
      return;
    }
    this.incoming.shift();
    const { width, height } = next;
    const garbage: Garbage = {
      kind: "garbage",
      id: this.nextId++,
      x: this.garbageRandom(COLUMNS - width + 1),
      y,
      width,
      height,
      state: { type: "falling" },
    };
    for (let row = y; row < y + height; row++) {
      this.cells[row]!.fill(garbage, garbage.x, garbage.x + width);
    }
  }

  // Matches and chains

  private clearMatches(): void {
    const matches = this.findMatches();
    const isChain = matches.some(({ panel }) => panel.chain);

    // Panels that came to rest without matching no longer continue the chain.
    this.forEachCell((cell) => {
      if (isIdlePanel(cell)) {
        cell.chain = false;
      }
    });
    if (matches.length === 0) {
      return;
    }

    if (isChain) {
      this.chainLength++;
    }
    const clearAt = FLASH_TICKS + (matches.length + 1) * POP_TICKS;
    for (const [index, { panel }] of matches.entries()) {
      panel.state = {
        type: "matched",
        age: 0,
        popAt: FLASH_TICKS + (index + 1) * POP_TICKS,
        clearAt,
      };
      panel.chain = isChain;
    }
    this.clearTouchingGarbage(matches, clearAt);
    this.reward(matches[0]!, matches.length, isChain);
  }

  /** Matched panels in reading order. */
  private findMatches(): (Position & { panel: Panel })[] {
    const matched = new Set<Panel>();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        this.collectRun(matched, x, y, 1, 0);
        this.collectRun(matched, x, y, 0, 1);
      }
    }

    const matches: (Position & { panel: Panel })[] = [];
    for (let y = ROWS - 1; y >= 0; y--) {
      for (let x = 0; x < COLUMNS; x++) {
        const cell = this.cellAt(x, y);
        if (cell?.kind === "panel" && matched.has(cell)) {
          matches.push({ x, y, panel: cell });
        }
      }
    }
    return matches;
  }

  /** Adds the three panels starting at (x, y) if they match. Longer runs overlap. */
  private collectRun(
    matched: Set<Panel>,
    x: number,
    y: number,
    dx: number,
    dy: number,
  ): void {
    if (y + 2 * dy >= ROWS) {
      return;
    }
    const run = [0, 1, 2]
      .map((step) => this.cellAt(x + step * dx, y + step * dy))
      .filter(isIdlePanel);
    if (run.length === 3 && run.every(({ color }) => color === run[0]!.color)) {
      for (const panel of run) {
        matched.add(panel);
      }
    }
  }

  /** Clearing spreads from the matched panels through garbage that touches. */
  private clearTouchingGarbage(matches: Position[], matchTicks: number): void {
    const touched = new Set<Garbage>();
    const toVisit = [...matches];
    for (const { x, y } of toVisit) {
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ] as const) {
        const cell = this.cellAt(x + dx, y + dy);
        if (
          cell?.kind !== "garbage" ||
          cell.state.type !== "idle" ||
          touched.has(cell)
        ) {
          continue;
        }
        touched.add(cell);
        for (let row = cell.y; row < cell.y + cell.height; row++) {
          for (let column = cell.x; column < cell.x + cell.width; column++) {
            toVisit.push({ x: column, y: row });
          }
        }
      }
    }

    let area = 0;
    for (const { width, height } of touched) {
      area += width * height;
    }
    for (const garbage of touched) {
      garbage.state = {
        type: "clearing",
        age: 0,
        clearAt: matchTicks + area * GARBAGE_POP_TICKS,
      };
    }
  }

  private reward(at: Position, size: number, isChain: boolean): void {
    if (size > 3) {
      this.attacks.push(...comboGarbage(size));
      this.showPopup(at, "combo", size);
    }
    if (isChain) {
      this.showPopup({ x: at.x, y: at.y + 1 }, "chain", this.chainLength);
    }
    if (size > 3 || isChain) {
      const seconds = isChain ? 1 + this.chainLength / 2 : size / 4;
      this.stopTicks = Math.max(this.stopTicks, seconds * TICKS_PER_SECOND);
    }
  }

  private showPopup(
    { x, y }: Position,
    kind: Popup["kind"],
    count: number,
  ): void {
    this.popups.push({ x, y, kind, count, age: 0 });
  }

  private endChainWhenSettled(): void {
    const chainIsAlive = this.someCell((cell) =>
      cell.kind === "panel" ? cell.chain : cell.state.type === "clearing",
    );
    if (chainIsAlive) {
      return;
    }
    if (this.chainLength > 1) {
      this.attacks.push({
        width: COLUMNS,
        height: Math.min(this.chainLength - 1, ROWS),
      });
    }
    this.chainLength = 1;
  }

  // Rising stack

  private updateRise(): void {
    const isAtTop = this.isAtTop();
    if (!isAtTop) {
      this.dangerTicks = 0;
    }
    if (this.someCell(isInMotion)) {
      return;
    }

    if (this.raising && !isAtTop) {
      this.stopTicks = 0;
      this.rise += 1 / MANUAL_RAISE_TICKS_PER_ROW;
    } else if (this.stopTicks > 0) {
      this.stopTicks--;
    } else if (isAtTop) {
      this.lost = ++this.dangerTicks >= DANGER_LIMIT_TICKS;
    } else {
      this.rise += 1 / this.ticksPerRow();
    }

    if (isAtTop) {
      this.raising = false;
    }
    if (this.rise >= 1) {
      this.rise = 0;
      this.raising = false;
      this.addRow();
    }
  }

  private isAtTop(): boolean {
    return this.someCell(
      (cell, y) => y >= ROWS - 1 && cell.state.type !== "falling",
    );
  }

  private level(): number {
    return Math.min(
      1 + Math.floor(this.elapsedTicks / TICKS_PER_LEVEL),
      MAX_LEVEL,
    );
  }

  /** From 9 seconds per row at level 1 down to 1.5 at the highest level. */
  private ticksPerRow(): number {
    return 9 * 0.7 ** ((this.level() - 1) / 3) * TICKS_PER_SECOND;
  }

  private addRow(): void {
    for (const garbage of this.view().garbage) {
      garbage.y++;
    }
    this.cells.pop();
    this.cells.unshift(this.nextRow.map((color) => this.createPanel(color)));
    this.nextRow = this.createRow();
    this.moveCursor(0, 1);
  }

  // Creating panels

  private createPanel(color: Color): Panel {
    return {
      kind: "panel",
      id: this.nextId++,
      color,
      state: IDLE,
      chain: false,
    };
  }

  /** A row that doesn't match by itself or with the two rows above it. */
  private createRow(): Color[] {
    const row: Color[] = [];
    for (let x = 0; x < COLUMNS; x++) {
      row.push(
        this.pickColor(this.rowRandom, [
          repeated(row[x - 1], row[x - 2]),
          repeated(this.colorAt(x, 0), this.colorAt(x, 1)),
        ]),
      );
    }
    return row;
  }

  private colorAt(x: number, y: number): Color | undefined {
    const cell = this.cellAt(x, y);
    return cell?.kind === "panel" ? cell.color : undefined;
  }

  private startingRows(): (Color | null)[][] {
    const heights = Array.from(
      { length: COLUMNS },
      () => 4 + this.rowRandom(4),
    );
    const rows: (Color | null)[][] = [];
    for (let y = 0; y < Math.max(...heights); y++) {
      const row: (Color | null)[] = [];
      for (const [x, height] of heights.entries()) {
        row.push(
          y < height
            ? this.pickColor(this.rowRandom, [
                repeated(row[x - 1], row[x - 2]),
                repeated(rows[y - 1]?.[x], rows[y - 2]?.[x]),
              ])
            : null,
        );
      }
      rows.push(row);
    }
    return rows;
  }

  private pickColor(random: Random, excluded: (Color | undefined)[]): Color {
    const allowed = Array.from({ length: COLORS }, (_, color) => color).filter(
      (color) => !excluded.includes(color),
    );
    return allowed[random(allowed.length)]!;
  }
}

function emptyRow(): Cell[] {
  return Array.from({ length: COLUMNS }, () => null);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** The color both neighbours share, which would complete a match. */
function repeated(
  first: Color | null | undefined,
  second: Color | null | undefined,
): Color | undefined {
  return first === second ? (first ?? undefined) : undefined;
}

function isIdlePanel(cell: Cell): cell is Panel {
  return cell?.kind === "panel" && cell.state.type === "idle";
}

function isAnchor(garbage: Garbage, x: number, y: number): boolean {
  return garbage.x === x && garbage.y === y;
}

function isClearing({ state }: Panel | Garbage): boolean {
  return state.type === "matched" || state.type === "clearing";
}

function isInMotion({ state }: Panel | Garbage): boolean {
  return state.type !== "idle" && state.type !== "swapping";
}

function comboGarbage(size: number): GarbageSize[] {
  const widths: Record<number, number[]> = {
    4: [3],
    5: [4],
    6: [5],
    7: [6],
    8: [3, 4],
    9: [4, 4],
    10: [5, 5],
    11: [5, 6],
    12: [6, 6],
  };
  return (widths[size] ?? [6, 6, 6]).map((width) => ({ width, height: 1 }));
}
