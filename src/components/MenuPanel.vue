<template>
  <main class="grid min-h-full place-items-center p-6 text-center">
    <div
      class="frame menu-panel grid w-full max-w-sm justify-items-center gap-5 p-6 text-lg leading-snug"
    >
      <slot />
    </div>
  </main>
</template>

<style scoped>
.menu-panel {
  background:
    linear-gradient(45deg, #00000008 25% 50%, #0000 50% 75%, #00000008 75%) 0
      0 / 48px 48px,
    #d6cdfa;
}
</style>
