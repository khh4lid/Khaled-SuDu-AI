import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface Notice {
  id: number;
  text: string;
  tone: 'info' | 'problem';
}

const VISIBLE_MS = { info: 5000, problem: 9000 };
/** Coming back after a break can bring many at once. The list already shows the result of them all. */
const MOST_AT_ONCE = 3;

/** Short messages about what just happened. NoticeList shows them and reads them to screen readers. */
export const useNotices = defineStore('notices', () => {
  const notices = ref<Notice[]>([]);
  let lastId = 0;

  function show(text: string, tone: Notice['tone'] = 'info') {
    const id = ++lastId;
    notices.value = [...notices.value, { id, text, tone }].slice(-MOST_AT_ONCE);
    setTimeout(() => dismiss(id), VISIBLE_MS[tone]);
  }

  function dismiss(id: number) {
    notices.value = notices.value.filter((notice) => notice.id !== id);
  }

  return { notices, show, dismiss };
});
