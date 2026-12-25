<script setup lang="ts">
defineProps<{ label: string }>();
</script>

<template>
  <div class="frame bg-plate px-1 py-2 text-center md:py-3">
    <p class="font-arcade text-[8px] text-amber-300 uppercase md:text-xs">
      {{ label }}
    </p>
    <p class="font-arcade mt-2 text-sm text-pink-200 tabular-nums md:text-xl">
      <slot />
    </p>
  </div>
</template>
