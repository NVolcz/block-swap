<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from "vue";
import type { Opponent } from "../game/match.ts";
import OpponentBoard from "./OpponentBoard.vue";

/** Shows several opponents as large as the available space allows. */
const props = defineProps<{ opponents: Opponent[] }>();

const GAP = 12;
const NAME_HEIGHT = 20;

const area = useTemplateRef("area");
const size = ref({ width: 0, height: 0 });
const boardWidth = computed(() => {
  const { width, height } = size.value;
  const count = props.opponents.length;
  const widths = props.opponents.map((_, index) => {
    const columns = index + 1;
    const rows = Math.ceil(count / columns);
    const cellWidth = (width - GAP * (columns - 1)) / columns;
    const cellHeight = (height - GAP * (rows - 1)) / rows - NAME_HEIGHT;
    // Boards are twice as tall as they are wide.
    return Math.floor(Math.min(cellWidth, cellHeight / 2));
  });
  return Math.max(0, ...widths);
});

const resizeObserver = new ResizeObserver(([entry]) => {
  if (entry) {
    size.value = entry.contentRect;
  }
});

onMounted(() => resizeObserver.observe(area.value!));
onUnmounted(() => resizeObserver.disconnect());
</script>

<template>
  <div
    ref="area"
    class="flex flex-wrap content-center justify-center"
    :style="{ gap: `${GAP}px` }"
  >
    <OpponentBoard
      v-for="opponent in opponents"
      :key="opponent.id"
      :opponent="opponent"
      :style="{
        width: `${boardWidth}px`,
        marginBottom: `${NAME_HEIGHT}px`,
      }"
    />
  </div>
</template>
