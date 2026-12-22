<script setup lang="ts">
import { ORDER_VIEWS } from '@/lib/orderViews';
import { useOrders } from '@/stores/orders';

const orders = useOrders();
</script>

<!-- Counts and filters in one: the number that worries you is also the button that shows it. -->
<template>
  <div class="views" role="group" aria-label="Which orders to show">
    <button
      v-for="view in ORDER_VIEWS"
      :key="view.id"
      type="button"
      :class="[view.id, { clear: orders.summary && view.count(orders.summary.counts) === 0 }]"
      :aria-pressed="orders.viewId === view.id"
      @click="orders.show(view.id)"
    >
      <span class="count">{{ orders.summary ? view.count(orders.summary.counts) : '–' }}</span>
      {{ view.label }}
    </button>
  </div>
</template>

<style scoped>
/* Index tabs, as on the card files that planning offices used to run on. */
.views {
  display: flex;
  gap: 0.25rem;
  overflow-x: auto;
  scrollbar-width: none;
}
button {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.5rem 1rem 0.625rem;
  border: 0;
  border-radius: var(--radius) var(--radius) 0 0;
  background: #c4d4c8;
  white-space: nowrap;
}
button:hover {
  background: #dbe6dd;
}
button[aria-pressed='true'] {
  background: var(--panel);
  font-weight: 650;
}
button:focus-visible {
  outline-offset: -3px;
}
.count {
  font: 750 1.625rem/1 var(--print);
  font-variant-numeric: tabular-nums;
}
.overdue:not(.clear) .count {
  color: var(--late);
}
.at-risk:not(.clear) .count {
  color: var(--risk);
}

@media (max-width: 40rem) {
  .views {
    margin-inline: -1rem;
    padding-inline: 1rem;
  }
}
</style>
