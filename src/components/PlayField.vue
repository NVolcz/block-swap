<script setup lang="ts">
import {
  computed,
  onMounted,
  onUnmounted,
  ref,
  useTemplateRef,
  watch,
} from "vue";
import {
  Board,
  type BoardView,
  type GarbageSize,
  TICKS_PER_SECOND,
} from "../game/board.ts";
import type { Opponent } from "../game/match.ts";
import { KeyboardInput } from "../input/keyboard.ts";
import { PointerInput } from "../input/pointer.ts";
import { playMusic, playSound, setDanger } from "../audio/audio.ts";
import BoardCanvas from "./BoardCanvas.vue";
import HudPlate from "./HudPlate.vue";
import MuteButton from "./MuteButton.vue";
import OpponentBoard from "./OpponentBoard.vue";
import OpponentGrid from "./OpponentGrid.vue";

const props = defineProps<{
  seed: number;
  /** Stops the board, for example because all opponents lost. */
  stopped: boolean;
  /** Empty when playing alone. */
  opponents: Opponent[];
}>();
const emit = defineEmits<{
  attack: [garbage: GarbageSize];
  board: [view: BoardView];
  lost: [];
  leave: [];
}>();

const COUNTDOWN_TICKS = 3 * TICKS_PER_SECOND;
const TICK_MS = 1000 / TICKS_PER_SECOND;
/** After a longer pause, such as a hidden tab, the game continues where it was. */
const MAX_CATCH_UP_MS = 250;

/** Small boards look fine with fewer updates, which saves a lot of traffic. */
const ticksPerBoardUpdate = props.opponents.length > 3 ? 6 : 3;
const board = new Board(props.seed);
const keyboard = new KeyboardInput(board);
const pointer = new PointerInput(board);
const ownCanvas = useTemplateRef("ownCanvas");
const countdownTicks = ref(COUNTDOWN_TICKS);
const countdown = computed(() =>
  Math.ceil(countdownTicks.value / TICKS_PER_SECOND),
);
const isRaising = ref(false);
const seconds = ref(0);
const level = ref(1);
const time = computed(
  () =>
    `${Math.floor(seconds.value / 60)}:${String(seconds.value % 60).padStart(2, "0")}`,
);

let ticks = 0;
let frame = 0;
let previousTime = performance.now();
let unprocessedMs = 0;

function isRunning(): boolean {
  return !props.stopped && !board.lost;
}

function tick(): void {
  if (countdownTicks.value > 0) {
    if (countdownTicks.value % TICKS_PER_SECOND === 0) {
      playSound("countdown");
    }
    countdownTicks.value--;
    if (countdownTicks.value === 0) {
      playSound("go");
      playMusic("match");
    }
    return;
  }
  keyboard.tick();
  pointer.tick();
  if (isRaising.value) {
    board.raise();
  }
  board.tick();
  for (const { name, semitones } of board.takeSounds()) {
    playSound(name, semitones);
  }

  for (const garbage of board.takeAttacks()) {
    emit("attack", garbage);
  }
  if (board.lost || ticks++ % ticksPerBoardUpdate === 0) {
    emit("board", board.view());
  }
  if (board.lost) {
    finish("lose");
    emit("lost");
  }
}

function finish(jingle: "win" | "lose"): void {
  playMusic(undefined);
  playSound(jingle);
}

function onFrame(time: number): void {
  unprocessedMs = Math.min(
    unprocessedMs + Math.max(0, time - previousTime),
    MAX_CATCH_UP_MS,
  );
  previousTime = time;
  while (unprocessedMs >= TICK_MS && isRunning()) {
    unprocessedMs -= TICK_MS;
    tick();
  }
  const view = board.view();
  ownCanvas.value?.draw(view);
  seconds.value = Math.floor(view.elapsedTicks / TICKS_PER_SECOND);
  level.value = view.level;
  setDanger(view.inDanger);
  frame = requestAnimationFrame(onFrame);
}

function onKeyDown(event: KeyboardEvent): void {
  if (countdownTicks.value === 0 && isRunning()) {
    keyboard.press(event);
  }
}

function onKeyUp(event: KeyboardEvent): void {
  keyboard.release(event);
}

function onBlur(): void {
  keyboard.releaseAll();
}

watch(
  () => props.stopped,
  (isStopped) => {
    if (isStopped && !board.lost) {
      finish("win");
    }
  },
);

onMounted(() => {
  playMusic(undefined);
  // A focused button would otherwise react to the swap keys.
  (document.activeElement as HTMLElement | null)?.blur();
  addEventListener("keydown", onKeyDown);
  addEventListener("keyup", onKeyUp);
  addEventListener("blur", onBlur);
  frame = requestAnimationFrame(onFrame);
});
onUnmounted(() => {
  playMusic("title");
  removeEventListener("keydown", onKeyDown);
  removeEventListener("keyup", onKeyUp);
  removeEventListener("blur", onBlur);
  cancelAnimationFrame(frame);
});

defineExpose({
  receiveGarbage: (garbage: GarbageSize) => board.receiveGarbage(garbage),
});
</script>

<template>
  <main
    class="play-field grid h-full content-center justify-center gap-x-5 gap-y-4 p-3 md:gap-x-9"
    :class="{
      'is-duel': opponents.length === 1,
      'is-crowd': opponents.length > 1,
    }"
  >
    <div class="own relative self-start">
      <BoardCanvas
        ref="ownCanvas"
        side="own"
        class="touch-none select-none"
        aria-label="Your board"
        @pointerdown="pointer.press($event)"
        @pointermove="pointer.move($event)"
        @pointerup="pointer.release()"
        @pointercancel="pointer.release()"
      />
      <div
        v-if="countdown > 0"
        :key="countdown"
        class="pointer-events-none absolute inset-0 grid place-items-center"
      >
        <span class="arcade-title text-7xl">{{ countdown }}</span>
      </div>
      <div
        v-if="$slots.result"
        class="bg-ink/65 absolute inset-0 grid place-items-center p-4 text-center text-lg text-white"
      >
        <slot name="result" />
      </div>
    </div>

    <OpponentBoard
      v-if="opponents.length === 1"
      :opponent="opponents[0]!"
      class="opponents mb-3 md:mb-0"
    />
    <OpponentGrid
      v-else-if="opponents.length > 1"
      :opponents="opponents"
      class="opponents min-h-0"
    />

    <aside class="hud flex flex-col gap-4 md:justify-center md:gap-6">
      <p
        v-if="opponents.length > 0"
        class="arcade-title hidden text-center text-5xl md:block"
        aria-hidden="true"
      >
        VS
      </p>
      <HudPlate label="Time">{{ time }}</HudPlate>
      <HudPlate label="Speed">{{ level }}</HudPlate>
      <dl
        class="frame bg-plate hidden grid-cols-[auto_1fr] gap-x-3 gap-y-1 p-3 text-base text-indigo-100 pointer-fine:md:grid"
      >
        <dt class="text-amber-300">Arrows</dt>
        <dd>Move</dd>
        <dt class="text-amber-300">Space</dt>
        <dd>Swap</dd>
        <dt class="text-amber-300">Shift</dt>
        <dd>Raise</dd>
        <dt class="text-amber-300">Mouse</dt>
        <dd>Drag</dd>
      </dl>
      <MuteButton class="mt-auto md:mt-0" />
      <button
        class="button button-blue px-1 py-3 text-[10px]"
        @click="emit('leave')"
      >
        Leave
      </button>
      <button
        class="button grid h-28 touch-none place-items-center content-center gap-3 px-1 text-[10px] md:h-20 md:text-xs"
        @pointerdown="isRaising = true"
        @pointerup="isRaising = false"
        @pointercancel="isRaising = false"
        @pointerleave="isRaising = false"
        @contextmenu.prevent
      >
        <svg
          viewBox="0 0 9 7"
          class="w-7"
          fill="currentColor"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <path d="M4 0h1v1h1v1h1v1h1v1h1v1H6v2H3V5H0V4h1V3h1V2h1V1h1z" />
        </svg>
        Raise
      </button>
    </aside>
  </main>
</template>

<style scoped>
/* Phones: a large own board with everything else in a narrow side column. */
.play-field {
  --board: min(100vw - 7.5rem, (100dvh - 2rem) / 2);
  grid-template: "own hud" 1fr / var(--board) 4.5rem;
}

.play-field.is-duel {
  grid-template:
    "own opponents" auto
    "own hud" 1fr / var(--board) 4.5rem;
}

/* The opponents get the space above, which is at least 5.5rem tall. */
.play-field.is-crowd {
  --board: min(100vw - 7.5rem, (100dvh - 8.5rem) / 2);
  grid-template:
    "opponents opponents" minmax(0, 1fr)
    "own hud" auto / var(--board) 4.5rem;
}

.own {
  grid-area: own;
}

.opponents {
  grid-area: opponents;
}

.hud {
  grid-area: hud;
}

/* Larger screens: your board and the opponents with the status between them. */
@media (width >= 48rem) {
  .play-field,
  .play-field.is-crowd {
    --board: min((100vw - 17rem) / 2, (100dvh - 3rem) / 2);
  }

  .play-field {
    grid-template: "own hud" auto / var(--board) 11rem;
  }

  .play-field.is-duel {
    grid-template: "own hud opponents" auto / var(--board) 10rem var(--board);
  }

  .play-field.is-crowd {
    grid-template:
      "own hud opponents" calc(2 * var(--board))
      / var(--board) 10rem minmax(0, calc(2.1 * var(--board)));
  }
}
</style>
