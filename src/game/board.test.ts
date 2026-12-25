import { describe, expect, it } from "vitest";
import { Board, type BoardView, COLUMNS, ROWS } from "./board.ts";

/** Draws the layout top row first; dots are empty cells and digits are colors. */
function boardFrom(...layout: string[]): Board {
  return new Board(
    1,
    layout
      .toReversed()
      .map((row) => [...row].map((cell) => (cell === "." ? null : +cell))),
  );
}

function colors(board: Board): string[] {
  const rows = Array.from({ length: ROWS }, () => Array(COLUMNS).fill("."));
  const { panels, garbage } = board.view();
  for (const { x, y, panel } of panels) {
    if (y < ROWS) {
      rows[y]![x] = panel.color;
    }
  }
  for (const { x, y, width, height } of garbage) {
    for (let row = y; row < Math.min(y + height, ROWS); row++) {
      rows[row]!.fill("#", x, x + width);
    }
  }
  return rows
    .map((row) => row.join(""))
    .toReversed()
    .filter((row) => row !== "......");
}

function run(board: Board, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    board.tick();
  }
}

function hasMatch({ panels }: BoardView): boolean {
  return panels.some(({ panel }) => panel.state.type === "matched");
}

describe("starting board", () => {
  it("is the same for the same seed and has no matches", () => {
    for (let seed = 0; seed < 200; seed++) {
      const board = new Board(seed);
      expect(colors(board)).toEqual(colors(new Board(seed)));
      board.tick();
      expect(hasMatch(board.view())).toBe(false);
    }
  });
});

describe("swapping", () => {
  it("clears three in a row without sending garbage", () => {
    const board = boardFrom("001012");
    board.swap(2, 0);
    run(board, 100);
    expect(colors(board)).toEqual(["...112"]);
    expect(board.takeAttacks()).toEqual([]);
  });

  it("drops a panel moved over a gap", () => {
    const board = boardFrom("1.....", "2.....");
    board.swap(0, 1);
    run(board, 30);
    expect(colors(board)).toEqual(["21...."]);
  });

  it("leaves panels that are being cleared alone", () => {
    const board = boardFrom("001012");
    board.swap(2, 0);
    run(board, 10);
    board.swap(2, 0);
    run(board, 90);
    expect(colors(board)).toEqual(["...112"]);
  });
});

describe("combos and chains", () => {
  it("sends garbage for a combo of four", () => {
    const board = boardFrom("0.....", "10....", "0.....", "0.....");
    board.swap(0, 2);
    run(board, 5);
    expect(board.takeAttacks()).toEqual([{ width: 3, height: 1 }]);
  });

  it("sends full-width garbage when a chain ends", () => {
    // Clearing the 0s drops the top 1 in line with the other two.
    const board = boardFrom(".1....", ".0....", ".0....", "10.1..", "212133");
    board.swap(2, 1);
    run(board, 300);
    expect(board.takeAttacks()).toEqual([{ width: 6, height: 1 }]);
  });

  it("does not count two separate clears as a chain", () => {
    const board = boardFrom("001022", "334411");
    board.swap(2, 1);
    run(board, 300);
    expect(board.takeAttacks()).toEqual([]);
  });
});

describe("sounds", () => {
  it("pops the blocks of a match one after another, rising in pitch", () => {
    const board = boardFrom("001012");
    board.swap(2, 0);
    run(board, 100);
    expect(board.takeSounds()).toEqual([
      { name: "swap", semitones: 0 },
      { name: "pop", semitones: 0 },
      { name: "pop", semitones: 1 },
      { name: "pop", semitones: 2 },
    ]);
  });

  it("thuds once when garbage lands", () => {
    const board = boardFrom("1.....");
    board.receiveGarbage({ width: 6, height: 2 });
    run(board, 100);
    expect(board.takeSounds()).toEqual([{ name: "thud", semitones: 0 }]);
  });
});

describe("garbage", () => {
  it("lands on the stack after a warning", () => {
    const board = boardFrom("1.....");
    board.receiveGarbage({ width: 6, height: 2 });
    run(board, 59);
    expect(colors(board)).toEqual(["1....."]);
    run(board, 30);
    expect(colors(board)).toEqual(["######", "######", "1....."]);
  });

  it("turns into panels one row at a time when a match touches it", () => {
    const board = boardFrom("001012");
    board.receiveGarbage({ width: 6, height: 2 });
    run(board, 100);
    board.swap(2, 0);
    run(board, 200);
    const [garbage, ...below] = colors(board);
    expect(garbage).toBe("######");
    expect(below.join("")).not.toContain("#");
    expect(
      board.view().panels.filter(({ y }) => y < ROWS).length,
    ).toBeGreaterThanOrEqual(6);
  });
});

describe("rising stack", () => {
  it("raises one row on request and keeps the cursor on its row", () => {
    const board = boardFrom("121212");
    const { y } = board.cursor;
    board.raise();
    run(board, 15);
    expect(colors(board)).toHaveLength(2);
    expect(board.cursor.y).toBe(y + 1);
  });

  it("is lost once it stays at the top", () => {
    const board = new Board(1);
    for (let i = 0; i < 1000 && !board.lost; i++) {
      board.raise();
      board.tick();
    }
    expect(board.lost).toBe(true);
  });
});

it("keeps every cell consistent during random play", () => {
  for (let seed = 0; seed < 30; seed++) {
    const board = new Board(seed);
    for (let i = 0; i < 6000 && !board.lost; i++) {
      if (i % 5 === 0) {
        board.swap((i * 7 + seed) % 5, (i * 3 + (i >> 5)) % 9);
      }
      if (i % 400 === 0) {
        board.receiveGarbage({ width: 3 + (i % 4), height: 1 + (i % 3) });
      }
      board.tick();
      const { panels, garbage } = board.view();
      const occupied = new Set(panels.map(({ x, y }) => `${x},${y}`));
      expect(new Set(panels.map(({ panel }) => panel.id)).size).toBe(
        panels.length,
      );
      for (const block of garbage) {
        for (let y = block.y; y < block.y + block.height; y++) {
          for (let x = block.x; x < block.x + block.width; x++) {
            expect(occupied.has(`${x},${y}`)).toBe(false);
            occupied.add(`${x},${y}`);
          }
        }
      }
    }
  }
});
