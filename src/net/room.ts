import { joinRoom } from "trystero";
import type { BoardView, GarbageSize } from "../game/board.ts";

export const MAX_PLAYERS = 12;

/** What everyone in the room knows about a player. */
export type Profile = { name: string; state: "idle" | "ready" | "playing" };

export type Message =
  | { type: "profile"; profile: Profile }
  | { type: "start"; seed: number; players: string[] }
  | { type: "attack"; garbage: GarbageSize }
  | { type: "lost" };

export type RoomHandlers = {
  onJoin: (player: string) => void;
  onLeave: (player: string) => void;
  onMessage: (message: Message, from: string) => void;
  onBoard: (view: BoardView, from: string) => void;
  onFull: () => void;
  onConnectionFailed: () => void;
};

export type GameRoom = {
  /** The id by which the others know this player. */
  self: Promise<string>;
  /** Sends to everyone, or only to one player. */
  send: (message: Message, to?: string) => void;
  sendBoard: (view: BoardView) => void;
  leave: () => void;
};

/** Joins a room in which every player is connected directly to all others. */
export function joinGameRoom(code: string, handlers: RoomHandlers): GameRoom {
  const room = joinRoom(
    // Without a stored identity, two tabs in one browser can play each other.
    { appId: "block-swap-p2p-game", maxUsers: MAX_PLAYERS, identity: "none" },
    code,
  );
  const messages = room.makeAction<Message>("game");
  const boards = room.makeAction<ArrayBuffer>("board");

  room.onPeerJoin(({ peerId }) => handlers.onJoin(peerId));
  room.onPeerLeave(({ peerId }) => handlers.onLeave(peerId));
  room.onError(({ code: error }) => {
    if (Object.keys(room.getPeers()).length > 0) {
      return;
    }
    if (error === "room-full") {
      handlers.onFull();
    } else if (error === "peer-connect-failed") {
      handlers.onConnectionFailed();
    }
  });
  messages.onMessage((message, { peerId }) =>
    handlers.onMessage(message, peerId),
  );
  boards.onMessage(async (data, { peerId }) =>
    handlers.onBoard(await decompress<BoardView>(data), peerId),
  );

  // Sending only fails when a player is gone, which onLeave reports.
  return {
    self: room.getSelf().then(({ peerId }) => peerId),
    send: (message, to) =>
      void messages.send(message, { target: to ?? null }).catch(() => {}),
    sendBoard: (view) =>
      void compress(view)
        .then((data) => boards.send(data))
        .catch(() => {}),
    leave: () => void room.leave(),
  };
}

/** Boards shrink to about a tenth, which matters with many players on one Wi-Fi. */
function compress(value: unknown): Promise<ArrayBuffer> {
  const json = new Blob([JSON.stringify(value)]).stream();
  return new Response(
    json.pipeThrough(new CompressionStream("deflate-raw")),
  ).arrayBuffer();
}

function decompress<T>(data: ArrayBuffer): Promise<T> {
  const compressed = new Blob([data]).stream();
  return new Response(
    compressed.pipeThrough(new DecompressionStream("deflate-raw")),
  ).json();
}

export function createRoomCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    (byte) => alphabet[byte % alphabet.length],
  ).join("");
}
