import type { User } from '@shared/contracts';
import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api, ApiError } from '@/api/client';

export const useSession = defineStore('session', () => {
  const user = ref<User | null>(null);
  /** False until we know whether an earlier session is still valid. */
  const isKnown = ref(false);

  async function restore() {
    try {
      user.value = (await api.currentUser()).user;
    } catch {
      user.value = null;
    }
    isKnown.value = true;
  }

  async function signIn(email: string, password: string) {
    user.value = (await api.signIn(email, password)).user;
  }

  async function signOut() {
    await api.signOut();
    user.value = null;
  }

  /** Returns to the sign-in page if the server no longer accepts the session. */
  function endIfExpired(error: unknown): boolean {
    const hasExpired = error instanceof ApiError && error.status === 401;
    if (hasExpired) user.value = null;
    return hasExpired;
  }

  return { user, isKnown, restore, signIn, signOut, endIfExpired };
});
