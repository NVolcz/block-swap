import { joinRoom } from "trystero";
import type { BoardView, GarbageSize } from "../game/board.ts";

export type Message =
  | { type: "ready" }
  | { type: "board"; view: BoardView }
  | { type: "attack"; garbage: GarbageSize }
  | { type: "lost" };

export type RoomHandlers = {
  onJoin: () => void;
  onLeave: () => void;
  onMessage: (message: Message) => void;
  onFull: () => void;
  onConnectionFailed: () => void;
};

export type GameRoom = {
  send: (message: Message) => void;
  leave: () => void;
};

/** Joins a two-player room. The first other player to arrive is the opponent. */
export function joinGameRoom(code: string, handlers: RoomHandlers): GameRoom {
  const room = joinRoom(
    // Without a stored identity, two tabs in one browser can play each other.
    { appId: "block-swap-p2p-game", maxUsers: 2, identity: "none" },
    code,
  );
  const action = room.makeAction<Message>("game");
  const hasOpponent = () => Object.keys(room.getPeers()).length > 0;

  room.onPeerJoin(handlers.onJoin);
  room.onPeerLeave(handlers.onLeave);
  room.onError(({ code: error }) => {
    if (hasOpponent()) {
      return;
    }
    if (error === "room-full") {
      handlers.onFull();
    } else if (error === "peer-connect-failed") {
      handlers.onConnectionFailed();
    }
  });
  action.onMessage((message) => handlers.onMessage(message));

  return {
    // Sending only fails when the opponent is gone, which onLeave reports.
    send: (message) => void action.send(message).catch(() => {}),
    leave: () => void room.leave(),
  };
}

export function createRoomCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    (byte) => alphabet[byte % alphabet.length],
  ).join("");
}
