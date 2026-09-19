<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import {
  Code2,
  ChevronRight,
  Maximize2,
  Menu,
  Layers,
  ArrowUpRight,
  Compass,
  X,
  RefreshCw,
} from "lucide-vue-next";
import Sidebar from "./components/common/Sidebar.vue";
import ParameterPanel from "./components/common/ParameterPanel.vue";
import PerformancePanel from "./components/common/PerformancePanel.vue";
import ExplanationToggle from "./components/common/ExplanationToggle.vue";
import ShaderPanel from "./components/common/ShaderPanel.vue";
import { scenes, sceneById } from "./config/scenes";
import { shaderSources } from "./config/shaderSources";
import { useWebGPU } from "./hooks/useWebGPU";
import type {
  SceneId,
  SceneMetrics,
  SceneStatus,
  Coordinate,
  SceneParameters,
  AnalysisResult,
} from "./types";
import { sceneComponent } from "./config/sceneComponents";
function fromHash(): SceneId {
  const value = location.hash.slice(1);
  return scenes.find((s) => s.id === value)?.id ?? "campus";
}
const active = ref<SceneId>(fromHash());
const definition = computed(() => sceneById(active.value));
const params = ref<SceneParameters>({ ...definition.value.defaults });
const current = computed(() => sceneComponent(definition.value));
const sidebarOpen = ref(false);
const showExplanation = ref(true);
const showSource = ref(false);
const showPerformance = ref(false);
const rightOpen = ref(window.innerWidth > 650);
const reloadKey = ref(0);
const metrics = ref<SceneMetrics>({
  fps: 0,
  frameMs: 0,
  draws: null,
  triangles: null,
  drawLabel: "等待渲染",
});
const status = ref<SceneStatus>({
  terrain: "loading",
  buildings: "loading",
  message: "初始化空间引擎…",
});
const coords = ref<Coordinate | null>(null);
const result = ref<AnalysisResult | null>(null);
const webGPU = useWebGPU();
const geographicEvents = computed(() =>
  definition.value.engine === "cesium"
    ? {
        status: (value: SceneStatus) => {
          status.value = value;
        },
        coordinate: (value: Coordinate | null) => {
          coords.value = value;
        },
      }
    : {},
);
function select(id: SceneId): void {
  if (id === active.value) return;
  active.value = id;
  params.value = { ...sceneById(id).defaults };
  result.value = null;
  coords.value = null;
  metrics.value = {
    fps: 0,
    frameMs: 0,
    draws: null,
    triangles: null,
    drawLabel: "等待渲染",
  };
  status.value = {
    terrain: "loading",
    buildings: "loading",
    message: "初始化空间引擎…",
  };
  history.replaceState(null, "", `#${id}`);
  showSource.value = false;
}
const hashChange = (): void => select(fromHash());
window.addEventListener("hashchange", hashChange);
onBeforeUnmount(() => window.removeEventListener("hashchange", hashChange));
function fullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
}
function retry(): void {
  reloadKey.value++;
  status.value = {
    terrain: "loading",
    buildings: "loading",
    message: "正在重新连接空间数据…",
  };
  result.value = null;
}
</script>
<template>
  <div class="app-shell">
    <Sidebar
      :active="active"
      :open="sidebarOpen"
      @select="select"
      @close="sidebarOpen = false"
    />
    <div
      v-if="sidebarOpen"
      class="sidebar-backdrop"
      @click="sidebarOpen = false"
    ></div>
    <main class="main-workspace">
      <header class="topbar">
        <div class="breadcrumb">
          <button
            class="icon-btn mobile-menu"
            aria-label="打开导航"
            @click="sidebarOpen = true"
          >
            <Menu :size="20" /></button
          ><span>实验工作台</span><ChevronRight :size="13" /><strong>{{
            definition.title
          }}</strong>
        </div>
        <div class="header-actions">
          <ExplanationToggle v-model="showExplanation" /><button
            class="header-button"
            @click="showSource = true"
          >
            <Code2 :size="16" /><span>Shader 源码</span>
          </button>
          <div class="header-separator"></div>
          <button
            class="icon-btn"
            title="显示/隐藏参数"
            @click="rightOpen = !rightOpen"
          >
            <Layers :size="17" /></button
          ><button class="icon-btn" title="全屏" @click="fullscreen">
            <Maximize2 :size="17" />
          </button>
        </div>
      </header>
      <section class="workspace-body">
        <div class="viewport">
          <div class="viewport-heading">
            <div>
              <span class="eyebrow">{{ definition.subtitle }}</span>
              <h1>
                {{ definition.title }}<span>{{ definition.number }}</span>
              </h1>
            </div>
            <div class="engine-badge">
              <span class="live-dot"></span
              >{{
                definition.engine === "cesium"
                  ? "CESIUM ENGINE"
                  : "THREE.JS ENGINE"
              }}
            </div>
          </div>
          <component
            :is="current"
            :key="`${active}-${reloadKey}`"
            v-bind="
              active === 'campus' || active === 'overview' ? {} : { id: active }
            "
            :params="params"
            v-on="geographicEvents"
            @metrics="metrics = $event"
            @result="result = $event"
          />
          <div
            v-if="definition.engine === 'cesium'"
            class="resource-bar"
            :class="{
              'resource-error':
                status.terrain === 'error' || status.buildings === 'error',
            }"
          >
            <span
              class="live-dot"
              :class="{
                loading:
                  status.terrain === 'loading' ||
                  status.buildings === 'loading',
              }"
            ></span
            ><span>{{ status.message }}</span
            ><button
              v-if="status.terrain === 'error' || status.buildings === 'error'"
              @click="retry"
            >
              <RefreshCw :size="12" />重试数据
            </button>
          </div>
          <div class="compass">
            <span>N</span><Compass :size="30" stroke-width="1" /><small>{{
              definition.engine === "cesium" ? "WGS 84" : "LOCAL"
            }}</small>
          </div>
          <article v-if="showExplanation" class="explanation-card">
            <header>
              <span class="eyebrow">BEHIND THE SCENE</span
              ><button
                class="icon-btn"
                title="隐藏说明"
                @click="showExplanation = false"
              >
                <X :size="13" />
              </button>
            </header>
            <h3>让每一帧，都有迹可循。<ArrowUpRight :size="17" /></h3>
            <ul>
              <li
                v-for="(principle, i) in definition.principles"
                :key="principle"
              >
                <span>0{{ i + 1 }}</span
                >{{ principle }}
              </li>
            </ul>
            <p>{{ definition.limits }}</p>
          </article>
          <div class="viewport-frame corner-tl"></div>
          <div class="viewport-frame corner-br"></div>
        </div>
        <ParameterPanel
          v-if="rightOpen"
          :scene="definition"
          :params="params"
          :result="result"
          @reset="params = { ...definition.defaults }"
        />
      </section>
      <footer class="statusbar">
        <div class="status-left">
          <span class="live-dot"></span
          ><span>{{
            definition.engine === "cesium" ? "地理空间工作区" : "图形渲染工作区"
          }}</span
          ><i></i
          ><span class="coordinate">{{
            coords
              ? `${coords.longitude.toFixed(5)}° E　${coords.latitude.toFixed(5)}° N　${coords.height.toFixed(1)} m`
              : definition.engine === "cesium"
                ? "WGS 84 / ECEF"
                : "局部场景坐标"
          }}</span>
        </div>
        <div class="status-right">
          <span class="webgpu-status" :title="webGPU.label">WEBGL 2.0</span
          ><PerformancePanel
            :metrics="metrics"
            :expanded="showPerformance"
            @toggle="showPerformance = !showPerformance"
          /><span class="resolution">{{
            definition.engine === "cesium"
              ? "TERRAIN + 3D TILES"
              : "GPU RENDERING"
          }}</span>
        </div>
      </footer>
    </main>
    <ShaderPanel
      v-if="showSource"
      :sources="shaderSources(active)"
      @close="showSource = false"
    />
  </div>
</template>
