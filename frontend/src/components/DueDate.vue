<script setup lang="ts">
import type { Order } from '@shared/contracts';
import { computed } from 'vue';
import { describeDueIn, formatDay, formatShortDay } from '@/lib/format';

const props = defineProps<{ order: Order }>();

const detail = computed(() => {
  const { priority, risk } = props.order;
  if (!priority) return '';
  if (risk === 'at-risk') return `start was due ${formatShortDay(priority.startBy)}`;
  return describeDueIn(priority.daysUntilDue);
});
</script>

<template>
  <time :datetime="order.dueDate">{{ formatDay(order.dueDate) }}</time>
  <span v-if="detail" class="detail" :class="order.risk">
    <svg v-if="order.risk !== 'on-track'" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.5 15 14H1z" />
      <path class="mark" d="M8 6v4m0 1.4v1.2" />
    </svg>
    {{ detail }}
  </span>
</template>

<style scoped>
time {
  display: inline-block;
  min-width: 5.75rem;
  white-space: nowrap;
}
.detail {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-left: 0.25rem;
  vertical-align: middle;
  color: var(--ink-soft);
  font-size: 0.9375rem;
  white-space: nowrap;
}
.overdue,
.at-risk {
  padding: 0.0625rem 0.5rem 0.0625rem 0.375rem;
  border-radius: var(--radius);
  font-weight: 650;
}
.overdue {
  background: var(--late-wash);
  color: var(--late);
}
.at-risk {
  background: var(--risk-wash);
  color: var(--risk);
}
svg {
  width: 0.9375rem;
  height: 0.9375rem;
  fill: currentColor;
}
.mark {
  stroke: var(--panel);
  stroke-width: 1.6;
}
</style>
