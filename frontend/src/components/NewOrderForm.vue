<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef } from 'vue';
import { api, ApiError } from '@/api/client';
import { explainStart } from '@/lib/format';
import { useNotices } from '@/stores/notices';
import { useOrders } from '@/stores/orders';
import { useSession } from '@/stores/session';

const orders = useOrders();
const notices = useNotices();
const session = useSession();

const emptyForm = () => ({ productName: '', quantity: '' as number | '', dueDate: '' });
type FieldName = keyof ReturnType<typeof emptyForm>;
const FIELD_NAMES: Record<FieldName, string> = {
  productName: 'product name',
  quantity: 'quantity',
  dueDate: 'due date',
};

const form = reactive(emptyForm());
const problems = ref<Partial<Record<FieldName | 'form', string>>>({});
const isSaving = ref(false);

const HINT = 'The product, quantity and due date are picked out for you to check.';
const description = ref('');
const draftMessage = ref('');
const filledIn = ref(new Set<FieldName>());

const earliestDueDate = computed(() => orders.summary?.today);
const root = useTemplateRef('root');

async function focusOn(name: FieldName | 'description' | 'create') {
  await nextTick();
  root.value?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
}

/** Turns the sentence into field values. Nothing is saved until the person has checked them. */
async function fillIn() {
  if (!description.value.trim()) return focusOn('description');
  try {
    const draft = await api.draftOrder(description.value);
    Object.assign(form, emptyForm(), withoutNulls(draft));
    problems.value = {};

    const fields = Object.keys(FIELD_NAMES) as FieldName[];
    const missing = fields.filter((name) => draft[name] === null);
    filledIn.value = new Set(fields.filter((name) => draft[name] !== null));
    draftMessage.value =
      missing.length === 0
        ? 'Filled in. Check the details, then create the order.'
        : `No ${missing.map((name) => FIELD_NAMES[name]).join(' or ')} found. Please add it below.`;
    await focusOn(missing[0] ?? 'create');
  } catch (error) {
    if (!session.endIfExpired(error)) draftMessage.value = (error as Error).message;
  }
}

const withoutNulls = (draft: object) => Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== null));

/** The API decides what is valid, so the rules live in one place and the form shows its answers. */
async function create() {
  if (isSaving.value) return;
  isSaving.value = true;
  problems.value = {};
  try {
    const order = await orders.create({ ...form, quantity: Number(form.quantity) });
    notices.show(`${order.reference} created: ${explainStart(order.priority!.startBy, orders.summary!.today)}.`);
    Object.assign(form, emptyForm());
    description.value = '';
    draftMessage.value = '';
    filledIn.value.clear();
    await focusOn('description');
  } catch (error) {
    if (session.endIfExpired(error)) return;
    const { fields, message } = error as ApiError;
    const firstInvalid = (Object.keys(FIELD_NAMES) as FieldName[]).find((name) => fields[name]);
    problems.value = firstInvalid ? fields : { form: message };
    if (firstInvalid) await focusOn(firstInvalid);
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <section ref="root" class="new-order" aria-labelledby="new-order-heading">
    <h2 id="new-order-heading">New order</h2>

    <form class="describe" @submit.prevent="fillIn">
      <div class="field">
        <label for="description">Describe it in your own words</label>
        <input
          id="description"
          v-model="description"
          name="description"
          type="text"
          maxlength="200"
          autocomplete="off"
          placeholder="500 ergonomic chairs by end of June"
          aria-describedby="description-result"
        />
      </div>
      <button type="submit" class="button quiet">Fill in the form</button>
      <p id="description-result" class="result" role="status">{{ draftMessage || HINT }}</p>
    </form>

    <form class="details" novalidate @submit.prevent="create">
      <div class="field product" :class="{ filled: filledIn.has('productName') }">
        <label for="product-name">Product name</label>
        <input
          id="product-name"
          v-model="form.productName"
          name="productName"
          type="text"
          maxlength="120"
          required
          autocomplete="off"
          :aria-invalid="Boolean(problems.productName)"
          aria-describedby="product-name-problem"
        />
        <p id="product-name-problem" class="problem">{{ problems.productName }}</p>
      </div>

      <div class="field" :class="{ filled: filledIn.has('quantity') }">
        <label for="quantity">Quantity</label>
        <input
          id="quantity"
          v-model.number="form.quantity"
          name="quantity"
          type="number"
          inputmode="numeric"
          min="1"
          max="1000000"
          step="1"
          required
          :aria-invalid="Boolean(problems.quantity)"
          aria-describedby="quantity-problem"
        />
        <p id="quantity-problem" class="problem">{{ problems.quantity }}</p>
      </div>

      <div class="field" :class="{ filled: filledIn.has('dueDate') }">
        <label for="due-date">Due date</label>
        <input
          id="due-date"
          v-model="form.dueDate"
          name="dueDate"
          type="date"
          :min="earliestDueDate"
          required
          :aria-invalid="Boolean(problems.dueDate)"
          aria-describedby="due-date-problem"
        />
        <p id="due-date-problem" class="problem">{{ problems.dueDate }}</p>
      </div>

      <p v-if="problems.form" class="problem form-problem" role="alert">{{ problems.form }}</p>
      <button type="submit" name="create" class="button" :aria-disabled="isSaving">Create order</button>
    </form>
  </section>
</template>

<style scoped>
.new-order {
  display: grid;
  align-content: center;
  gap: 0.875rem;
  padding: 1.25rem 1.5rem;
  border-radius: var(--radius);
  background: var(--panel);
}
.describe {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  gap: 0.25rem 0.75rem;
}
.describe input::placeholder {
  color: #5d7567;
  opacity: 1;
}
.result {
  grid-column: 1 / -1;
  min-height: 1.45em;
  color: var(--ink-soft);
}
.details {
  display: grid;
  grid-template-columns: 2fr 1fr 1.25fr;
  gap: 0.75rem;
}
.problem:empty {
  display: none;
}
.form-problem {
  grid-column: 1 / -1;
  color: var(--late);
}
.details .button {
  grid-column: 1 / -1;
  justify-self: start;
}
.filled input {
  animation: fill-in 1.6s ease-out;
}
@keyframes fill-in {
  0%,
  30% {
    background: var(--tag);
  }
}

@media (max-width: 40rem) {
  .new-order {
    padding: 1.25rem 1rem;
  }
  .describe {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }
  .details {
    grid-template-columns: 1fr 1fr;
  }
  .product {
    grid-column: 1 / -1;
  }
  .details .button {
    justify-self: stretch;
  }
}
</style>
