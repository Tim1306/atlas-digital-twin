<script setup lang="ts">
import { useLabText } from "../../i18n/labText";
const L = useLabText();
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
        L(metrics.fps ? metrics.fps.toFixed(0) : "—")
      }}</b
      ><span>FPS</span>
    </button>
    <div v-if="expanded" class="performance-detail">
      <label
        >{{ L("帧间隔") }}<b>{{ L(metrics.frameMs.toFixed(1)) }} ms</b></label
      ><label
        >Draw calls <b>{{ L(metrics.draws ?? "N/A") }}</b></label
      ><label
        >Triangles
        <b>{{ L(metrics.triangles?.toLocaleString() ?? "N/A") }}</b></label
      ><small>{{ L(metrics.drawLabel) }}</small
      ><small>{{ L("FPS 来自实际渲染帧 · 非 GPU 计时") }}</small>
    </div>
  </div>
</template>
