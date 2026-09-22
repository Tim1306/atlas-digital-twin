<script setup lang="ts">
import { useLabText } from "../../i18n/labText";
const L = useLabText();
import { RotateCcw, SlidersHorizontal, ArrowUpRight } from "lucide-vue-next";
import type {
  SceneDefinition,
  SceneParameters,
  AnalysisResult,
} from "../../types";
defineProps<{
  scene: SceneDefinition;
  params: SceneParameters;
  result: AnalysisResult | null;
}>();
const emit = defineEmits<{ reset: [] }>();
function format(value: number | boolean | undefined): string {
  return typeof value === "number"
    ? Number(value.toFixed(2)).toLocaleString()
    : "";
}
</script>
<template>
  <aside class="parameter-panel">
    <div class="panel-heading">
      <div>
        <SlidersHorizontal :size="15" /><span>{{ L("场景控制") }}</span>
      </div>
      <button
        class="icon-btn"
        :title="L('恢复参数默认值')"
        @click="emit('reset')"
      >
        <RotateCcw :size="14" />
      </button>
    </div>
    <div class="scene-index">
      <span>EXPERIMENT / {{ L(scene.number) }}</span
      ><span>{{ L(scene.engine === "cesium" ? "GIS" : "WEBGL") }}</span>
    </div>
    <h2>{{ L(scene.title) }}</h2>
    <p class="panel-description">{{ L(scene.description) }}</p>
    <div class="divider"></div>
    <div class="control-label">
      PARAMETERS <span>{{ L("实时更新") }}</span>
    </div>
    <div v-for="control in scene.controls" :key="control.key" class="control">
      <template v-if="control.type === 'toggle'"
        ><label class="toggle-label"
          ><span>{{ L(control.label) }}</span
          ><input v-model="params[control.key]" type="checkbox" /><span
            class="switch"
          ></span></label></template
      ><template v-else
        ><label :for="control.key"
          ><span>{{ L(control.label) }}</span
          ><output
            >{{ L(format(params[control.key]))
            }}<small>{{ L(control.unit) }}</small></output
          ></label
        ><input
          :id="control.key"
          v-model.number="params[control.key]"
          type="range"
          :min="control.min"
          :max="control.max"
          :step="control.step"
          :style="{
            '--progress': `${((Number(params[control.key]) - Number(control.min)) / (Number(control.max) - Number(control.min))) * 100}%`,
          }"
        />
        <div class="range-labels">
          <span>{{ L(control.min) }}</span
          ><span>{{ L(control.max) }}</span>
        </div></template
      >
    </div>
    <div v-if="scene.id === 'stress'" class="presets">
      <button
        @click="
          Object.assign(params, {
            running: false,
            count: 50000,
            resolution: 1,
            bloom: false,
          })
        "
      >
        {{ L("普通") }}</button
      ><button
        @click="
          Object.assign(params, {
            running: false,
            count: 250000,
            resolution: 1.5,
            bloom: true,
          })
        "
      >
        {{ L("高质量") }}</button
      ><button
        @click="
          Object.assign(params, {
            running: false,
            count: 1000000,
            resolution: 2,
            bloom: true,
          })
        "
      >
        {{ L("极限") }}
      </button>
    </div>
    <div v-if="result" class="analysis-card">
      <div><span class="live-dot"></span>{{ L(result.title) }}</div>
      <strong v-if="result.value">{{ L(result.value) }}</strong>
      <p>{{ L(result.detail) }}</p>
    </div>
    <div class="panel-bottom">
      <div>
        <ArrowUpRight :size="15" /><span>{{
          L("探索原理，而不止于效果")
        }}</span>
      </div>
      <p>{{ L("打开原理说明或 GLSL 源码，了解当前场景的渲染过程。") }}</p>
    </div>
  </aside>
</template>
