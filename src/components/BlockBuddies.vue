<script setup lang="ts">
import { createBuddySprite } from "../art/blocks.ts";

const buddies = [0, 1, 2, 3, 4].map((color) =>
  createBuddySprite(color).toDataURL(),
);
</script>

<template>
  <div class="flex justify-center gap-[2%]" aria-hidden="true">
    <img
      v-for="(buddy, i) in buddies"
      :key="i"
      :src="buddy"
      alt=""
      class="w-[16%] [image-rendering:pixelated] motion-safe:animate-hop"
      :style="{ animationDelay: `${i * 0.13}s` }"
    />
  </div>
</template>
