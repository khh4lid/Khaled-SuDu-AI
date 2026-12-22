<script setup lang="ts">
import { useNotices } from '@/stores/notices';

const notices = useNotices();
</script>

<!-- Always on the page, even when empty: screen readers only announce changes to a region they already know. -->
<template>
  <div class="notices" role="status" aria-live="polite">
    <TransitionGroup name="notice">
      <p v-for="notice in notices.notices" :key="notice.id" :class="notice.tone">
        {{ notice.text }}
        <button type="button" aria-label="Dismiss message" @click="notices.dismiss(notice.id)">
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2 2 8 8m0-8-8 8" /></svg>
        </button>
      </p>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.notices {
  position: fixed;
  z-index: 10;
  bottom: 1.25rem;
  left: 50%;
  display: grid;
  gap: 0.5rem;
  width: max-content;
  max-width: calc(100vw - 2rem);
  translate: -50% 0;
}
p {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.5rem 0.5rem 0.5rem 1rem;
  border-radius: var(--radius);
  background: var(--ink);
  color: var(--panel);
}
.problem {
  background: var(--late);
}
button {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: var(--radius);
  background: none;
}
button:hover {
  background: rgb(255 255 255 / 0.15);
}
button:focus-visible {
  outline-color: currentColor;
}
svg {
  width: 0.75rem;
  stroke: currentColor;
  stroke-width: 1.75;
}
.notice-enter-active {
  transition: all 240ms ease-out;
}
.notice-enter-from {
  transform: translateY(1rem);
  opacity: 0;
}
</style>
