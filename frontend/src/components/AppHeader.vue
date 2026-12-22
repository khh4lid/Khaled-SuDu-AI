<script setup lang="ts">
import { formatLongDay } from '@/lib/format';
import { useOrders } from '@/stores/orders';
import { useSession } from '@/stores/session';
import TaktMark from './TaktMark.vue';

defineProps<{ isLive: boolean }>();

const session = useSession();
const orders = useOrders();
</script>

<template>
  <header>
    <p class="brand"><TaktMark /> Takt</p>
    <div class="title">
      <h1>Production orders</h1>
      <time v-if="orders.summary" :datetime="orders.summary.today">{{ formatLongDay(orders.summary.today) }}</time>
    </div>
    <p class="live" :class="{ waiting: !isLive }" role="status">{{ isLive ? 'Live' : 'Reconnecting…' }}</p>
    <p class="user">{{ session.user?.name }}</p>
    <button type="button" class="button quiet compact" @click="session.signOut()">Sign out</button>
  </header>
</template>

<style scoped>
header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.25rem;
}
.brand {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  font: 800 1.875rem/1 var(--print);
}
.title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 0.75rem;
  margin-right: auto;
  padding-left: 1.25rem;
  border-left: 1.5px solid var(--line-strong);
}
h1 {
  font: 650 1.25rem/1.3 var(--text);
}
time,
.user {
  color: var(--ink-soft);
}
.live {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.live::before {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: var(--machine);
  content: '';
}
.waiting {
  color: var(--risk);
  font-weight: 650;
}
.waiting::before {
  background: var(--risk);
}

@media (max-width: 60rem) {
  .user {
    display: none;
  }
}
@media (max-width: 40rem) {
  .title {
    order: 1;
    width: 100%;
    padding-left: 0;
    border-left: 0;
  }
  .live {
    margin-left: auto;
  }
}
</style>
