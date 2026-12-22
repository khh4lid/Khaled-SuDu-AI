<script setup lang="ts">
import type { Order } from '@shared/contracts';
import { computed, useId } from 'vue';
import { explainPriority } from '@/lib/format';

const props = defineProps<{ order: Order; today: string }>();

const BARS = 5;
const score = computed(() => props.order.priority?.score ?? 0);
const filledBars = computed(() => Math.ceil((score.value / 100) * BARS));
const reasonId = useId();
</script>

<template>
  <div v-if="order.priority" class="priority-score">
    <button
      type="button"
      class="score"
      :popovertarget="reasonId"
      :aria-label="`Priority ${score} of 100 for ${order.reference}. Why?`"
    >
      <span class="number">{{ score }}</span>
      <span class="bars" aria-hidden="true">
        <span v-for="bar in BARS" :key="bar" :class="{ filled: bar <= filledBars }" />
      </span>
    </button>
    <div :id="reasonId" popover class="reason">{{ explainPriority(order, today) }}</div>
  </div>
</template>

<style scoped>
/* Every row uses the same anchor name, so each one keeps it to itself. */
.priority-score {
  anchor-scope: --score;
}
.score {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 2.25rem;
  margin: -0.25rem -0.5rem;
  padding: 0 0.5rem;
  border: 0;
  border-radius: var(--radius);
  background: none;
  anchor-name: --score;
}
.score:hover {
  background: var(--sunken);
}
.number {
  min-width: 1.5ch;
  font: 750 1.375rem/1 var(--print);
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.bars {
  display: flex;
  gap: 2px;
}
.bars span {
  width: 5px;
  height: 1rem;
  background: var(--line);
}
.bars .filled {
  background: var(--machine);
}
.reason {
  /* Without a width of its own, it would squeeze into the narrow space beside a score on a phone. */
  width: max-content;
  max-width: min(19rem, 100vw - 2rem);
  margin: 0;
  padding: 0.75rem 0.875rem;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
  background: var(--panel);
  color: var(--ink);
  inset: auto;
  margin-block: 0.375rem;
}
/* Beside its score where the browser can do that, in the middle of the screen where it cannot. */
@supports (position-area: bottom) {
  .reason {
    position-anchor: --score;
    position-area: bottom span-left;
    position-try-fallbacks:
      flip-inline,
      flip-block,
      flip-block flip-inline;
  }
}
@supports not (position-area: bottom) {
  .reason {
    margin: auto;
    inset: 0;
    height: fit-content;
  }
}
</style>
