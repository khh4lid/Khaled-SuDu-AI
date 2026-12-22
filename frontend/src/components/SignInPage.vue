<script setup lang="ts">
import { ref } from 'vue';
import { useSession } from '@/stores/session';
import TaktMark from './TaktMark.vue';

const session = useSession();

// The demo account from backend/src/database/demoData.ts, ready to use.
const email = ref('aisha@takt.demo');
const password = ref('takt-demo');
const problem = ref('');
const isWaiting = ref(false);

async function signIn() {
  if (isWaiting.value) return;
  isWaiting.value = true;
  problem.value = '';
  try {
    await session.signIn(email.value, password.value);
  } catch (error) {
    problem.value = (error as Error).message;
  } finally {
    isWaiting.value = false;
  }
}
</script>

<template>
  <main>
    <div class="badge">
      <div class="lanyard" aria-hidden="true" />
      <h1><TaktMark /> Takt</h1>
      <p>Production orders, most urgent first.</p>
      <form @submit.prevent="signIn">
        <div class="field">
          <label for="email">Email</label>
          <input id="email" v-model="email" type="email" autocomplete="username" required />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" v-model="password" type="password" autocomplete="current-password" required />
        </div>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <button type="submit" class="button" :aria-disabled="isWaiting">Sign in</button>
      </form>
      <p class="hint">
        The demo account is filled in for you. To watch live updates, sign in as daniel@takt.demo in a second window,
        with the same password.
      </p>
    </div>
  </main>
</template>

<style scoped>
main {
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 1.5rem;
  overflow: hidden;
}
/* A works pass on a lanyard. It swings once as it is hung up, then stays still. */
.badge {
  --mark-accent: var(--panel);
  position: relative;
  width: min(100%, 24rem);
  padding: 4.25rem 1.75rem 1.75rem;
  border-radius: 10px;
  background: linear-gradient(var(--tag) 10rem, var(--panel) 0);
  box-shadow:
    0 1px 2px rgb(16 38 30 / 0.25),
    0 18px 32px rgb(16 38 30 / 0.16);
  transform-origin: 50% -40vh;
  animation: hang 1.5s ease-out;
}
@keyframes hang {
  0% {
    transform: rotate(2.6deg);
  }
  35% {
    transform: rotate(-1.5deg);
  }
  65% {
    transform: rotate(0.6deg);
  }
}
/* The slot in the pass */
.badge::before {
  position: absolute;
  top: 1rem;
  left: calc(50% - 2rem);
  width: 4rem;
  height: 0.8125rem;
  border-radius: 1rem;
  background: #b9cbbf;
  box-shadow: inset 0 2px 3px rgb(16 38 30 / 0.4);
  content: '';
}
.lanyard {
  position: absolute;
  bottom: calc(100% - 1.5rem);
  left: calc(50% - 1.125rem);
  width: 2.25rem;
  height: 100vh;
  background:
    linear-gradient(
      90deg,
      transparent 4px,
      rgb(255 255 255 / 0.28) 4px 5px,
      transparent 5px calc(100% - 5px),
      rgb(255 255 255 / 0.28) calc(100% - 5px) calc(100% - 4px),
      transparent 0
    ),
    var(--machine);
  box-shadow: 0 1px 3px rgb(16 38 30 / 0.35);
}
h1 {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font: 800 2.75rem/1 var(--print);
}
h1 svg {
  height: 2rem;
}
.badge > p:first-of-type {
  margin-top: 0.375rem;
}
form {
  display: grid;
  gap: 1rem;
  margin-top: 2.25rem;
}
.problem {
  color: var(--late);
}
.hint {
  margin-top: 1.25rem;
  color: var(--ink-soft);
  font-size: 0.9375rem;
}
</style>
