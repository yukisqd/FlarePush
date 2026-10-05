<script setup lang="ts">
definePageMeta({
  middleware: ['auth'],
});
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-3xl font-bold tracking-tight">Dashboard</h1>
      <p class="text-gray-500 dark:text-gray-400">Welcome to FlarePush Admin Panel</p>
    </div>
  </div>
</template>
