<script setup lang="ts">
const letters = [
  { letter: "B", color: "#e8304f" },
  { letter: "L", color: "#1496bc" },
  { letter: "O", color: "#d08a0c" },
  { letter: "C", color: "#209a3c" },
  { letter: "K", color: "#a648e8" },
];
</script>

<template>
  <h1 aria-label="Block Swap" class="grid justify-items-center gap-5">
    <span class="flex gap-2 sm:gap-3" aria-hidden="true">
      <span
        v-for="({ letter, color }, i) in letters"
        :key="letter"
        class="logo-tile font-arcade grid size-12 place-items-center text-2xl text-white sm:size-18 sm:text-4xl"
        :class="i % 2 ? 'translate-y-1 rotate-3' : '-translate-y-1 -rotate-3'"
        :style="{ backgroundColor: color }"
      >
        {{ letter }}
      </span>
    </span>
    <span
      class="arcade-title -rotate-2 text-6xl leading-none sm:text-8xl"
      aria-hidden="true"
    >
      Swap
    </span>
  </h1>
</template>

<style scoped>
.logo-tile {
  padding-left: 0.1em;
  text-shadow: 0 3px rgb(11 8 32 / 0.6);
  box-shadow:
    inset 4px 4px rgb(255 255 255 / 0.55),
    inset -4px -4px rgb(11 8 32 / 0.35),
    0 -4px var(--color-ink),
    -4px 0 var(--color-ink),
    0 4px var(--color-ink),
    4px 0 var(--color-ink),
    0 8px rgb(11 8 32 / 0.4);
}
</style>
