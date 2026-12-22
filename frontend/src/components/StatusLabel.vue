<script setup lang="ts">
import type { OrderStatus } from '@shared/contracts';

defineProps<{ status: OrderStatus }>();
</script>

<!-- Shape and text carry the meaning. Colour stays free for orders that need attention. -->
<template>
  <span class="status" :class="{ done: status === 'Completed' }">
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" />
      <path v-if="status === 'In Progress'" class="filled" d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" />
      <path v-if="status === 'Completed'" d="m5 8.25 2.1 2.1L11 6" />
    </svg>
    {{ status }}
  </span>
</template>

<style scoped>
.status {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  vertical-align: middle;
  white-space: nowrap;
}
.done {
  color: var(--ink-soft);
}
svg {
  flex: none;
  width: 1rem;
  height: 1rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
}
.filled {
  fill: currentColor;
  stroke: none;
}
</style>
