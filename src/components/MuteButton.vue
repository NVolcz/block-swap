<script setup lang="ts">
import { isMuted } from "../audio/audio.ts";

function toggle(event: MouseEvent): void {
  isMuted.value = !isMuted.value;
  // Otherwise the swap keys would press the button again.
  (event.currentTarget as HTMLElement).blur();
}
</script>

<template>
  <button
    class="button button-blue grid place-items-center px-3 py-2"
    :aria-label="isMuted ? 'Turn sound on' : 'Turn sound off'"
    @click="toggle"
  >
    <svg
      viewBox="0 0 13 9"
      class="h-5"
      fill="currentColor"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <path d="M0 3h2V2h1V1h1V0h1v9H4V8H3V7H2V6H0z" />
      <path
        v-if="isMuted"
        d="M7 2h1v1h1v1h1V3h1V2h1v1h-1v1h-1v1h1v1h1v1h-1V6h-1V5H9v1H8v1H7V6h1V5h1V4H8V3H7z"
      />
      <path v-else d="M7 3h1v3H7zM9 1h1v1h1v5h-1v1H9V7h1V2H9z" />
    </svg>
  </button>
</template>
