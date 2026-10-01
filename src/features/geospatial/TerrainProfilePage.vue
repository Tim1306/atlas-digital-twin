<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from "vue";
import { useI18n } from "vue-i18n";
import * as C from "cesium";
import { useCesium } from "../../hooks/useCesium";
import type { CesiumContext } from "../../hooks/useCesium";
import type { SceneStatus } from "../../types";
import { withTimeout } from "../../utils/async";
import { profileRoute, profileStats } from "./profile";
import type { ProfilePoint } from "./profile";
import "./geo.css";
const { locale } = useI18n();
const text = (zh: string, en: string) => (locale.value === "zh" ? zh : en);
const container = ref<HTMLElement | null>(null),
  drawing = ref(false),
  busy = ref(false),
  count = ref(128),
  selected = ref(0);
const vertices: C.Cartographic[] = [];
const points = ref<ProfilePoint[]>([]),
  notice = ref("");
const status = ref<SceneStatus>({
  terrain: "loading",
  buildings: "fallback",
  message: "",
});
let generation = 0,
  line: C.Entity | undefined,
  cursor: C.Entity | undefined;
const { context } = useCesium(
  container,
  true,
  setup,
  (s) => {
    status.value = s;
  },
  () => {},
);
const stats = computed(() =>
  points.value.length ? profileStats(points.value) : null,
);
const graph = computed(() => {
  const s = stats.value;
  if (!s) return [];
  return points.value.map((p) => [
    40 + (p.distance / s.length) * 820,
    190 - ((p.height - s.min) / Math.max(1, s.max - s.min)) * 155,
  ]);
});
const path = computed(() => graph.value.map((p) => p.join(",")).join(" "));
function clear() {
  generation++;
  busy.value = false;
  drawing.value = false;
  points.value = [];
  vertices.length = 0;
  notice.value = "";
  const viewer = context.value?.viewer;
  if (line) viewer?.entities.remove(line);
  if (cursor) viewer?.entities.remove(cursor);
  line = cursor = undefined;
}
function showRoute() {
  const viewer = context.value?.viewer;
  if (!viewer) return;
  if (line) viewer.entities.remove(line);
  if (vertices.length > 1)
    line = viewer.entities.add({
      polyline: {
        positions: vertices.map((p) =>
          C.Cartesian3.fromRadians(p.longitude, p.latitude),
        ),
        width: 4,
        clampToGround: true,
        material: C.Color.CYAN,
      },
    });
}
function preset() {
  clear();
  vertices.push(
    C.Cartographic.fromDegrees(-120.1, 38.944),
    C.Cartographic.fromDegrees(-120.086, 38.956),
    C.Cartographic.fromDegrees(-120.066, 38.952),
  );
  showRoute();
  const viewer = context.value?.viewer;
  viewer?.camera.lookAt(
    C.Cartesian3.fromDegrees(-120.083, 38.95, 2000),
    new C.HeadingPitchRange(0, -0.9, 6500),
  );
  viewer?.camera.lookAtTransform(C.Matrix4.IDENTITY);
  notice.value = text(
    "已选太浩湖山地路线，可计算剖面。",
    "Tahoe route selected. Calculate its terrain profile.",
  );
}
function setup(ctx: CesiumContext) {
  const handler = new C.ScreenSpaceEventHandler(ctx.viewer.canvas);
  ctx.addCleanup(() => handler.destroy());
  ctx.viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(
    C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK,
  );
  handler.setInputAction((event: { position: C.Cartesian2 }) => {
    if (!drawing.value) return;
    const ray = ctx.viewer.camera.getPickRay(event.position);
    const hit = ray && ctx.viewer.scene.globe.pick(ray, ctx.viewer.scene);
    if (!hit || vertices.length >= 32) return;
    vertices.push(C.Cartographic.fromCartesian(hit));
    showRoute();
    notice.value = text(
      `已选 ${vertices.length} 点；右键完成。`,
      `${vertices.length} points; right-click to finish.`,
    );
  }, C.ScreenSpaceEventType.LEFT_CLICK);
  handler.setInputAction(() => {
    drawing.value = false;
  }, C.ScreenSpaceEventType.RIGHT_CLICK);
}
function startDrawing() {
  clear();
  drawing.value = true;
  notice.value = text(
    "单击地面添加路线点，右键或完成按钮结束。",
    "Click ground points; right-click or Finish to end.",
  );
}
async function calculate() {
  const ctx = context.value;
  if (!ctx || busy.value) return;
  if (ctx.status.terrain !== "ready") {
    notice.value = text(
      "需要真实地形。椭球基础模式不能生成高程分析。",
      "Real terrain is required. Ellipsoid mode cannot produce terrain analysis.",
    );
    return;
  }
  if (vertices.length < 2) {
    notice.value = text(
      "请先选择至少两个路线点。",
      "Select at least two route points.",
    );
    return;
  }
  drawing.value = false;
  points.value = [];
  busy.value = true;
  const task = ++generation;
  try {
    const route = profileRoute(vertices, count.value);
    const sampled = await withTimeout(
      C.sampleTerrainMostDetailed(
        ctx.viewer.terrainProvider,
        route.map((p) => p.point),
      ),
    );
    if (!ctx.alive() || task !== generation) return;
    const result = sampled.map((p, i) => ({
      longitude: C.Math.toDegrees(p.longitude),
      latitude: C.Math.toDegrees(p.latitude),
      height: p.height,
      distance: route[i].distance,
    }));
    profileStats(result);
    points.value = result;
    selected.value = 0;
    locate(0);
    notice.value = text("剖面采样完成。", "Terrain profile sampled.");
  } catch {
    if (task === generation)
      notice.value = text(
        "采样失败或地形缺失，请重试。",
        "Sampling failed or terrain is missing. Retry.",
      );
  } finally {
    if (task === generation) busy.value = false;
  }
}
function locate(index: number) {
  selected.value = Math.max(0, Math.min(points.value.length - 1, index));
  const p = points.value[selected.value],
    viewer = context.value?.viewer;
  if (!p || !viewer) return;
  if (cursor) viewer.entities.remove(cursor);
  cursor = viewer.entities.add({
    position: C.Cartesian3.fromDegrees(p.longitude, p.latitude, p.height + 3),
    point: {
      pixelSize: 12,
      color: C.Color.YELLOW,
      outlineColor: C.Color.BLACK,
      outlineWidth: 2,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
  });
}
function selectGraph(event: PointerEvent) {
  const rect = (event.currentTarget as SVGElement).getBoundingClientRect();
  locate(
    Math.round(
      Math.max(
        0,
        Math.min(
          1,
          (((event.clientX - rect.left) / rect.width) * 900 - 40) / 820,
        ),
      ) *
        (points.value.length - 1),
    ),
  );
}
function exportCsv() {
  const blob = new Blob(
    [
      "longitude,latitude,ellipsoid_height_m,ground_distance_m\n" +
        points.value
          .map((p) => [p.longitude, p.latitude, p.height, p.distance].join(","))
          .join("\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = "terrain-profile.csv";
  a.click();
  URL.revokeObjectURL(url);
}
onBeforeUnmount(() => {
  generation++;
});
</script>
<template>
  <main class="geo-workspace">
    <header class="geo-heading">
      <div>
        <span class="eyebrow">GEOSPATIAL / 17</span>
        <h1>{{ text("地形剖面", "Terrain profile") }}</h1>
        <p>
          {{
            text(
              "绘制路线 · 高程曲线 · 地图联动",
              "Draw route · Elevation chart · Linked map",
            )
          }}
        </p>
      </div>
      <button @click="clear">{{ text("清除", "Clear") }}</button>
    </header>
    <div class="geo-layout">
      <section>
        <div class="geo-map">
          <div ref="container" class="geo-map-host"></div>
          <div class="geo-overlay" role="status">
            {{
              status.terrain === "ready"
                ? text("真实地形已连接", "Real terrain ready")
                : text(
                    "地形未就绪 · 分析不可用",
                    "Terrain unavailable · analysis blocked",
                  )
            }}
          </div>
        </div>
        <section class="geo-chart" aria-label="Terrain profile chart">
          <template v-if="stats"
            ><div class="geo-stats">
              <span
                >{{ text("路线长度", "Route length")
                }}<strong>{{ stats.length.toFixed(0) }} m</strong></span
              ><span
                >{{ text("高程范围", "Elevation range")
                }}<strong
                  >{{ stats.min.toFixed(1) }} –
                  {{ stats.max.toFixed(1) }} m</strong
                ></span
              ><span
                >{{ text("累计上升 / 下降", "Ascent / descent")
                }}<strong
                  >{{ stats.ascent.toFixed(1) }} /
                  {{ stats.descent.toFixed(1) }} m</strong
                ></span
              ><span
                >{{ text("最大坡角", "Maximum slope")
                }}<strong>{{ stats.slope.toFixed(1) }}°</strong></span
              >
            </div>
            <svg
              viewBox="0 0 900 220"
              role="img"
              :aria-label="
                text(
                  '距离高程曲线，点击定位',
                  'Distance elevation chart, click to locate',
                )
              "
              @pointermove="selectGraph"
              @click="selectGraph"
            >
              <path
                class="profile-fill"
                :d="`M40,190 L${path.replaceAll(' ', ' L')} L860,190 Z`"
              />
              <polyline :points="path" />
              <line
                v-if="graph[selected]"
                :x1="graph[selected][0]"
                :x2="graph[selected][0]"
                y1="20"
                y2="190"
                stroke="currentColor"
              />
              <text x="40" y="215" fill="currentColor">0 m</text>
              <text x="770" y="215" fill="currentColor">
                {{ stats.length.toFixed(0) }} m
              </text>
            </svg>
            <label
              >{{ text("定位采样点", "Locate sample")
              }}<input
                type="range"
                min="0"
                :max="points.length - 1"
                :value="selected"
                @input="
                  locate(Number(($event.target as HTMLInputElement).value))
                "
            /></label>
            <p>
              {{ points[selected]?.distance.toFixed(0) }} m /
              {{ points[selected]?.height.toFixed(1) }} m
            </p></template
          >
          <p v-else class="geo-note">
            {{
              text(
                "计算后显示真实地形剖面。",
                "A profile appears after sampling real terrain.",
              )
            }}
          </p>
        </section>
      </section>
      <aside class="geo-controls">
        <h3>{{ text("路线与采样", "Route and sampling") }}</h3>
        <div class="geo-actions">
          <button @click="preset">
            {{ text("太浩湖路线", "Tahoe route") }}</button
          ><button @click="startDrawing">
            {{ text("绘制路线", "Draw route") }}</button
          ><button v-if="drawing" @click="drawing = false">
            {{ text("完成绘制", "Finish drawing") }}
          </button>
        </div>
        <label
          >{{ text("采样点数", "Sample count")
          }}<select v-model.number="count">
            <option :value="64">64</option>
            <option :value="128">128</option>
            <option :value="256">256</option>
          </select></label
        >
        <div class="geo-actions">
          <button :disabled="busy" @click="calculate">
            {{
              busy
                ? text("采样中…", "Sampling…")
                : text("计算剖面", "Calculate profile")
            }}</button
          ><button :disabled="!points.length" @click="exportCsv">
            {{ text("导出 CSV", "Export CSV") }}
          </button>
        </div>
        <p role="alert" class="geo-note">{{ notice }}</p>
        <p class="geo-note">
          {{
            text(
              "高程为椭球高；距离为地表测地线距离。坡角由相邻采样点估算，受采样间距和数据分辨率影响，不代表测绘成果。",
              "Heights are ellipsoidal. Distances follow surface geodesics. Slope is estimated between samples and depends on spacing and terrain resolution.",
            )
          }}
        </p>
      </aside>
    </div>
  </main>
</template>
