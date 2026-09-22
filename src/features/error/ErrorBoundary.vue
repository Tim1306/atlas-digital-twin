<script setup lang="ts">
import { onErrorCaptured, ref } from "vue";
const error = ref("");
const generation = ref(0);
onErrorCaptured((cause: Error) => {
  error.value = cause.message;
  return false;
});
</script>
<template>
  <section v-if="error" class="page">
    <h2>场景暂时不可用 / Scene unavailable</h2>
    <p>{{ error }}</p>
    <button
      @click="
        error = '';
        generation++;
      "
    >
      重试 / Retry
    </button>
  </section>
  <slot v-else :key="generation" />
</template>
