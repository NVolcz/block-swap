<script setup lang="ts">
import QrcodeVue from "qrcode.vue";
import {
  computed,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  useTemplateRef,
} from "vue";
import type { BoardView, GarbageSize } from "../game/board.ts";
import { seedFrom } from "../game/random.ts";
import { type GameRoom, joinGameRoom, type Message } from "../net/room.ts";
import BlockBuddies from "./BlockBuddies.vue";
import MenuPanel from "./MenuPanel.vue";
import PlayField from "./PlayField.vue";

const props = defineProps<{ code: string }>();
const emit = defineEmits<{ leave: [] }>();

type Connection = "waiting" | "connected" | "full" | "failed";

const connection = ref<Connection>("waiting");
const opponentLeft = ref(false);
/** 0 until the first round starts. Part of the seed, so both get the same blocks. */
const round = ref(0);
const isReady = ref(false);
const isOpponentReady = ref(false);
const hasLost = ref(false);
const hasOpponentLost = ref(false);
const opponentBoard = shallowRef<BoardView>();
const playField = useTemplateRef("playField");
const isCopied = ref(false);

const isFinished = computed(() => hasLost.value || hasOpponentLost.value);
const result = computed(() => {
  if (hasLost.value && hasOpponentLost.value) {
    return "Draw!";
  }
  return hasLost.value ? "You lost" : "You won!";
});
const seed = computed(() => seedFrom(`${props.code}/${round.value}`));
const link = location.href;
const canShare = "share" in navigator;

let room: GameRoom | undefined;

function reset(): void {
  round.value = 0;
  isReady.value = false;
  isOpponentReady.value = false;
}

function ready(): void {
  isReady.value = true;
  room?.send({ type: "ready" });
  startWhenBothReady();
}

function startWhenBothReady(): void {
  if (!isReady.value || !isOpponentReady.value) {
    return;
  }
  isReady.value = false;
  isOpponentReady.value = false;
  hasLost.value = false;
  hasOpponentLost.value = false;
  opponentBoard.value = undefined;
  round.value++;
}

function onMessage(message: Message): void {
  switch (message.type) {
    case "ready":
      isOpponentReady.value = true;
      startWhenBothReady();
      break;
    case "board":
      opponentBoard.value = message.view;
      break;
    case "attack":
      playField.value?.receiveGarbage(message.garbage);
      break;
    case "lost":
      hasOpponentLost.value = true;
      break;
  }
}

function sendAttack(garbage: GarbageSize): void {
  room?.send({ type: "attack", garbage });
}

function sendBoard(view: BoardView): void {
  room?.send({ type: "board", view });
}

function lose(): void {
  hasLost.value = true;
  room?.send({ type: "lost" });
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

onMounted(() => {
  room = joinGameRoom(props.code, {
    onJoin: () => {
      reset();
      opponentLeft.value = false;
      connection.value = "connected";
    },
    onLeave: () => {
      reset();
      opponentLeft.value = true;
      connection.value = "waiting";
    },
    onMessage,
    onFull: () => (connection.value = "full"),
    onConnectionFailed: () => (connection.value = "failed"),
  });
});
onUnmounted(() => room?.leave());
</script>

<template>
  <PlayField
    v-if="round > 0"
    ref="playField"
    :key="round"
    :seed="seed"
    :stopped="isFinished"
    :opponent-board="opponentBoard"
    online
    @attack="sendAttack"
    @board="sendBoard"
    @lost="lose"
    @leave="emit('leave')"
  >
    <template v-if="isFinished" #result>
      <div class="grid justify-items-center gap-6" role="status">
        <h1 class="arcade-title text-2xl leading-normal">{{ result }}</h1>
        <p v-if="isOpponentReady">Your opponent wants a rematch.</p>
        <button class="button" :disabled="isReady" @click="ready">
          {{ isReady ? "Waiting…" : "Play again" }}
        </button>
      </div>
    </template>
  </PlayField>

  <MenuPanel v-else>
    <div class="contents" role="status">
      <template v-if="connection === 'connected'">
        <BlockBuddies class="w-full pt-4" />
        <h1 class="font-arcade text-base leading-relaxed uppercase">
          Opponent connected
        </h1>
        <p>
          {{
            isOpponentReady
              ? "Your opponent is ready."
              : "The game starts when you are both ready."
          }}
        </p>
        <button class="button" :disabled="isReady" @click="ready">
          {{ isReady ? "Waiting for opponent…" : "I'm ready" }}
        </button>
      </template>

      <template v-else-if="connection === 'full'">
        <h1 class="font-arcade text-base leading-relaxed uppercase">
          This game is full
        </h1>
        <p>Two players are already in it.</p>
      </template>

      <template v-else>
        <h1 class="font-arcade text-base leading-relaxed uppercase">
          {{ opponentLeft ? "Your opponent left" : "Invite someone" }}
        </h1>
        <p v-if="connection === 'failed'" class="font-bold text-rose-800">
          Couldn't connect to the other player. Try joining the same Wi-Fi.
        </p>
        <p>
          Scan the code or open the link on the other device. The game connects
          by itself.
        </p>
        <QrcodeVue
          :value="link"
          :size="200"
          :margin="2"
          render-as="svg"
          class="frame"
          aria-label="QR code with the invite link"
        />
        <button class="button" @click="shareLink">
          {{ canShare ? "Share link" : isCopied ? "Link copied" : "Copy link" }}
        </button>
      </template>

      <button class="button button-blue" @click="emit('leave')">Leave</button>
    </div>
  </MenuPanel>
</template>
