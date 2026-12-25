<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from "vue";
import { DAY, drawScene } from "../art/scene.ts";

const CSS_PIXELS_PER_PIXEL = 4;

const canvas = useTemplateRef("canvas");

const resizeObserver = new ResizeObserver(([entry]) => {
  const context = canvas.value?.getContext("2d");
  if (!context || !entry) {
    return;
  }
  const width = Math.ceil(entry.contentRect.width / CSS_PIXELS_PER_PIXEL);
  const height = Math.ceil(entry.contentRect.height / CSS_PIXELS_PER_PIXEL);
  context.canvas.width = width;
  context.canvas.height = height;
  drawScene(context, DAY, width, height);
});

onMounted(() => resizeObserver.observe(canvas.value!));
onUnmounted(() => resizeObserver.disconnect());
</script>

<template>
  <canvas
    ref="canvas"
    class="fixed inset-0 -z-10 size-full [image-rendering:pixelated]"
    aria-hidden="true"
  />
</template>
