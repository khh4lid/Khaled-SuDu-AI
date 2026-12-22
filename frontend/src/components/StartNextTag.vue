<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { explainPriority, formatDay, formatNumber } from '@/lib/format';
import { useOrders } from '@/stores/orders';

const orders = useOrders();
const order = computed(() => orders.summary?.nextUp ?? null);
const isBusy = computed(() => order.value !== null && orders.busyIds.has(order.value.id));

// Starting an order replaces the tag, and with it the button that had the focus. The heading gets the
// focus rather than the new button, so that pressing Enter twice cannot start two orders.
const section = useTemplateRef('section');
const heading = useTemplateRef('heading');
const keepFocus = ref(false);

function start() {
  if (!order.value || isBusy.value) return;
  keepFocus.value = section.value?.contains(document.activeElement) ?? false;
  void orders.changeStatus(order.value, 'In Progress');
}

function afterNewTag() {
  if (keepFocus.value) heading.value?.focus();
  keepFocus.value = false;
}
</script>

<!-- Modelled on the job tag that travels with an order around a factory. -->
<template>
  <section ref="section" class="start-next" aria-labelledby="start-next-heading">
    <svg class="string" viewBox="-80 -40 90 80" aria-hidden="true">
      <path d="M2 2C-22 14-38 22-58 13S-76-14-60-20-34-10-44 2" />
      <path d="M0 0C-20-8-34-4-44 2S-62 26-74 30" />
    </svg>
    <Transition name="tag" mode="out-in" @after-enter="afterNewTag">
      <div v-if="order" :key="order.id" class="tag">
        <h2 id="start-next-heading" ref="heading" tabindex="-1">Start this next</h2>
        <p class="product">{{ order.productName }}</p>
        <dl>
          <div>
            <dt>Order</dt>
            <dd>{{ order.reference }}</dd>
          </div>
          <div>
            <dt>Quantity</dt>
            <dd>{{ formatNumber(order.quantity) }}</dd>
          </div>
          <div>
            <dt>Due</dt>
            <dd>
              <time :datetime="order.dueDate">{{ formatDay(order.dueDate) }}</time>
            </dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>{{ order.priority?.score }}</dd>
          </div>
        </dl>
        <p class="reason">{{ explainPriority(order, orders.summary!.today) }}</p>
        <button type="button" class="button" :aria-disabled="isBusy" @click="start">Start order</button>
      </div>
      <div v-else-if="orders.summary" key="none" class="tag">
        <h2 id="start-next-heading" ref="heading" tabindex="-1">Nothing to start</h2>
        <p class="reason">Every order is in progress or completed. New orders appear here, most urgent first.</p>
      </div>
      <div v-else key="loading" class="tag" aria-hidden="true" />
    </Transition>
  </section>
</template>

<style scoped>
.start-next {
  --hole: 2.5rem;
  position: relative;
  container-type: inline-size;
  filter: drop-shadow(0 1px 1px rgb(16 38 30 / 0.25)) drop-shadow(0 10px 14px rgb(16 38 30 / 0.16));
}
.string {
  position: absolute;
  z-index: 1;
  top: calc(50% - 40px);
  left: calc(var(--hole) - 80px);
  width: 90px;
  height: 80px;
  fill: none;
  stroke: #fffdf4;
  stroke-linecap: round;
  stroke-width: 2.5;
  pointer-events: none;
}
.tag {
  display: grid;
  grid-template-columns: 1fr auto;
  align-content: center;
  gap: 0.125rem 1.5rem;
  height: 100%;
  min-height: 17.5rem;
  padding: 1.25rem 1.5rem 1.25rem 5rem;
  background:
    radial-gradient(
      circle 1.1875rem at var(--hole) 50%,
      transparent 0.8125rem,
      #b98d14 0.8125rem,
      #d9ab2c 1.125rem,
      transparent 1.1875rem
    ),
    var(--tag);
  clip-path: polygon(2.75rem 0, 100% 0, 100% 100%, 2.75rem 100%, 0 calc(100% - 2.75rem), 0 2.75rem);
  mask: radial-gradient(circle at var(--hole) 50%, transparent 0.75rem, #000 0.8125rem);
}
h2 {
  font: 650 1.125rem/1.3 var(--text);
}
.product,
dl {
  grid-column: 1 / -1;
}
.product {
  font: 800 3.125rem/1 var(--print);
  text-wrap: balance;
}
dl {
  display: grid;
  grid-template-columns: repeat(4, auto);
  margin: 0.875rem 0;
  border: 1.5px solid var(--tag-line);
}
dl div {
  padding: 0.25rem 0.75rem 0.375rem;
}
dl div + div {
  border-left: 1.5px solid var(--tag-line);
}
dt {
  color: #4f3a00;
  font-size: 0.875rem;
  line-height: 1.2;
}
dd {
  margin: 0;
  font: 750 1.9375rem/1 var(--print);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.reason {
  align-self: center;
  max-width: 44ch;
}
.button {
  align-self: center;
  border-color: var(--ink);
  background: var(--ink);
}
.button:hover {
  border-color: #000;
  background: #000;
}

/* A started tag moves off to the line, and the next one takes its place. */
.tag-leave-active {
  transition:
    transform 260ms cubic-bezier(0.5, 0, 0.9, 0.4),
    opacity 260ms ease-in;
}
.tag-leave-to {
  transform: translateX(4rem) rotate(1.5deg);
  opacity: 0;
}
.tag-enter-active {
  transition:
    transform var(--glide),
    opacity 200ms ease-out;
}
.tag-enter-from {
  transform: translateY(-1.25rem);
  opacity: 0;
}

/* The tag adapts to its own width, because it is also narrow in two columns on a small laptop. */
@container (max-width: 36rem) {
  dl div {
    padding-inline: 0.625rem;
  }
  dd {
    font-size: 1.625rem;
  }
}
@container (max-width: 26rem) {
  .tag,
  .string {
    --hole: 1.625rem;
  }
  .tag {
    grid-template-columns: 1fr;
    gap: 0.25rem;
    padding: 1.25rem 1rem 1.25rem 3.25rem;
    clip-path: polygon(1.75rem 0, 100% 0, 100% 100%, 1.75rem 100%, 0 calc(100% - 1.75rem), 0 1.75rem);
  }
  .product {
    font-size: 2.375rem;
  }
  dl {
    grid-template-columns: 1fr 1fr;
  }
  dd {
    font-size: 1.9375rem;
  }
  dl div:nth-child(3) {
    border-left: 0;
  }
  dl div:nth-child(n + 3) {
    border-top: 1.5px solid var(--tag-line);
  }
  .button {
    margin-top: 0.5rem;
  }
}
</style>
