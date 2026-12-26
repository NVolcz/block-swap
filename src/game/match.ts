import type { BoardView } from "./board.ts";

export type Opponent = {
  readonly id: string;
  readonly name: string;
  board: BoardView | undefined;
  /** Lost, or left the game. */
  isOut: boolean;
};

/**
 * Everyone but yourself, starting with the player after you. Because everyone
 * starts attacking at a different player, the garbage spreads evenly.
 */
export function opponentIds(players: string[], self: string): string[] {
  const index = players.indexOf(self);
  return [...players.slice(index + 1), ...players.slice(0, index)];
}

/** Picks the next target and moves it to the back of the queue. */
export function takeTarget(queue: Opponent[]): Opponent | undefined {
  const index = queue.findIndex(({ isOut }) => !isOut);
  if (index === -1) {
    return undefined;
  }
  const [target] = queue.splice(index, 1);
  queue.push(target!);
  return target;
}
