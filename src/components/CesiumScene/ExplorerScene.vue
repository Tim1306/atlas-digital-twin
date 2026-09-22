<script setup lang="ts">
import { useLabText } from "../../i18n/labText";
const L = useLabText();
import { ref } from "vue";
import CesiumCanvas from "./CesiumCanvas.vue";
import type {
  SceneParameters,
  SceneMetrics,
  SceneStatus,
  Coordinate,
  AnalysisResult,
} from "../../types";
defineProps<{ params: SceneParameters }>();
const emit = defineEmits<{
  metrics: [value: SceneMetrics];
  status: [value: SceneStatus];
  coordinate: [value: Coordinate | null];
  result: [value: AnalysisResult | null];
}>();
type Region = "city" | "lake";
const region = ref<Region>("city");
function changeRegion(event: Event): void {
  region.value = (event.target as HTMLSelectElement).value as Region;
  emit("result", null);
  emit("coordinate", null);
  emit("metrics", {
    fps: 0,
    frameMs: 0,
    draws: null,
    triangles: null,
    drawLabel: "等待渲染",
  });
  emit("status", {
    terrain: "loading",
    buildings: "loading",
    message: "正在切换区域…",
  });
}
</script>
<template>
  <CesiumCanvas
    :key="region"
    id="overview"
    :initial-region="region"
    hide-region
    :params="params"
    @metrics="emit('metrics', $event)"
    @status="emit('status', $event)"
    @coordinate="emit('coordinate', $event)"
    @result="emit('result', $event)"
  />
  <div class="region-switch">
    <span class="live-dot"></span
    ><select :aria-label="L('区域预设')" :value="region" @change="changeRegion">
      <option value="city">{{ L("旧金山 · 城市建筑") }}</option>
      <option value="lake">{{ L("太浩湖 · 山地地形") }}</option>
    </select>
  </div>
</template>
