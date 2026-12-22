<script setup lang="ts">
import { onMounted } from 'vue';
import { useLiveUpdates } from '@/composables/useLiveUpdates';
import { useViewInAddress } from '@/composables/useViewInAddress';
import { useOrders } from '@/stores/orders';
import AppHeader from './AppHeader.vue';
import NewOrderForm from './NewOrderForm.vue';
import OrderList from './OrderList.vue';
import StartNextTag from './StartNextTag.vue';

const orders = useOrders();
useViewInAddress();
const { isLive } = useLiveUpdates();
onMounted(() => orders.load());
</script>

<template>
  <a class="skip button visually-hidden" href="#orders">Skip to orders</a>
  <div class="page">
    <AppHeader :is-live="isLive" />
    <main>
      <div class="top">
        <StartNextTag />
        <NewOrderForm />
      </div>
      <OrderList />
    </main>
  </div>
</template>

<style scoped>
.skip {
  position: absolute;
  z-index: 10;
  top: 0.75rem;
  left: 0.75rem;
}
.page {
  max-width: 84rem;
  margin: 0 auto;
  padding: 1.25rem 2rem 5rem;
}
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.75rem;
  margin-top: 1.25rem;
}
.top {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
}

@media (max-width: 60rem) {
  .top {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 40rem) {
  .page {
    padding: 1rem 1rem 5rem;
  }
}
</style>
