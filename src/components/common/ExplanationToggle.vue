<script setup lang="ts">
import { BookOpen } from "lucide-vue-next";
defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();
</script>
<template>
  <button
    class="header-button"
    :class="{ enabled: modelValue }"
    @click="emit('update:modelValue', !modelValue)"
  >
    <BookOpen :size="15" /><span>原理说明</span
    ><span class="tiny-switch" :class="{ on: modelValue }"></span>
  </button>
</template>
