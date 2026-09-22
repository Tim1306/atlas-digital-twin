<script setup lang="ts">
import { useLabText } from "../../i18n/labText";
const L = useLabText();
import { ref } from "vue";
import * as C from "cesium";
import { setupEffects } from "../../scenes/cesium/effects";
import { useCesium } from "../../hooks/useCesium";
import type { CesiumContext } from "../../hooks/useCesium";
import type {
  SceneId,
  SceneParameters,
  SceneStatus,
  SceneMetrics,
  Coordinate,
  AnalysisResult,
} from "../../types";
import { CITY, LAKE } from "../../config/scenes";
import { coordinate } from "../../utils/cesiumHelper";
import { useAnalysisSession } from "../../composables/analysis/useAnalysisSession";
import { useFloodAnalysis } from "../../composables/analysis/useFloodAnalysis";
import { useHeatmapAnalysis } from "../../composables/analysis/useHeatmapAnalysis";
import { useViewshedAnalysis } from "../../composables/analysis/useViewshedAnalysis";
import { useDrawingTools } from "../../composables/tools/useDrawingTools";
import { useFlight } from "../../composables/useFlight";
const props = defineProps<{
  id: SceneId;
  params: SceneParameters;
  initialRegion?: "city" | "lake";
  hideRegion?: boolean;
}>();
const emit = defineEmits<{
  status: [value: SceneStatus];
  metrics: [value: SceneMetrics];
  coordinate: [value: Coordinate];
  result: [value: AnalysisResult];
}>();
const container = ref<HTMLElement | null>(null);
const lake =
  props.initialRegion === "lake" ||
  ["water", "flood", "elevation"].includes(props.id);
const site = lake ? LAKE : CITY;
const { context } = useCesium(
  container,
  lake,
  setup,
  (value) => emit("status", value),
  (value) => emit("metrics", value),
);

const session = useAnalysisSession(
  () => context.value,
  props,
  (value) => emit("result", value),
);
const { busy, number } = session;
const drawing = useDrawingTools(session, {
  clearFlood: () => flood.resetPolygon(),
  clearAnalysis: () => {
    flood.clear();
    heatmap.clear();
    visibility.clear();
  },
  observe: (point) => visibility.observe(point),
  analyzeLine: (points) => {
    void visibility.analyzeLine(points);
  },
});
const flood = useFloodAnalysis(session, drawing.getPolygon, drawing.setPolygon);
const heatmap = useHeatmapAnalysis(session);
const visibility = useViewshedAnalysis(
  session,
  drawing.getDrawings,
  drawing.marker,
);
const flight = useFlight(session);
const { tool, instruction, pointCount, setTool, finishDrawing, clear } =
  drawing;
const { calculateFlood } = flood;
const { heatPoints, addHeatPoint, recalculateHeat } = heatmap;
function setup(ctx: CesiumContext): void {
  const { viewer } = ctx;
  let elapsed = 0,
    last = performance.now();
  setupEffects(
    ctx,
    props.id,
    () => props.params,
    site,
    () => elapsed,
  );
  if (props.id === "heatmap") heatmap.setup(ctx);
  if (props.id === "flood") flood.setup(ctx);
  if (props.id === "visibility") visibility.setup(ctx);
  if (props.id === "flight") flight.setup(ctx);
  const handler = new C.ScreenSpaceEventHandler(viewer.canvas);
  ctx.addCleanup(() => handler.destroy());
  viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(
    C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK,
  );
  handler.setInputAction(
    (event: { position: C.Cartesian2 }) => handleClick(event.position),
    C.ScreenSpaceEventType.LEFT_CLICK,
  );
  handler.setInputAction(
    () => finishDrawing(),
    C.ScreenSpaceEventType.RIGHT_CLICK,
  );
  let moveLast = 0;
  handler.setInputAction((event: { endPosition: C.Cartesian2 }) => {
    if (performance.now() - moveLast < 100) return;
    moveLast = performance.now();
    const p = pickPosition(event.endPosition);
    if (p) emit("coordinate", coordinate(p));
  }, C.ScreenSpaceEventType.MOUSE_MOVE);
  ctx.addCleanup(
    viewer.scene.preRender.addEventListener(() => {
      const now = performance.now(),
        delta = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (document.hidden) return;
      elapsed += delta;
      const scale =
        (Math.min(window.devicePixelRatio, 1.5) / window.devicePixelRatio) *
        number("quality", 1);
      if (viewer.resolutionScale !== scale) viewer.resolutionScale = scale;
      if (ctx.buildings) {
        ctx.buildings.maximumScreenSpaceError = number("buildingError", 10);
        ctx.buildings.show = props.params.buildings !== false;
      }

      if (props.id === "heatmap") heatmap.tick();
      if (props.id === "flight") flight.tick(delta);
      if (props.id === "flood") flood.tick(delta);
    }),
  );
  ctx.addCleanup(() => {
    session.invalidate();
    highlighted = null;
    originalColor = null;
  });
}
function pickPosition(screen: C.Cartesian2): C.Cartesian3 | undefined {
  const ctx = context.value;
  if (!ctx) return;
  if (ctx.viewer.scene.pickPositionSupported) {
    const p = ctx.viewer.scene.pickPosition(screen);
    if (C.defined(p)) return p;
  }
  const ray = ctx.viewer.camera.getPickRay(screen);
  return ray ? ctx.viewer.scene.globe.pick(ray, ctx.viewer.scene) : undefined;
}
let highlighted: C.Cesium3DTileFeature | null = null;
let originalColor: C.Color | null = null;
function handleClick(screen: C.Cartesian2): void {
  const ctx = context.value;
  if (!ctx) return;
  const p = pickPosition(screen);
  if (!p) return;
  emit("coordinate", coordinate(p));
  if (tool.value === "navigate" || tool.value === "pick") {
    const picked: unknown = ctx.viewer.scene.pick(screen);
    if (highlighted && originalColor) {
      try {
        highlighted.color = originalColor;
      } catch {
        /* 瓦片可能已被卸载。 */
      }
    }
    if (picked instanceof C.Cesium3DTileFeature) {
      highlighted = picked;
      originalColor = C.Color.clone(picked.color);
      picked.color = C.Color.fromCssColorString("#75d8af");
      const ids = picked.getPropertyIds().slice(0, 10);
      emit("result", {
        title: "建筑属性",
        detail:
          ids
            .map((id) => `${id}: ${String(picked.getProperty(id))}`)
            .join("\n") || "此建筑没有可公开读取的属性",
      });
    } else {
      const c = coordinate(p);
      emit("result", {
        title: "空间坐标",
        value: `${c.height.toFixed(1)} m`,
        detail: `${c.longitude.toFixed(6)}° E · ${c.latitude.toFixed(6)}° N\n椭球高 · 鼠标深度拾取`,
      });
    }
    return;
  }
  drawing.addPoint(p);
}
function home(): void {
  context.value?.viewer.camera.flyToBoundingSphere(
    new C.BoundingSphere(
      C.Cartesian3.fromDegrees(site.longitude, site.latitude, lake ? 1900 : 30),
      100,
    ),
    {
      offset: new C.HeadingPitchRange(
        C.Math.toRadians(8),
        C.Math.toRadians(-48),
        lake ? 8500 : 2200,
      ),
      duration: 1.2,
    },
  );
}
function chooseRegion(region: "city" | "lake"): void {
  const s = region === "city" ? CITY : LAKE;
  context.value?.viewer.camera.flyToBoundingSphere(
    new C.BoundingSphere(
      C.Cartesian3.fromDegrees(
        s.longitude,
        s.latitude,
        region === "lake" ? 1900 : 30,
      ),
      100,
    ),
    {
      offset: new C.HeadingPitchRange(
        0,
        C.Math.toRadians(-48),
        region === "lake" ? 8500 : 2200,
      ),
      duration: 1.8,
    },
  );
}
</script>
<template>
  <div ref="container" class="engine-canvas"></div>
  <div class="map-tools">
    <button :title="L('默认视角')" @click="home">⌂</button
    ><button
      :class="{ active: tool === 'pick' }"
      :title="L('拾取属性')"
      @click="setTool('pick')"
    >
      ⌖</button
    ><button
      :class="{ active: tool === 'distance' }"
      :title="L('距离测量')"
      @click="setTool('distance')"
    >
      ↔</button
    ><button
      :class="{ active: tool === 'area' }"
      :title="L('面积测量')"
      @click="setTool('area')"
    >
      ▱</button
    ><span></span><button :title="L('清除绘制和分析')" @click="clear">×</button>
  </div>
  <div v-if="!hideRegion" class="region-switch">
    <span class="live-dot"></span
    ><select
      :aria-label="L('区域预设')"
      :value="lake ? 'lake' : 'city'"
      @change="
        chooseRegion(
          ($event.target as HTMLSelectElement).value as 'city' | 'lake',
        )
      "
    >
      <option value="city">{{ L("旧金山 · 城市建筑") }}</option>
      <option value="lake">{{ L("太浩湖 · 山地地形") }}</option>
    </select>
  </div>
  <div class="map-hint">
    <span>{{ L(instruction) }}</span
    ><button
      v-if="['distance', 'area', 'polygon'].includes(tool) && pointCount > 1"
      @click="finishDrawing"
    >
      {{ L("完成绘制") }}
    </button>
  </div>
  <div v-if="id === 'flight'" class="floating-actions">
    <button
      @click="
        params.progress = 0;
        params.playing = true;
      "
    >
      {{ L("重新播放") }}</button
    ><span>{{ L("60 秒预设巡检路径 · 可拖动右侧进度") }}</span>
  </div>
  <div v-if="id === 'flood'" class="floating-actions">
    <button @click="setTool('polygon')">{{ L("绘制分析区") }}</button
    ><button :disabled="busy" class="primary" @click="calculateFlood">
      {{ L(busy ? "正在采样真实地形…" : "计算淹没") }}</button
    ><span>{{ L("未绘制时使用预设区域") }}</span>
  </div>
  <div v-if="id === 'visibility'" class="floating-actions">
    <button :disabled="busy" @click="setTool('sightline')">
      {{ L("两点通视") }}</button
    ><button :disabled="busy" class="primary" @click="setTool('observer')">
      {{ L("设置观察点 · 视域") }}</button
    ><span v-if="busy">{{ L("分析中…") }}</span
    ><span v-else>{{ L("绿：可见 · 红：遮挡") }}</span>
  </div>
  <div v-if="id === 'heatmap'" class="heat-editor">
    <div class="heat-editor-head">
      <span>{{ L("模拟温度监测点") }}</span
      ><button @click="addHeatPoint">{{ L("＋ 添加") }}</button>
    </div>
    <div class="heat-points">
      <label v-for="(point, i) in heatPoints" :key="i"
        ><span>P{{ L(String(i + 1).padStart(2, "0")) }}</span
        ><input
          :aria-label="L('温度')"
          v-model.number="point.value"
          type="number"
          min="-20"
          max="70"
          @change="recalculateHeat"
        /><span>°C</span
        ><button
          :disabled="heatPoints.length <= 3"
          @click="
            heatPoints.splice(i, 1);
            recalculateHeat();
          "
        >
          ×
        </button></label
      >
    </div>
    <div class="heat-legend"></div>
    <div class="legend-labels">
      <span>10°C</span
      ><span>{{ L(params.raised ? "三维曲面" : "二维热力场") }}</span
      ><span>45°C</span>
    </div>
    <small>{{ L(busy ? "正在计算…" : "普通克里金 · 模拟数据") }}</small>
  </div>
</template>
