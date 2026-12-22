<!-- Five beats: the software takes four, and the last one is yours. -->
<template>
  <svg viewBox="-0.5 -0.5 34 25" aria-hidden="true">
    <rect v-for="beat in 4" :key="beat" :x="(beat - 1) * 7" width="4.5" height="24" fill="currentColor" />
    <rect x="28" width="4.5" height="24" class="yours" />
  </svg>
</template>

<style scoped>
svg {
  display: block;
  width: auto;
  height: 1.375rem;
}
.yours {
  fill: var(--mark-accent, var(--tag));
  stroke: var(--tag-line);
  stroke-width: 0.75;
}
</style>
