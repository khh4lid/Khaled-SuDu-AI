<script setup lang="ts">
import { onMounted } from 'vue';
import DashboardPage from './components/DashboardPage.vue';
import NoticeList from './components/NoticeList.vue';
import SignInPage from './components/SignInPage.vue';
import { useSession } from './stores/session';

const session = useSession();
onMounted(() => session.restore());
</script>

<template>
  <template v-if="session.isKnown">
    <DashboardPage v-if="session.user" />
    <SignInPage v-else />
  </template>
  <NoticeList />
</template>
