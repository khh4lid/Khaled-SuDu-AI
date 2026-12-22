<script setup lang="ts">
import type { Order, OrderStatus } from '@shared/contracts';
import { computed } from 'vue';
import { formatDay, formatNumber } from '@/lib/format';
import DueDate from './DueDate.vue';
import PriorityScore from './PriorityScore.vue';
import StatusLabel from './StatusLabel.vue';

const props = defineProps<{ order: Order; today: string; showsPriority: boolean; isBusy: boolean }>();
const emit = defineEmits<{ changeStatus: [status: OrderStatus] }>();

/**
 * Start and Pause are one button that stays in the same place. A double click on Start can then
 * only pause the order again. It can never complete it, which could not be undone.
 */
const toggle = computed(() => {
  if (props.order.nextStatuses.includes('In Progress')) return { label: 'Start', status: 'In Progress' as const };
  if (props.order.nextStatuses.includes('Pending')) return { label: 'Pause', status: 'Pending' as const };
  return null;
});
const canComplete = computed(() => props.order.nextStatuses.includes('Completed'));
const orderName = computed(() => `${props.order.reference}, ${props.order.productName}`);

function change(status: OrderStatus) {
  if (!props.isBusy) emit('changeStatus', status);
}
</script>

<!-- The roles repeat what a table already says, because the phone layout changes how rows are displayed and browsers then drop the built-in ones. -->
<template>
  <tr role="row">
    <th role="rowheader" scope="row" class="reference">{{ order.reference }}</th>
    <td role="cell" class="product">{{ order.productName }}</td>
    <td role="cell" class="quantity">{{ formatNumber(order.quantity) }}<span class="unit"> units</span></td>
    <td role="cell" class="status-cell"><StatusLabel :status="order.status" /></td>
    <td role="cell" class="due"><DueDate :order="order" /></td>
    <td v-if="showsPriority" role="cell" class="priority"><PriorityScore :order="order" :today="today" /></td>
    <td role="cell" class="actions">
      <button
        v-if="canComplete"
        key="complete"
        type="button"
        class="button quiet compact"
        :aria-disabled="isBusy"
        :aria-label="`Complete ${orderName}`"
        @click="change('Completed')"
      >
        Complete
      </button>
      <button
        v-if="toggle"
        key="toggle"
        type="button"
        class="button quiet compact toggle"
        :class="{ secondary: toggle.label === 'Pause' }"
        :aria-disabled="isBusy"
        :aria-label="`${toggle.label} ${orderName}`"
        @click="change(toggle.status)"
      >
        {{ toggle.label }}
      </button>
      <span v-if="order.status === 'Completed'" class="finished">Finished {{ formatDay(order.updatedAt) }}</span>
    </td>
  </tr>
</template>

<style scoped>
tr {
  background: var(--panel);
}
tr:hover {
  background: #fff;
}
th,
td {
  padding: 0.5rem 0.75rem;
  border-top: 1px solid var(--line);
  text-align: left;
  vertical-align: middle;
  font-weight: 400;
}
th:first-child {
  padding-left: 1.25rem;
}
td:last-child {
  padding-right: 1.25rem;
}
.reference,
.quantity {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.product {
  font-weight: 650;
}
.quantity {
  text-align: right;
}
.unit {
  display: none;
}
.actions {
  text-align: right;
  white-space: nowrap;
}
.actions .button + .button {
  margin-left: 0.5rem;
}
.toggle {
  min-width: 5rem;
}
.secondary:not(:hover) {
  border-color: transparent;
}
.finished {
  color: var(--ink-soft);
}

@media (max-width: 60rem) {
  tr {
    display: grid;
    grid-template:
      'product   product  product'
      'reference quantity status'
      'due       due      due'
      'priority  actions  actions' / auto auto 1fr;
    align-items: center;
    gap: 0.375rem 1rem;
    padding: 0.875rem 1rem;
    border-top: 1px solid var(--line);
  }
  th,
  td,
  th:first-child,
  td:last-child {
    padding: 0;
    border: 0;
  }
  .product {
    grid-area: product;
    font-size: 1.125rem;
  }
  .reference {
    grid-area: reference;
  }
  .quantity {
    grid-area: quantity;
  }
  .unit {
    display: inline;
  }
  .status-cell {
    grid-area: status;
    text-align: right;
  }
  .due {
    grid-area: due;
  }
  .priority {
    grid-area: priority;
  }
  .actions {
    grid-area: actions;
  }
  .button.compact {
    min-height: 2.75rem;
  }
}
</style>
