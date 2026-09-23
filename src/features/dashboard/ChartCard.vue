<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import * as echarts from "echarts/core";
import { LineChart, PieChart, BarChart } from "echarts/charts";
import {
  LegendComponent,
  GraphicComponent,
  TooltipComponent,
  GridComponent,
  MarkLineComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";
echarts.use([
  LineChart,
  PieChart,
  BarChart,
  LegendComponent,
  GraphicComponent,
  TooltipComponent,
  GridComponent,
  MarkLineComponent,
  SVGRenderer,
]);
const props = defineProps<{ option: EChartsCoreOption }>();
const host = ref<HTMLElement>();
let chart: echarts.ECharts | undefined;
let observer: ResizeObserver | undefined;
onMounted(() => {
  if (!host.value) return;
  chart = echarts.init(host.value, undefined, { renderer: "svg" });
  chart.setOption(props.option);
  observer = new ResizeObserver(() => chart?.resize());
  observer.observe(host.value);
});
watch(
  () => props.option,
  (option) => chart?.setOption(option, true),
  { deep: true },
);
onBeforeUnmount(() => {
  observer?.disconnect();
  chart?.dispose();
});
</script>
<template><div ref="host" class="chart" role="img" /></template>
