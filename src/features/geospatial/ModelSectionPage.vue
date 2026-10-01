<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { useI18n } from "vue-i18n";
import * as C from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";
import { useUiStore } from "../../stores/ui";
import { bindCesiumTheme } from "../../hooks/cesiumTheme";
import {
  createSectionBuilding,
  sectionPlanes,
  type SectionAxis,
} from "./sectionModel";
import "./geo.css";
const { locale } = useI18n(),
  ui = useUiStore();
const text = (zh: string, en: string) => (locale.value === "zh" ? zh : en);
const container = ref<HTMLElement | null>(null),
  ready = ref(false),
  failed = ref(false),
  enabled = ref(true),
  mode = ref("plane"),
  axis = ref<SectionAxis>("x"),
  offset = ref(0),
  reverse = ref(false),
  size = ref(75),
  guide = ref(false);
const limits = computed(() =>
  axis.value === "z" ? [0, 32] : axis.value === "x" ? [-26, 26] : [-18, 18],
);
const matrix = C.Transforms.eastNorthUpToFixedFrame(
  C.Cartesian3.fromDegrees(-122.4075, 37.7935, 0),
);
let viewer: C.Viewer | undefined,
  model: C.Model | undefined,
  planes: C.ClippingPlaneCollection | undefined,
  indicator: C.Entity | undefined,
  disposed = false,
  releaseTheme: (() => void) | undefined,
  url = "",
  releaseReady: (() => void) | undefined;
function camera() {
  if (!viewer) return;
  // 保留本地参考系，使鼠标拖动围绕楼宇旋转。
  viewer.camera.lookAt(
    C.Matrix4.multiplyByPoint(
      matrix,
      new C.Cartesian3(0, 0, 15),
      new C.Cartesian3(),
    ),
    new C.HeadingPitchRange(0.8, -0.45, 115),
  );
}
function update() {
  if (!viewer || !planes) return;
  planes.removeAll();
  sectionPlanes(
    axis.value,
    offset.value,
    reverse.value,
    mode.value === "box",
    size.value,
  ).forEach((p) => planes!.add(new C.ClippingPlane(p.normal, p.distance)));
  planes.unionClippingRegions = mode.value === "box";
  planes.enabled = enabled.value;
  if (indicator) viewer.entities.remove(indicator);
  indicator = undefined;
  if (!guide.value || !enabled.value) return;
  const local = new C.Cartesian3(0, 0, 15.2),
    dimensions = new C.Cartesian3(48, 32, 30.4);
  if (mode.value === "box")
    C.Cartesian3.multiplyByScalar(dimensions, size.value / 100, dimensions);
  else {
    local[axis.value] = offset.value;
    dimensions[axis.value] = 0.04;
  }
  indicator = viewer.entities.add({
    position: C.Matrix4.multiplyByPoint(matrix, local, new C.Cartesian3()),
    box: {
      dimensions,
      material: C.Color.ORANGE.withAlpha(0.12),
      outline: true,
      outlineColor: C.Color.ORANGE,
    },
  });
}
function reset() {
  enabled.value = false;
  mode.value = "plane";
  axis.value = "x";
  offset.value = 0;
  reverse.value = false;
  size.value = 75;
  guide.value = false;
  camera();
}
watch(axis, () => {
  offset.value = axis.value === "z" ? 12.5 : 0;
});
watch([enabled, mode, axis, offset, reverse, size, guide], update);
onMounted(async () => {
  if (!container.value) return;
  try {
    viewer = new C.Viewer(container.value, {
      animation: false,
      timeline: false,
      baseLayerPicker: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: false,
      fullscreenButton: false,
      infoBox: false,
      selectionIndicator: false,
      baseLayer: false,
      terrainProvider: new C.EllipsoidTerrainProvider(),
      skyBox: false,
      skyAtmosphere: false,
      requestRenderMode: false,
      contextOptions: { webgl: { alpha: false, antialias: true } },
    });
    viewer.scene.globe.show = false;
    viewer.scene.fog.enabled = false;
    viewer.scene.screenSpaceCameraController.minimumZoomDistance = 3;
    viewer.scene.screenSpaceCameraController.maximumZoomDistance = 500;
    viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(
      C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK,
    );
    viewer.resolutionScale =
      Math.min(window.devicePixelRatio, 1.5) / window.devicePixelRatio;
    releaseTheme = bindCesiumTheme(viewer, () => ui.theme);
    viewer.entities.add({
      position: C.Matrix4.multiplyByPoint(
        matrix,
        new C.Cartesian3(0, 0, -1),
        new C.Cartesian3(),
      ),
      box: {
        dimensions: new C.Cartesian3(90, 70, 1.5),
        material: C.Color.fromCssColorString("#304853"),
      },
    });
    camera();
    planes = new C.ClippingPlaneCollection({
      planes: [],
      edgeWidth: 1.5,
      edgeColor: C.Color.ORANGE,
      enabled: true,
    });
    url = URL.createObjectURL(
      new Blob([createSectionBuilding()], { type: "model/gltf-binary" }),
    );
    const loaded = await C.Model.fromGltfAsync({
      url,
      modelMatrix: matrix,
      minimumPixelSize: 0,
      allowPicking: true,
    });
    if (disposed) {
      if (!loaded.isDestroyed()) loaded.destroy();
      return;
    }
    loaded.clippingPlanes = planes;
    model = viewer.scene.primitives.add(loaded) as C.Model;
    const markReady = () => {
      if (disposed) return;
      ready.value = true;
      update();
    };
    if (model.ready) markReady();
    else releaseReady = model.readyEvent.addEventListener(markReady);
    model.errorEvent.addEventListener(() => {
      if (!disposed) {
        failed.value = true;
        ready.value = false;
      }
    });
  } catch {
    if (!disposed) failed.value = true;
  }
});
onBeforeUnmount(() => {
  disposed = true;
  releaseReady?.();
  releaseTheme?.();
  if (viewer && !viewer.isDestroyed()) viewer.destroy();
  if (planes && !planes.isDestroyed()) planes.destroy();
  if (url) URL.revokeObjectURL(url);
});
</script>
<template>
  <main class="geo-workspace">
    <header class="geo-heading">
      <div>
        <span class="eyebrow">GEOSPATIAL / 19</span>
        <h1>{{ text("模型剖切", "Model section") }}</h1>
        <p>
          {{
            text(
              "剖面移动 · 内部结构 · 剖切盒",
              "Move section · Internal structure · Section box",
            )
          }}
        </p>
      </div>
      <button @click="reset">{{ text("恢复模型", "Restore model") }}</button>
    </header>
    <div class="geo-layout">
      <section>
        <div class="geo-map">
          <div ref="container" class="geo-map-host"></div>
          <div class="geo-overlay" role="status">
            {{
              failed
                ? text("模型加载失败", "Model loading failed")
                : ready
                  ? text("示例楼宇已就绪", "Example building ready")
                  : text("正在加载楼宇…", "Loading building…")
            }}
          </div>
        </div>
        <section class="geo-chart">
          <div class="geo-stats">
            <span
              >{{ text("示例楼宇", "Example building")
              }}<strong>{{
                text("六层 · 48 × 32m", "6 floors · 48 × 32m")
              }}</strong></span
            ><span
              >{{ text("裁剪方式", "Clipping mode")
              }}<strong>{{
                !enabled
                  ? text("完整模型", "Full model")
                  : mode === "box"
                    ? text("剖切盒", "Section box")
                    : text(
                        `${axis.toUpperCase()} 向剖面`,
                        `${axis.toUpperCase()} section`,
                      )
              }}</strong></span
            ><span
              >{{
                mode === "box"
                  ? text("保留尺寸", "Retained size")
                  : text("剖面位置", "Section position")
              }}<strong>{{
                mode === "box" ? `${size}%` : `${offset} m`
              }}</strong></span
            >
          </div>
        </section>
      </section>
      <aside class="geo-controls">
        <h3>{{ text("剖切控制", "Section controls") }}</h3>
        <fieldset :disabled="!ready" class="section-fieldset">
          <label
            ><input v-model="enabled" type="checkbox" />{{
              text("启用剖切", "Enable clipping")
            }}</label
          >
          <label
            >{{ text("剖切方式", "Section mode")
            }}<select
              v-model="mode"
              :aria-label="text('剖切方式', 'Section mode')"
            >
              <option value="plane">
                {{ text("单平面", "Single plane") }}
              </option>
              <option value="box">{{ text("剖切盒", "Section box") }}</option>
            </select></label
          >
          <template v-if="mode === 'plane'"
            ><label
              >{{ text("剖切方向", "Section axis")
              }}<select
                v-model="axis"
                :aria-label="text('剖切方向', 'Section axis')"
              >
                <option value="x">
                  {{ text("X · 东西", "X · East / west") }}
                </option>
                <option value="y">
                  {{ text("Y · 南北", "Y · North / south") }}
                </option>
                <option value="z">{{ text("Z · 高度", "Z · Height") }}</option>
              </select></label
            ><label
              >{{ text("剖面位置", "Section position") }} · {{ offset }}m<input
                v-model.number="offset"
                type="range"
                :min="limits[0]"
                :max="limits[1]"
                step=".5"
                :aria-label="text('剖面位置', 'Section position')" /></label
            ><label
              ><input v-model="reverse" type="checkbox" />{{
                text("反向保留", "Reverse retained side")
              }}</label
            ></template
          >
          <label v-else
            >{{ text("剖切盒尺寸", "Section box size") }} · {{ size }}%<input
              v-model.number="size"
              type="range"
              min="10"
              max="100"
              step="1"
              :aria-label="text('剖切盒尺寸', 'Section box size')"
          /></label>
          <label
            ><input v-model="guide" type="checkbox" />{{
              text("显示剖切辅助线", "Show section guide")
            }}</label
          ><button @click="camera">{{ text("重置视角", "Reset view") }}</button>
        </fieldset>
        <p class="geo-note">
          {{
            text(
              "拖动滑块查看楼板、房间隔墙、走廊与柱体。左键拖动旋转，滚轮缩放；恢复模型关闭所有剖切。",
              "Move the slider to inspect slabs, room partitions, corridors and columns. Left-drag to orbit and use the wheel to zoom; Restore model disables clipping.",
            )
          }}
        </p>
        <p class="geo-note">
          {{
            text(
              "内置楼宇为结构示例，并非真实 BIM。使用模型本地东、北、上坐标，原点位于底层；剖切仅隐藏几何，不生成实体封口。",
              "The built-in building is a structural example, not real BIM. Coordinates are local east, north and up from the ground floor. Clipping hides geometry without generating solid caps.",
            )
          }}
        </p>
      </aside>
    </div>
  </main>
</template>
<style scoped>
.section-fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
.section-fieldset:disabled {
  opacity: 0.45;
}
</style>
