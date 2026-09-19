<script setup lang="ts">
import { computed } from "vue";
import { Activity } from "lucide-vue-next";
import type { SceneMetrics } from "../../types";
const props = defineProps<{ metrics: SceneMetrics; expanded: boolean }>();
const emit = defineEmits<{ toggle: [] }>();
const health = computed(() =>
  props.metrics.fps >= 45 ? "good" : props.metrics.fps >= 25 ? "warn" : "low",
);
</script>
<template>
  <div class="performance" :class="health">
    <button @click="emit('toggle')">
      <Activity :size="13" /><b>{{
        metrics.fps ? metrics.fps.toFixed(0) : "—"
      }}</b
      ><span>FPS</span>
    </button>
    <div v-if="expanded" class="performance-detail">
      <label
        >帧间隔 <b>{{ metrics.frameMs.toFixed(1) }} ms</b></label
      ><label
        >Draw calls <b>{{ metrics.draws ?? "N/A" }}</b></label
      ><label
        >Triangles
        <b>{{ metrics.triangles?.toLocaleString() ?? "N/A" }}</b></label
      ><small>{{ metrics.drawLabel }}</small
      ><small>FPS 来自实际渲染帧 · 非 GPU 计时</small>
    </div>
  </div>
</template>
