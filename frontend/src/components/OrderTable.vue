<script setup lang="ts">
import type { OrderSort } from '@shared/contracts';
import { computed, onBeforeUnmount, useTemplateRef } from 'vue';
import { useOrders } from '@/stores/orders';
import OrderRow from './OrderRow.vue';

const emit = defineEmits<{ focusLost: [] }>();
const orders = useOrders();
const today = computed(() => orders.summary?.today ?? '');

interface Column {
  label: string;
  className?: string;
  /** What a click sorts by, and what a second click on the same column does. */
  sorts?: [OrderSort, OrderSort?];
}
const ALL_COLUMNS: Column[] = [
  { label: 'Order ID' },
  { label: 'Product name' },
  { label: 'Quantity', className: 'quantity', sorts: ['-quantity', 'quantity'] },
  { label: 'Status' },
  { label: 'Due date', sorts: ['dueDate', '-dueDate'] },
  { label: 'Priority', sorts: ['priority'] },
];
// Completed orders have no priority, so that view leaves the column out.
const showsPriority = computed(() => orders.viewId !== 'completed');
const columns = computed(() => ALL_COLUMNS.filter(({ label }) => label !== 'Priority' || showsPriority.value));

function ariaSort({ sorts }: Column) {
  if (!sorts?.includes(orders.sort)) return undefined;
  return orders.sort.startsWith('-') || orders.sort === 'priority' ? 'descending' : 'ascending';
}

function sortByColumn({ sorts }: Column) {
  const [first, second] = sorts!;
  void orders.sortBy(orders.sort === first && second ? second : first);
}

// An order can leave the list when its status changes, and take the focused button with it. The list
// then takes the focus itself, so that keyboard users are not sent back to the top of the page.
const table = useTemplateRef('table');
let focusIsLeaving = false;

function beforeRowLeaves(row: Element) {
  focusIsLeaving ||= row.contains(document.activeElement);
}
function afterRowLeft() {
  if (focusIsLeaving) emit('focusLost');
  focusIsLeaving = false;
}
onBeforeUnmount(() => {
  if (table.value?.contains(document.activeElement)) emit('focusLost');
});
</script>

<template>
  <table ref="table" role="table" :aria-busy="orders.isLoading">
    <caption class="visually-hidden">
      {{
        orders.view.label
      }}
      orders
    </caption>
    <thead role="rowgroup">
      <tr role="row">
        <th
          v-for="column in columns"
          :key="column.label"
          role="columnheader"
          scope="col"
          :class="column.className"
          :aria-sort="ariaSort(column)"
        >
          <button v-if="column.sorts" type="button" @click="sortByColumn(column)">
            {{ column.label }}
            <svg v-if="ariaSort(column)" viewBox="0 0 10 10" aria-hidden="true" :class="ariaSort(column)">
              <path d="M5 1.5 9 8H1z" />
            </svg>
          </button>
          <template v-else>{{ column.label }}</template>
        </th>
        <th role="columnheader" scope="col"><span class="visually-hidden">Actions</span></th>
      </tr>
    </thead>
    <!-- Rows glide to their new place when the ranking changes. The key stops that between views. -->
    <TransitionGroup
      :key="`${orders.viewId} ${orders.sort}`"
      tag="tbody"
      name="row"
      role="rowgroup"
      @before-leave="beforeRowLeaves"
      @after-leave="afterRowLeft"
    >
      <OrderRow
        v-for="order in orders.orders"
        :key="order.id"
        :class="{ newest: order.id === orders.newestId }"
        :order="order"
        :today="today"
        :shows-priority="showsPriority"
        :is-busy="orders.busyIds.has(order.id)"
        @change-status="orders.changeStatus(order, $event)"
      />
    </TransitionGroup>
  </table>
</template>

<style scoped>
table {
  width: 100%;
  border-collapse: collapse;
}
thead th {
  padding: 0.625rem 0.75rem;
  color: var(--ink-soft);
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}
thead th:first-child {
  padding-left: 1.25rem;
}
thead .quantity {
  text-align: right;
}
thead button {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  margin: -0.25rem -0.375rem;
  padding: 0.25rem 0.375rem;
  border: 0;
  border-radius: var(--radius);
  background: none;
  font-weight: inherit;
}
thead button:hover {
  background: var(--sunken);
}
thead [aria-sort] button {
  color: var(--ink);
}
thead svg {
  width: 0.625rem;
  height: 0.625rem;
  fill: currentColor;
}
thead .descending {
  rotate: 180deg;
}

.row-move {
  transition: transform var(--glide);
}
.row-leave-active {
  display: none;
}
.newest {
  animation: arrive 2.4s ease-out;
}
@keyframes arrive {
  0%,
  40% {
    background: var(--tag);
  }
}

@media (max-width: 60rem) {
  table,
  table :deep(tbody) {
    display: block;
  }
  thead {
    display: none;
  }
}
</style>
