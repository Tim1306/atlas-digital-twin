<script setup lang="ts">
import { useLabText } from "../i18n/labText";
const L = useLabText();
import { computed, ref, watch } from "vue";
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

import ParameterPanel from "../components/common/ParameterPanel.vue";
import PerformancePanel from "../components/common/PerformancePanel.vue";
import ExplanationToggle from "../components/common/ExplanationToggle.vue";
import ShaderPanel from "../components/common/ShaderPanel.vue";
import { sceneById } from "../config/scenes";
import { shaderSources } from "../config/shaderSources";
import { useWebGPU } from "../hooks/useWebGPU";
import type { SceneId, SceneStatus, Coordinate } from "../types";
import LoadingSkeleton from "./error/LoadingSkeleton.vue";
import { sceneComponent } from "../config/sceneComponents";
import { useRoute } from "vue-router";
import { storeToRefs } from "pinia";
import { useUiStore } from "../stores/ui";
import { useSceneStore } from "../stores/scene";
const route = useRoute();
const active = computed(() => route.params.scene as SceneId);
const sceneStore = useSceneStore();
sceneStore.initialize(active.value);
const { params, metrics, status, coords, result } = storeToRefs(sceneStore);
const ui = useUiStore();
watch(
  () => ui.theme,
  (theme) => {
    if (active.value === "campus") params.value.night = theme === "night";
  },
  { immediate: true },
);
watch(
  () => params.value.night,
  (night) => {
    if (active.value === "campus" && Boolean(night) !== (ui.theme === "night"))
      ui.toggleTheme();
  },
);
const definition = computed(() => sceneById(active.value));

const current = computed(() => sceneComponent(definition.value));
const sidebarOpen = ref(false);
const showExplanation = ref(true);
const showSource = ref(false);
const showPerformance = ref(false);
const rightOpen = ref(window.innerWidth > 650);
const reloadKey = ref(0);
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
    <main class="main-workspace">
      <header class="topbar">
        <div class="breadcrumb">
          <button
            class="icon-btn mobile-menu"
            :aria-label="L('打开导航')"
            @click="sidebarOpen = true"
          >
            <Menu :size="20" /></button
          ><span>{{ L("实验工作台") }}</span
          ><ChevronRight :size="13" /><strong>{{ L(definition.title) }}</strong>
        </div>
        <div class="header-actions">
          <ExplanationToggle v-model="showExplanation" /><button
            class="header-button"
            @click="showSource = true"
          >
            <Code2 :size="16" /><span>{{ L("Shader 源码") }}</span>
          </button>
          <div class="header-separator"></div>
          <button
            class="icon-btn"
            :title="L('显示/隐藏参数')"
            @click="rightOpen = !rightOpen"
          >
            <Layers :size="17" /></button
          ><button class="icon-btn" :title="L('全屏')" @click="fullscreen">
            <Maximize2 :size="17" />
          </button>
        </div>
      </header>
      <section class="workspace-body">
        <div class="viewport">
          <div class="viewport-heading">
            <div>
              <span class="eyebrow">{{ L(definition.subtitle) }}</span>
              <h1>
                {{ L(definition.title) }}<span>{{ L(definition.number) }}</span>
              </h1>
            </div>
            <div class="engine-badge">
              <span class="live-dot"></span
              >{{
                L(
                  definition.engine === "cesium"
                    ? "CESIUM ENGINE"
                    : "THREE.JS ENGINE",
                )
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
          <LoadingSkeleton
            v-if="
              definition.engine === 'cesium' &&
              metrics.fps === 0 &&
              status.terrain === 'loading'
            "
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
            ><span>{{ L(status.message) }}</span
            ><button
              v-if="status.terrain === 'error' || status.buildings === 'error'"
              @click="retry"
            >
              <RefreshCw :size="12" />{{ L("重试数据") }}
            </button>
          </div>
          <div class="compass">
            <span>N</span><Compass :size="30" stroke-width="1" /><small>{{
              L(definition.engine === "cesium" ? "WGS 84" : "LOCAL")
            }}</small>
          </div>
          <article v-if="showExplanation" class="explanation-card">
            <header>
              <span class="eyebrow">BEHIND THE SCENE</span
              ><button
                class="icon-btn"
                :title="L('隐藏说明')"
                @click="showExplanation = false"
              >
                <X :size="13" />
              </button>
            </header>
            <h3>
              {{ L("让每一帧，都有迹可循。") }}<ArrowUpRight :size="17" />
            </h3>
            <ul>
              <li
                v-for="(principle, i) in definition.principles"
                :key="principle"
              >
                <span>0{{ L(i + 1) }}</span
                >{{ L(principle) }}
              </li>
            </ul>
            <p>{{ L(definition.limits) }}</p>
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
            L(
              definition.engine === "cesium"
                ? "地理空间工作区"
                : "图形渲染工作区",
            )
          }}</span
          ><i></i
          ><span class="coordinate">{{
            L(
              coords
                ? `${coords.longitude.toFixed(5)}° E　${coords.latitude.toFixed(5)}° N　${coords.height.toFixed(1)} m`
                : definition.engine === "cesium"
                  ? "WGS 84 / ECEF"
                  : "局部场景坐标",
            )
          }}</span>
        </div>
        <div class="status-right">
          <span class="webgpu-status" :title="L(webGPU.label)">WEBGL 2.0</span
          ><PerformancePanel
            :metrics="metrics"
            :expanded="showPerformance"
            @toggle="showPerformance = !showPerformance"
          /><span class="resolution">{{
            L(
              definition.engine === "cesium"
                ? "TERRAIN + 3D TILES"
                : "GPU RENDERING",
            )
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
