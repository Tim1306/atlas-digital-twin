<script setup lang="ts">
import { useI18n } from "vue-i18n";
const { t } = useI18n();
</script>
<template>
  <div class="loading-skeleton" role="status" aria-label="Loading">
    <span></span>
    <p>{{ t("common.loading") }}</p>
  </div>
</template>
