<script setup lang="ts">
import type { OrderSort } from '@shared/contracts';
import { ref, useTemplateRef, watch } from 'vue';
import { formatNumber } from '@/lib/format';
import { useOrders } from '@/stores/orders';
import OrderTable from './OrderTable.vue';
import OrderViewTabs from './OrderViewTabs.vue';

const orders = useOrders();
const list = useTemplateRef('list');

const SORT_LABELS: Record<OrderSort, string> = {
  priority: 'Most urgent first',
  dueDate: 'Due soonest first',
  '-dueDate': 'Due latest first',
  '-quantity': 'Largest quantity first',
  quantity: 'Smallest quantity first',
  '-updatedAt': 'Changed most recently',
};

const TYPING_PAUSE_MS = 200;
const searchText = ref(orders.search);
let typingTimer: ReturnType<typeof setTimeout> | undefined;
watch(searchText, (text) => {
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => orders.searchFor(text), TYPING_PAUSE_MS);
});
</script>

<template>
  <section id="orders" ref="list" class="orders" tabindex="-1" aria-labelledby="orders-heading">
    <h2 id="orders-heading" class="visually-hidden">Orders</h2>
    <div class="controls">
      <OrderViewTabs />
      <div class="search">
        <label for="search">Search</label>
        <input id="search" v-model="searchText" type="search" placeholder="Product or order ID" autocomplete="off" />
      </div>
    </div>

    <div class="panel">
      <div class="sort">
        <label for="sort">Sort</label>
        <select
          id="sort"
          :value="orders.sort"
          @change="orders.sortBy(($event.target as HTMLSelectElement).value as OrderSort)"
        >
          <option v-for="(label, value) in SORT_LABELS" :key="value" :value="value">{{ label }}</option>
        </select>
      </div>

      <div v-if="orders.problem" class="message" role="alert">
        <p>{{ orders.problem }}</p>
        <button type="button" class="button" @click="orders.load()">Try again</button>
      </div>
      <template v-else>
        <OrderTable v-if="orders.orders.length > 0" @focus-lost="list?.focus()" />
        <p v-else-if="orders.isLoading" class="message">Loading orders…</p>
        <p v-else-if="orders.search" class="message">
          No {{ orders.view.label.toLowerCase() }} orders match “{{ orders.search }}”.
        </p>
        <p v-else class="message">{{ orders.view.whenEmpty }}</p>

        <div v-if="orders.orders.length > 0" class="footer">
          <p role="status">
            Showing {{ formatNumber(orders.orders.length) }} of {{ formatNumber(orders.total) }} orders
          </p>
          <button v-if="orders.nextCursor" type="button" class="button quiet" @click="orders.loadMore()">
            Show more
          </button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.orders:focus {
  outline: none;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
}
.search {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  margin-bottom: 0.5rem;
  font-weight: 600;
}
.search input {
  width: 15rem;
  min-height: 2.5rem;
  padding: 0 0.75rem;
  border: 1.5px solid var(--line-strong);
  border-radius: var(--radius);
  background: var(--panel);
  font-weight: 400;
}
.search input::placeholder {
  color: #5d7567;
  opacity: 1;
}
.panel {
  border-radius: 0 var(--radius) var(--radius) var(--radius);
  background: var(--panel);
}
.sort {
  display: none;
}
.message {
  display: grid;
  justify-items: start;
  gap: 1rem;
  padding: 3rem 1.25rem;
}
.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 4rem;
  padding: 0.5rem 1.25rem;
  border-top: 1px solid var(--line);
  color: var(--ink-soft);
}

@media (max-width: 60rem) {
  .sort {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.875rem 1rem;
    font-weight: 600;
  }
  .sort select {
    flex: 1;
    min-height: 2.75rem;
    padding: 0 0.5rem;
    border: 1.5px solid var(--line-strong);
    border-radius: var(--radius);
    background: #fff;
    font-weight: 400;
  }
}
@media (max-width: 40rem) {
  .controls {
    flex-flow: column-reverse nowrap;
    align-items: stretch;
  }
  .search {
    margin-bottom: 0;
  }
  .search input {
    flex: 1;
    min-width: 0;
    min-height: 2.75rem;
  }
}
</style>
