<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from "vue";
import { useI18n } from "vue-i18n";
import * as C from "cesium";
import { useCesium } from "../../hooks/useCesium";
import type { CesiumContext } from "../../hooks/useCesium";
import { withTimeout } from "../../utils/async";
import { profileRoute } from "./profile";
import { excavationFootprint, excavationBase } from "./excavation";
import "./geo.css";
const { locale } = useI18n();
const text = (zh: string, en: string) => (locale.value === "zh" ? zh : en);
const container = ref<HTMLElement | null>(null),
  ready = ref(false),
  supported = ref(true),
  busy = ref(false),
  drawing = ref(false),
  applied = ref(false),
  depth = ref(30),
  area = ref(0),
  base = ref(0),
  notice = ref(""),
  enabled = ref(true);
const vertices: C.Cartographic[] = [];
let generation = 0,
  boundary: C.Entity | undefined,
  collection: C.ClippingPolygonCollection | undefined,
  sampled: C.Cartographic[] = [];
const surfaces: C.Entity[] = [];
const { context } = useCesium(
  container,
  true,
  setup,
  (s) => {
    ready.value = s.terrain === "ready";
  },
  () => {},
);
function clearSurfaces() {
  const viewer = context.value?.viewer;
  surfaces.splice(0).forEach((e) => viewer?.entities.remove(e));
}
function clear() {
  generation++;
  busy.value = false;
  drawing.value = false;
  applied.value = false;
  area.value = 0;
  sampled = [];
  vertices.length = 0;
  notice.value = "";
  clearSurfaces();
  collection?.removeAll();
  const viewer = context.value?.viewer;
  if (boundary) viewer?.entities.remove(boundary);
  boundary = undefined;
}
function outline() {
  const viewer = context.value?.viewer;
  if (!viewer) return;
  if (boundary) viewer.entities.remove(boundary);
  if (vertices.length > 1)
    boundary = viewer.entities.add({
      polyline: {
        positions: [
          ...vertices,
          ...(vertices.length > 2 ? [vertices[0]] : []),
        ].map((p) => C.Cartesian3.fromRadians(p.longitude, p.latitude)),
        clampToGround: true,
        width: 3,
        material: C.Color.ORANGE,
      },
    });
}
function preset() {
  clear();
  vertices.push(
    ...[
      [-120.0985, 38.9445],
      [-120.096, 38.9445],
      [-120.096, 38.946],
      [-120.0985, 38.946],
    ].map(([x, y]) => C.Cartographic.fromDegrees(x, y)),
  );
  outline();
  const viewer = context.value?.viewer;
  viewer?.camera.lookAt(
    C.Cartesian3.fromDegrees(-120.0972, 38.9452, 2050),
    new C.HeadingPitchRange(0.5, -0.7, 850),
  );
  viewer?.camera.lookAtTransform(C.Matrix4.IDENTITY);
  notice.value = text("已选山地开挖范围。", "Mountain footprint selected.");
}
function start() {
  clear();
  drawing.value = true;
  notice.value = text(
    "绘制 3–32 点凸多边形，右键结束。",
    "Draw a convex polygon with 3–32 points; right-click to finish.",
  );
}
function setup(ctx: CesiumContext) {
  supported.value = C.ClippingPolygonCollection.isSupported(ctx.viewer.scene);
  if (supported.value) {
    collection = new C.ClippingPolygonCollection({
      polygons: [],
      enabled: true,
    });
    ctx.viewer.scene.globe.clippingPolygons = collection;
  }
  const handler = new C.ScreenSpaceEventHandler(ctx.viewer.canvas);
  ctx.addCleanup(() => handler.destroy());
  ctx.viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(
    C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK,
  );
  handler.setInputAction((event: { position: C.Cartesian2 }) => {
    if (!drawing.value || vertices.length >= 32) return;
    const ray = ctx.viewer.camera.getPickRay(event.position),
      hit = ray && ctx.viewer.scene.globe.pick(ray, ctx.viewer.scene);
    if (hit) {
      vertices.push(C.Cartographic.fromCartesian(hit));
      outline();
      notice.value = text(
        `已选 ${vertices.length} 点。`,
        `${vertices.length} points selected.`,
      );
    }
  }, C.ScreenSpaceEventType.LEFT_CLICK);
  handler.setInputAction(() => {
    drawing.value = false;
  }, C.ScreenSpaceEventType.RIGHT_CLICK);
  ctx.addCleanup(() => {
    generation++;
  });
}
function rebuild() {
  const viewer = context.value?.viewer;
  if (!viewer || !sampled.length) return;
  clearSurfaces();
  base.value = excavationBase(
    sampled.map((p) => p.height),
    depth.value,
  );
  const closed = [...sampled, sampled[0]],
    positions = closed.map((p) =>
      C.Cartesian3.fromRadians(p.longitude, p.latitude),
    );
  surfaces.push(
    viewer.entities.add({
      wall: {
        positions,
        minimumHeights: closed.map(() => base.value + (depth.value * 2) / 3),
        maximumHeights: closed.map((p) => p.height),
        material: C.Color.fromCssColorString("#9d7450"),
      },
    }),
  );
  for (let i = 0; i < 2; i++) {
    const low = base.value + (depth.value * i) / 3,
      high = base.value + (depth.value * (i + 1)) / 3;
    surfaces.push(
      viewer.entities.add({
        wall: {
          positions,
          minimumHeights: closed.map(() => low),
          maximumHeights: closed.map(() => high),
          material: C.Color.fromCssColorString(i ? "#aa8159" : "#766859"),
        },
      }),
    );
  }
  surfaces.push(
    viewer.entities.add({
      polygon: {
        hierarchy: new C.PolygonHierarchy(
          vertices.map((p) =>
            C.Cartesian3.fromRadians(p.longitude, p.latitude, base.value),
          ),
        ),
        perPositionHeight: true,
        material: C.Color.fromCssColorString("#534d43"),
      },
    }),
  );
  surfaces.forEach((e) => (e.show = enabled.value));
}
async function excavate() {
  const ctx = context.value;
  if (!ctx || busy.value) return;
  if (ctx.status.terrain !== "ready") {
    notice.value = text(
      "需要真实地形。基础椭球不能用于地形开挖。",
      "Real terrain is required. Ellipsoid mode cannot support terrain excavation.",
    );
    return;
  }
  if (!supported.value) {
    notice.value = text(
      "当前图形环境不支持多边形裁剪。",
      "Polygon clipping is unsupported by this graphics context.",
    );
    return;
  }
  let footprint: ReturnType<typeof excavationFootprint>;
  try {
    footprint = excavationFootprint(vertices);
  } catch {
    notice.value = text(
      "请绘制有效的凸多边形：3–32 个点、范围不超过 5km、边不相交。",
      "Use a valid convex polygon: 3–32 distinct points, no intersections, within 5 km.",
    );
    return;
  }
  drawing.value = false;
  busy.value = true;
  const task = ++generation;
  try {
    const route = profileRoute([...vertices, vertices[0]], 128);
    const result = await withTimeout(
      C.sampleTerrainMostDetailed(
        ctx.viewer.terrainProvider,
        route.map((p) => p.point),
      ),
    );
    if (!ctx.alive() || task !== generation) return;
    excavationBase(
      result.map((p) => p.height),
      depth.value,
    );
    sampled = result.slice(0, -1);
    area.value = footprint.area;
    collection!.removeAll();
    collection!.add(new C.ClippingPolygon({ positions: footprint.positions }));
    enabled.value = true;
    collection!.enabled = true;
    rebuild();
    applied.value = true;
    notice.value = text(
      "开挖完成；深度相对最低边界高程。",
      "Excavation ready; depth is relative to the lowest boundary elevation.",
    );
  } catch {
    if (task === generation)
      notice.value = text(
        "地形采样失败，请重试。",
        "Terrain sampling failed. Retry.",
      );
  } finally {
    if (task === generation) busy.value = false;
  }
}
watch(depth, () => {
  if (applied.value) rebuild();
});
watch(enabled, (value) => {
  if (collection) collection.enabled = value;
  surfaces.forEach((e) => (e.show = value));
});
onBeforeUnmount(() => {
  generation++;
});
</script>
<template>
  <main class="geo-workspace">
    <header class="geo-heading">
      <div>
        <span class="eyebrow">GEOSPATIAL / 18</span>
        <h1>{{ text("地形开挖", "Terrain excavation") }}</h1>
        <p>
          {{
            text(
              "绘制范围 · 真实地形裁剪 · 分层侧壁",
              "Draw boundary · Terrain clipping · Layered sidewalls",
            )
          }}
        </p>
      </div>
      <button @click="clear">{{ text("恢复地形", "Restore terrain") }}</button>
    </header>
    <div class="geo-layout">
      <section>
        <div class="geo-map">
          <div ref="container" class="geo-map-host"></div>
          <div class="geo-overlay" role="status">
            {{
              ready
                ? text("真实地形已连接", "Real terrain ready")
                : text(
                    "地形未就绪 · 开挖不可用",
                    "Terrain unavailable · excavation blocked",
                  )
            }}
          </div>
        </div>
        <section class="geo-chart">
          <div class="geo-stats">
            <span
              >{{ text("边界平面面积", "Boundary plan area")
              }}<strong>{{ area.toFixed(0) }} m²</strong></span
            ><span
              >{{ text("开挖深度", "Excavation depth")
              }}<strong>{{ depth }} m</strong></span
            ><span
              >{{ text("底面椭球高", "Base ellipsoid height")
              }}<strong>{{ applied ? base.toFixed(1) : "—" }} m</strong></span
            ><span
              >{{ text("状态", "State")
              }}<strong>{{
                applied
                  ? text("已开挖", "Excavated")
                  : text("待绘制", "Draw boundary")
              }}</strong></span
            >
          </div>
        </section>
      </section>
      <aside class="geo-controls">
        <h3>{{ text("边界与深度", "Boundary and depth") }}</h3>
        <div class="geo-actions">
          <button @click="preset">
            {{ text("山地范围", "Mountain footprint") }}</button
          ><button @click="start">
            {{ text("绘制范围", "Draw boundary") }}</button
          ><button v-if="drawing" @click="drawing = false">
            {{ text("完成绘制", "Finish drawing") }}
          </button>
        </div>
        <label
          >{{ text("开挖深度", "Excavation depth")
          }}<input
            v-model.number="depth"
            type="range"
            min="1"
            max="200"
            step="1" /></label
        ><label
          ><input v-model="enabled" type="checkbox" />{{
            text("显示开挖", "Show excavation")
          }}</label
        ><button :disabled="busy" @click="excavate">
          {{
            busy ? text("采样中…", "Sampling…") : text("执行开挖", "Excavate")
          }}
        </button>
        <p role="alert" class="geo-note">{{ notice }}</p>
        <p class="geo-note">
          {{
            text(
              "第一版仅支持小范围凸多边形。底面取最低边界高程减去深度，侧壁地层颜色为示意；不计算真实土方体积，不修改地形源数据。",
              "This version supports small convex footprints. The base is the lowest sampled boundary elevation minus depth. Soil colors are illustrative; earthwork volume is not computed and source terrain is unchanged.",
            )
          }}
        </p>
      </aside>
    </div>
  </main>
</template>
