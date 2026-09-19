<script setup lang="ts">
import { ref, computed } from "vue";
import {
  Globe2,
  Search,
  Layers3,
  ArrowUpRight,
  Box,
  Activity,
  ChevronRight,
  Waves,
  ScanEye,
  Route,
  CloudRain,
  Mountain,
  Radio,
  Flame,
  Map,
  UnfoldVertical,
  Sparkles,
  ScanLine,
  X,
} from "lucide-vue-next";
import { scenes } from "../../config/scenes";
import type { SceneId } from "../../types";
defineProps<{ active: SceneId; open: boolean }>();
const emit = defineEmits<{ select: [id: SceneId]; close: [] }>();
const query = ref("");
const filtered = computed(() =>
  scenes.filter((s) =>
    `${s.title}${s.subtitle}`.toLowerCase().includes(query.value.toLowerCase()),
  ),
);
const icons = {
  campus: Box,
  overview: Globe2,
  water: Waves,
  flood: Layers3,
  weather: CloudRain,
  flight: Route,
  outline: ScanLine,
  elevation: Mountain,
  flow: UnfoldVertical,
  heatmap: Flame,
  visibility: ScanEye,
  radar: Radio,
  particles: Sparkles,
  bloom: Sparkles,
  explode: Box,
  stress: Activity,
};
</script>
<template>
  <aside class="sidebar" :class="{ open }">
    <div class="brand">
      <div class="brand-mark"><Globe2 :size="23" /></div>
      <div>
        <strong>ATLAS<span> / </span></strong><small>空间可视化实验室</small>
      </div>
      <button class="mobile-close icon-btn" @click="emit('close')">
        <X :size="18" />
      </button>
    </div>
    <div class="workspace-label">
      <span class="live-dot"></span> GIS ENGINEERING PORTFOLIO
    </div>
    <label class="search"
      ><Search :size="15" /><input
        v-model="query"
        placeholder="搜索案例…"
        aria-label="搜索案例"
      /><span>⌕</span></label
    >
    <nav>
      <template
        v-for="group in ['精选场景', '地理空间', '渲染技术', '性能实验']"
        :key="group"
        ><div class="nav-heading">
          <span>{{ group }}</span
          ><small>{{
            scenes
              .filter((s) => s.group === group)
              .length.toString()
              .padStart(2, "0")
          }}</small>
        </div>
        <button
          v-for="scene in filtered.filter((s) => s.group === group)"
          :key="scene.id"
          class="nav-item"
          :class="{ selected: active === scene.id }"
          @click="
            emit('select', scene.id);
            emit('close');
          "
        >
          <component :is="icons[scene.id]" :size="16" /><span>{{
            scene.title
          }}</span
          ><span v-if="scene.id === 'stress'" class="lab-tag">LAB</span
          ><ChevronRight v-else-if="active === scene.id" :size="13" /><small
            v-else
            >{{ scene.number }}</small
          >
        </button></template
      >
      <p v-if="!filtered.length" class="empty-search">没有匹配的案例</p>
    </nav>
    <div class="sidebar-foot">
      <div class="stack-icons">
        <Map :size="17" /><span>CESIUM × THREE.JS</span
        ><ArrowUpRight :size="14" />
      </div>
      <p>在空间中思考，让数据被看见。</p>
      <span class="version">V1.0 <i></i> WEBGL 2.0</span>
    </div>
  </aside>
</template>
