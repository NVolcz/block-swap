<script setup lang="ts">
import { ref } from "vue";
import PlayField from "./PlayField.vue";

const emit = defineEmits<{ leave: [] }>();

const seed = ref(Date.now());
const isLost = ref(false);

function restart(): void {
  seed.value = Date.now();
  isLost.value = false;
}
</script>

<template>
  <PlayField
    :key="seed"
    :seed="seed"
    :stopped="false"
    :online="false"
    @lost="isLost = true"
    @leave="emit('leave')"
  >
    <template v-if="isLost" #result>
      <div class="grid justify-items-center gap-6">
        <h1 class="arcade-title text-2xl leading-normal">Game over</h1>
        <button class="button" @click="restart">Play again</button>
      </div>
    </template>
  </PlayField>
</template>
