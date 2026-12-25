<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from "vue";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  drawBoard,
  type Side,
} from "../art/draw-board.ts";
import type { BoardView } from "../game/board.ts";

const props = defineProps<{ side: Side }>();

const canvas = useTemplateRef("canvas");
let scale = 1;
let latest: BoardView | undefined;

function draw(view: BoardView): void {
  latest = view;
  const context = canvas.value?.getContext("2d");
  if (context) {
    drawBoard(context, view, props.side, scale);
  }
}

const resizeObserver = new ResizeObserver(([entry]) => {
  if (!canvas.value || !entry) {
    return;
  }
  // A whole number keeps every art pixel the same size.
  scale = Math.max(
    1,
    Math.ceil((entry.contentRect.width * devicePixelRatio) / BOARD_WIDTH),
  );
  canvas.value.width = BOARD_WIDTH * scale;
  canvas.value.height = BOARD_HEIGHT * scale;
  if (latest) {
    draw(latest);
  }
});

onMounted(() => resizeObserver.observe(canvas.value!));
onUnmounted(() => resizeObserver.disconnect());

defineExpose({ draw });
</script>

<template>
  <canvas
    ref="canvas"
    class="frame bg-plate block aspect-1/2 w-full"
    :class="{ 'frame-pink': side === 'opponent' }"
  />
</template>
