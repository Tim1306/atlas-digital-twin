<script setup lang="ts">
import { onErrorCaptured, ref } from "vue";
import { useI18n } from "vue-i18n";
const { t } = useI18n();
const error = ref("");
const generation = ref(0);
onErrorCaptured((cause: Error) => {
  error.value = cause.message;
  return false;
});
</script>
<template>
  <section v-if="error" class="page">
    <h2>{{ t("common.unavailable") }}</h2>
    <p>{{ error }}</p>
    <button
      @click="
        error = '';
        generation++;
      "
    >
      {{ t("common.retry") }}
    </button>
  </section>
  <slot v-else :key="generation" />
</template>
