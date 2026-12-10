<script setup lang="ts">
// FlarePush mark: a rising flare over a signal arc. Decorative — callers
// always render the product name next to it, so it stays aria-hidden.
withDefaults(defineProps<{ size?: number }>(), { size: 28 });
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center justify-center rounded-lg bg-primary text-inverted"
    :style="{ width: `${size}px`, height: `${size}px` }"
    aria-hidden="true"
  >
    <svg :width="size * 0.6" :height="size * 0.6" viewBox="0 0 24 24" fill="none">
      <path d="M12 3.5c.9 2.6 3.6 4.1 3.6 7.3a3.6 3.6 0 0 1-7.2 0c0-1.5.7-2.5 1.5-3.4.2 1.2.9 2 1.8 2.2-.5-2.2-.4-4.3.3-6.1Z" fill="currentColor" />
      <path d="M5 17.5a10 10 0 0 1 14 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".55" />
      <path d="M8 20.5a5.6 5.6 0 0 1 8 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".8" />
    </svg>
  </span>
</template>
