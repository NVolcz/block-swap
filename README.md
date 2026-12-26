# Block Swap

A block-swapping puzzle game for 2 to 12 players on phones and computers. The players'
browsers connect directly to each other, so it only needs static hosting.

## How to play

Swap blocks sideways to line up three or more of the same color. Clearing four
or more at once, or setting off a chain, drops garbage on an opponent. With
several opponents, your attacks take turns between them. Match blocks next to
garbage to break it. You are out when your stack stays at the top, and the last
player standing wins.

|       | Keyboard      | Touch or mouse        |
| ----- | ------------- | --------------------- |
| Swap  | Arrows, Space | Drag a block sideways |
| Raise | Shift         | Hold the Raise button |

## Development

```sh
bun install
bun run dev
```

Online play needs HTTPS or `localhost`, because browsers only allow the
encryption it uses there. To test several players, open the invite link in
more windows and keep them all visible.

`bun run format`, `bun run lint`, `bun run check` and `bun run test` run the
checks that CI runs.

## Music

The music and sound effects are written as [Sonic Pi](https://sonic-pi.net) code
in [`music`](music). After changing a piece, render it by name, for example with
`ruby music/render.rb title`. This needs:

- ffmpeg and SuperCollider: `apt install supercollider-server sc3-plugins-server`
- the Sonic Pi source code, for its synths, in `~/git/sonic-pi` or
  `SONIC_PI_ROOT`

## Hosting

Set the repository's Pages source to **GitHub Actions**. Every push to `main`
is then checked and deployed.

## How it works

- [`src/game/board.ts`](src/game/board.ts) holds all game rules and advances 60
  times per second.
- Each player runs only their own board, and sends garbage and pictures of the
  board to the others. Latency never affects your own controls.
- [Trystero](https://github.com/dmotz/trystero) uses public Nostr relays to
  introduce the players. The game itself doesn't pass through them.
- Every player is connected to all others. The one with the lowest id starts the
  match when everyone in the room is ready.
