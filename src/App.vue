<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { playMusic } from "./audio/audio.ts";
import BlockBuddies from "./components/BlockBuddies.vue";
import GameLogo from "./components/GameLogo.vue";
import MuteButton from "./components/MuteButton.vue";
import OnlineGame from "./components/OnlineGame.vue";
import PixelScene from "./components/PixelScene.vue";
import PracticeGame from "./components/PracticeGame.vue";
import { createRoomCode } from "./net/room.ts";

/** The hash is a room code, `practice`, or empty on the start page. */
const page = ref(currentPage());

function currentPage(): string {
  return location.hash.slice(1);
}

function onHashChange(): void {
  page.value = currentPage();
}

function open(newPage: string): void {
  location.hash = newPage;
}

onMounted(() => {
  addEventListener("hashchange", onHashChange);
  playMusic("title");
});
onUnmounted(() => removeEventListener("hashchange", onHashChange));
</script>

<template>
  <PracticeGame v-if="page === 'practice'" @leave="open('')" />
  <OnlineGame v-else-if="page" :key="page" :code="page" @leave="open('')" />
  <main
    v-else
    class="flex min-h-full flex-col items-center justify-between gap-8 px-6 pt-24 sm:pt-[8dvh] pb-[5dvh] text-center"
  >
    <PixelScene />
    <MuteButton class="absolute top-5 right-5" />
    <GameLogo />
    <div class="grid w-full max-w-xs gap-5">
      <button class="button" @click="open(createRoomCode())">
        Play with a friend
      </button>
      <button class="button button-blue" @click="open('practice')">
        Practice
      </button>
    </div>
    <BlockBuddies class="w-full max-w-md" />
  </main>
</template>
