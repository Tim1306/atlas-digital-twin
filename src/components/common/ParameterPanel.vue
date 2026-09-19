<script setup lang="ts">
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
      <div><SlidersHorizontal :size="15" /><span>场景控制</span></div>
      <button class="icon-btn" title="恢复参数默认值" @click="emit('reset')">
        <RotateCcw :size="14" />
      </button>
    </div>
    <div class="scene-index">
      <span>EXPERIMENT / {{ scene.number }}</span
      ><span>{{ scene.engine === "cesium" ? "GIS" : "WEBGL" }}</span>
    </div>
    <h2>{{ scene.title }}</h2>
    <p class="panel-description">{{ scene.description }}</p>
    <div class="divider"></div>
    <div class="control-label">PARAMETERS <span>实时更新</span></div>
    <div v-for="control in scene.controls" :key="control.key" class="control">
      <template v-if="control.type === 'toggle'"
        ><label class="toggle-label"
          ><span>{{ control.label }}</span
          ><input v-model="params[control.key]" type="checkbox" /><span
            class="switch"
          ></span></label></template
      ><template v-else
        ><label :for="control.key"
          ><span>{{ control.label }}</span
          ><output
            >{{ format(params[control.key])
            }}<small>{{ control.unit }}</small></output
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
          <span>{{ control.min }}</span
          ><span>{{ control.max }}</span>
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
        普通</button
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
        高质量</button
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
        极限
      </button>
    </div>
    <div v-if="result" class="analysis-card">
      <div><span class="live-dot"></span>{{ result.title }}</div>
      <strong v-if="result.value">{{ result.value }}</strong>
      <p>{{ result.detail }}</p>
    </div>
    <div class="panel-bottom">
      <div><ArrowUpRight :size="15" /><span>探索原理，而不止于效果</span></div>
      <p>打开原理说明或 GLSL 源码，了解当前场景的渲染过程。</p>
    </div>
  </aside>
</template>
