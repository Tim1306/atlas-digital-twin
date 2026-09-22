<script setup lang="ts">
import { useRoute } from "vue-router";
const route = useRoute();
</script>
<template>
  <section class="page">
    <p class="eyebrow">ATLAS / BUSINESS SCENARIO</p>
    <h1>{{ route.params.domain }}</h1>
    <p>业务演示工作区</p>
  </section>
</template>
