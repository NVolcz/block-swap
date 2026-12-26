<script setup lang="ts">
import { useTemplateRef, watch } from "vue";
import type { Opponent } from "../game/match.ts";
import BoardCanvas from "./BoardCanvas.vue";

const props = defineProps<{ opponent: Opponent }>();

const canvas = useTemplateRef("canvas");

watch(
  () => props.opponent.board,
  (view) => view && canvas.value?.draw(view),
);
</script>

<template>
  <div class="@container relative">
    <BoardCanvas
      ref="canvas"
      side="opponent"
      class="[--px:2px]"
      :class="{ 'brightness-50 grayscale': opponent.isOut }"
      :aria-label="`${opponent.name}'s board`"
    />
    <span
      v-if="opponent.isOut"
      class="font-arcade absolute inset-0 grid place-items-center text-[clamp(8px,16cqw,32px)] text-white uppercase"
    >
      Out
    </span>
    <!-- Outside the layout, so that a single opponent's board lines up with yours. -->
    <p
      class="absolute inset-x-0 top-full mt-1 overflow-hidden text-center whitespace-nowrap text-xs leading-4 text-white"
    >
      {{ opponent.name }}
    </p>
  </div>
</template>
