<script setup lang="ts">
import QrcodeVue from "qrcode.vue";
import {
  computed,
  onMounted,
  onUnmounted,
  reactive,
  ref,
  shallowReactive,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import type { GarbageSize } from "../game/board.ts";
import { type Opponent, opponentIds, takeTarget } from "../game/match.ts";
import {
  type GameRoom,
  joinGameRoom,
  MAX_PLAYERS,
  type Message,
  type Profile,
} from "../net/room.ts";
import { MAX_NAME_LENGTH, playerName } from "../player-name.ts";
import MenuPanel from "./MenuPanel.vue";
import PlayField from "./PlayField.vue";

type Match = {
  seed: number;
  opponents: Opponent[];
  /** The same opponents, in the order in which they get the next attacks. */
  targets: Opponent[];
};

const props = defineProps<{ code: string }>();
const emit = defineEmits<{ leave: [] }>();

const problem = ref<"full" | "failed">();
const hasEveryoneLeft = ref(false);
const self = ref("");
/** Everyone else in the room, by id. */
const others = reactive(new Map<string, Profile>());
const isReady = ref(false);
/** The current match, or the last one until the next starts. */
const match = shallowRef<Match>();
/** Set when you are out: 2 for the runner-up, and so on. */
const place = ref<number>();
const playField = useTemplateRef("playField");
const isCopied = ref(false);

const opponentsInPlay = computed(
  () => match.value?.opponents.filter(({ isOut }) => !isOut) ?? [],
);
const isMatchOver = computed(
  () => opponentsInPlay.value.length + (place.value === undefined ? 1 : 0) <= 1,
);
const result = computed(() => {
  if (place.value === undefined) {
    return "You won!";
  }
  const winner = opponentsInPlay.value[0];
  return winner ? `${winner.name} won!` : "Draw!";
});

const profile = computed<Profile>(() => ({
  name: playerName.value.trim() || "Player",
  state: isReady.value
    ? "ready"
    : match.value && !isMatchOver.value
      ? "playing"
      : "idle",
}));
const isOtherMatchRunning = computed(() =>
  [...others.values()].some(({ state }) => state === "playing"),
);
const waitingFor = computed(() => {
  const names = [...others.values()]
    .filter(({ state }) => state !== "ready")
    .map(({ name }) => name);
  return names.length > 3 ? `${names.length} players` : names.join(", ");
});
/** One player decides when to start and who is in, so that all agree. */
const shouldStart = computed(
  () =>
    isReady.value &&
    others.size > 0 &&
    waitingFor.value === "" &&
    [...others.keys()].every((id) => self.value < id),
);

const link = location.href;
const canShare = "share" in navigator;

let room: GameRoom | undefined;

watch(profile, (newProfile) =>
  room?.send({ type: "profile", profile: newProfile }),
);

watch(shouldStart, (should) => {
  if (should) {
    const seed = Date.now();
    const players = [self.value, ...others.keys()];
    room?.send({ type: "start", seed, players });
    startMatch(seed, players);
  }
});

function startMatch(seed: number, players: string[]): void {
  const opponents = opponentIds(players, self.value).map((id) =>
    shallowReactive<Opponent>({
      id,
      name: others.get(id)?.name ?? "",
      board: undefined,
      isOut: !others.has(id),
    }),
  );
  match.value = { seed, opponents, targets: [...opponents] };
  place.value = undefined;
  isReady.value = false;
}

function opponentWithId(id: string): Opponent | undefined {
  return match.value?.opponents.find((opponent) => opponent.id === id);
}

function markOut(id: string): void {
  const opponent = opponentWithId(id);
  if (opponent) {
    opponent.isOut = true;
  }
}

function onMessage(message: Message, from: string): void {
  switch (message.type) {
    case "profile":
      others.set(from, message.profile);
      problem.value = undefined;
      hasEveryoneLeft.value = false;
      break;
    case "start":
      if (message.players.includes(self.value)) {
        startMatch(message.seed, message.players);
      }
      break;
    case "attack":
      playField.value?.receiveGarbage(message.garbage);
      break;
    case "lost":
      markOut(from);
      break;
  }
}

function onLeave(id: string): void {
  others.delete(id);
  markOut(id);
  if (others.size === 0) {
    match.value = undefined;
    isReady.value = false;
    hasEveryoneLeft.value = true;
  }
}

function sendAttack(garbage: GarbageSize): void {
  const target = match.value && takeTarget(match.value.targets);
  if (target) {
    room?.send({ type: "attack", garbage }, target.id);
  }
}

function lose(): void {
  place.value = opponentsInPlay.value.length + 1;
  room?.send({ type: "lost" });
}

function ordinal(number: number): string {
  return `${number}${["th", "st", "nd", "rd"][number] ?? "th"}`;
}

async function shareLink(): Promise<void> {
  if (canShare) {
    // Rejects when the player closes the share sheet, which is fine.
    await navigator.share({ title: "Block Swap", url: link }).catch(() => {});
    return;
  }
  await navigator.clipboard.writeText(link);
  isCopied.value = true;
}

onMounted(async () => {
  room = joinGameRoom(props.code, {
    onJoin: (id) => room?.send({ type: "profile", profile: profile.value }, id),
    onLeave,
    onMessage,
    onBoard: (view, from) => {
      const opponent = opponentWithId(from);
      if (opponent) {
        opponent.board = view;
      }
    },
    onFull: () => (problem.value = "full"),
    onConnectionFailed: () => (problem.value = "failed"),
  });
  self.value = await room.self;
});
onUnmounted(() => room?.leave());
</script>

<template>
  <PlayField
    v-if="match"
    ref="playField"
    :key="match.seed"
    :seed="match.seed"
    :stopped="isMatchOver"
    :opponents="match.opponents"
    @attack="sendAttack"
    @board="room?.sendBoard($event)"
    @lost="lose"
    @leave="emit('leave')"
  >
    <template v-if="isMatchOver || place" #result>
      <div class="grid w-full justify-items-center gap-6" role="status">
        <h1
          class="arcade-title max-w-full text-2xl leading-normal wrap-anywhere"
        >
          {{ isMatchOver ? result : "You're out" }}
        </h1>
        <p v-if="place && match.opponents.length > 1 && result !== 'Draw!'">
          You came {{ ordinal(place) }}.
        </p>
        <p v-if="!isMatchOver">
          {{ opponentsInPlay.length }} players are still going.
        </p>
        <template v-else>
          <button class="button" :disabled="isReady" @click="isReady = true">
            {{ isReady ? "Waiting…" : "Play again" }}
          </button>
          <p v-if="isReady">Waiting for {{ waitingFor }}</p>
        </template>
      </div>
    </template>
  </PlayField>

  <MenuPanel v-else>
    <template v-if="problem === 'full'">
      <h1 class="font-arcade text-base leading-relaxed uppercase">
        This game is full
      </h1>
      <p>{{ MAX_PLAYERS }} players are already in it.</p>
    </template>

    <template v-else>
      <div role="status">
        <h1 class="font-arcade text-base leading-relaxed uppercase">
          {{
            others.size > 0
              ? `${others.size + 1} players`
              : hasEveryoneLeft
                ? "Everyone left"
                : "Invite friends"
          }}
        </h1>
      </div>

      <label class="grid w-full gap-1">
        Your name
        <input
          v-model="playerName"
          class="bg-white px-3 py-2 text-center"
          :maxlength="MAX_NAME_LENGTH"
          autocomplete="off"
          spellcheck="false"
        />
      </label>

      <template v-if="others.size > 0">
        <ul class="grid w-full grid-cols-2 gap-2" aria-label="Other players">
          <li
            v-for="[id, { name, state }] in others"
            :key="id"
            class="min-w-0 px-2 py-1 text-white"
            :class="state === 'ready' ? 'bg-emerald-800' : 'bg-plate'"
          >
            <span class="block truncate">{{ name }}</span>
            <span class="block text-sm opacity-80">
              {{
                { idle: "Not ready", ready: "Ready", playing: "Playing" }[state]
              }}
            </span>
          </li>
        </ul>
        <button class="button" :disabled="isReady" @click="isReady = true">
          {{ isReady ? "Waiting for others…" : "I'm ready" }}
        </button>
        <p>
          {{
            isOtherMatchRunning
              ? "A match is being played. You can join the next one."
              : "The game starts when everyone is ready."
          }}
        </p>
      </template>

      <p
        v-if="problem === 'failed'"
        class="font-bold text-rose-800"
        role="alert"
      >
        Couldn't connect to the other player. Try joining the same Wi-Fi.
      </p>
      <template v-if="others.size + 1 < MAX_PLAYERS">
        <p>
          Scan the code or open the link on another device to join. Up to
          {{ MAX_PLAYERS }} can play.
        </p>
        <QrcodeVue
          :value="link"
          :size="others.size > 0 ? 140 : 200"
          :margin="2"
          render-as="svg"
          class="frame"
          aria-label="QR code with the invite link"
        />
        <button class="button" @click="shareLink">
          {{ canShare ? "Share link" : isCopied ? "Link copied" : "Copy link" }}
        </button>
      </template>
    </template>

    <button class="button button-blue" @click="emit('leave')">Leave</button>
  </MenuPanel>
</template>
