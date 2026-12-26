import { expect, test } from "vitest";
import { type Opponent, opponentIds, takeTarget } from "./match.ts";

function opponent(id: string, isOut = false): Opponent {
  return { id, name: id, board: undefined, isOut };
}

test("every player starts attacking at a different opponent", () => {
  const players = ["a", "b", "c"];

  expect(players.map((self) => opponentIds(players, self))).toEqual([
    ["b", "c"],
    ["c", "a"],
    ["a", "b"],
  ]);
});

test("attacks take turns among the opponents still playing", () => {
  const b = opponent("b");
  const queue = [opponent("a"), b, opponent("c")];

  const first = [1, 2, 3, 4].map(() => takeTarget(queue)?.id);
  b.isOut = true;
  const second = [1, 2, 3].map(() => takeTarget(queue)?.id);

  expect(first).toEqual(["a", "b", "c", "a"]);
  expect(second).toEqual(["c", "a", "c"]);
});

test("there is no target when everyone is out", () => {
  expect(takeTarget([opponent("a", true)])).toBeUndefined();
});
