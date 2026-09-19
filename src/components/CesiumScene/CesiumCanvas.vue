<script setup lang="ts">
import { ref, watch } from "vue";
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
  ToolMode,
  HeatPoint,
  KrigingResponse,
} from "../../types";
import { CITY, LAKE } from "../../config/scenes";
import {
  coordinate,
  polygonArea,
  lineDistance,
} from "../../utils/cesiumHelper";
import { insidePolygon } from "../../utils/kriging";
import { withTimeout } from "../../utils/async";
import { errorMessage, seededRandom } from "../../utils/webglHelper";
import {
  buildingIntersection,
  createViewshed,
} from "../../utils/cesiumInternals";
import type { ViewshedHandle } from "../../utils/cesiumInternals";
import { floodMaterial, heatMaterial } from "../../shaders/cesium/materials";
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
const tool = ref<ToolMode>("navigate");
const busy = ref(false);
const instruction = ref("拖动平移 · 右键缩放 · 中键旋转");
const pointCount = ref(0);
const heatPoints = ref<HeatPoint[]>([
  { x: 0.15, y: 0.2, value: 18 },
  { x: 0.45, y: 0.15, value: 28 },
  { x: 0.8, y: 0.25, value: 35 },
  { x: 0.25, y: 0.7, value: 23 },
  { x: 0.65, y: 0.55, value: 41 },
  { x: 0.85, y: 0.85, value: 31 },
  { x: 0.4, y: 0.9, value: 20 },
]);
const number = (key: string, fallback = 0): number =>
  Number(props.params[key] ?? fallback);
const lake =
  props.initialRegion === "lake" ||
  ["water", "flood", "elevation"].includes(props.id);
const site = lake ? LAKE : CITY;
let selectedPolygon: C.Cartesian3[] = [];
let inputPoints: C.Cartesian3[] = [];
let drawings: C.Entity[] = [];
let analysisEntities: C.Entity[] = [];
let resultGeneration = 0;
let floodSamples: { x: number; y: number; height: number; inside: boolean }[] =
  [];
let floodCellArea = 0;
let floodTexture: HTMLCanvasElement | null = null;
let floodBounds = C.Rectangle.fromDegrees(-120.055, 38.925, -120.025, 38.948);
let surface: C.Primitive | null = null;
let currentMaterial: C.Material | null = null;
let viewshed: ViewshedHandle | null = null;
let observerPoint: C.Cartesian3 | null = null;
let heatData: Float32Array | null = null;
let heatSize = 48;
let heatWorker: Worker | null = null;
let heatId = 0;
const { context } = useCesium(
  container,
  lake,
  setup,
  (value) => emit("status", value),
  (value) => emit("metrics", value),
);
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
  if (props.id === "heatmap") {
    heatWorker = new Worker(
      new URL("../../workers/kriging.worker.ts", import.meta.url),
      { type: "module" },
    );
    heatWorker.onmessage = (event: MessageEvent<KrigingResponse>): void => {
      if (!ctx.alive() || event.data.id !== heatId) return;
      busy.value = false;
      if (event.data.error) {
        emit("result", { title: "插值失败", detail: event.data.error });
        return;
      }
      heatData = event.data.data ?? null;
      heatSize = event.data.size;
      renderHeat();
      emit("result", {
        title: "克里金插值完成",
        detail: `${heatPoints.value.length} 个模拟温度点 · ${heatSize}×${heatSize} 网格 · 图例范围 10–45 °C`,
      });
    };
    heatWorker.onerror = () => {
      if (!ctx.alive()) return;
      busy.value = false;
      emit("result", {
        title: "插值失败",
        detail: "计算线程异常，请重试或切换场景。",
      });
    };
    ctx.addCleanup(() => heatWorker?.terminate());
    recalculateHeat();
    ctx.addCleanup(
      watch(() => [props.params.raised, props.params.gain], renderHeat),
    );
  }
  ctx.addCleanup(
    viewer.camera.moveStart.addEventListener(() => {
      if (viewshed) {
        viewshed.destroy();
        viewshed = null;
        emit("result", {
          title: "视角已改变",
          detail: "瓦片覆盖可能变化，请重新设置观察点计算视域。",
        });
      }
    }),
  );
  let flightProgress = 0;
  if (props.id === "flight") {
    const pathPositions = C.Cartesian3.fromDegreesArrayHeights([
      -122.418, 37.785, 450, -122.412, 37.798, 480, -122.397, 37.802, 420,
      -122.393, 37.789, 500, -122.409, 37.784, 420, -122.418, 37.785, 450,
    ]);
    const spline = new C.CatmullRomSpline({
      times: [0, 1, 2, 3, 4, 5],
      points: pathPositions,
    });
    const path = viewer.entities.add({
      polyline: {
        positions: pathPositions,
        width: 2,
        material: C.Color.fromCssColorString("#69e0b2"),
      },
    });
    ctx.addCleanup(
      watch(
        () => props.params.path,
        (v) => (path.show = Boolean(v)),
        { immediate: true },
      ),
    );
    const updateCamera = (): void => {
      const t = Math.min(4.999, (number("progress") / 100) * 5);
      const p = spline.evaluate(t);
      const ahead = spline.evaluate(Math.min(5, t + 0.02));
      const direction = C.Cartesian3.normalize(
        C.Cartesian3.subtract(ahead, p, new C.Cartesian3()),
        new C.Cartesian3(),
      );
      const up = C.Ellipsoid.WGS84.geodeticSurfaceNormal(p);
      viewer.camera.setView({ destination: p, orientation: { direction, up } });
    };
    ctx.addCleanup(
      watch(
        () => props.params.progress,
        () => {
          flightProgress = number("progress");
          updateCamera();
        },
      ),
    );
  }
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
    watch(
      () => props.params.level,
      () => {
        renderFlood();
        updateFloodResult();
      },
    ),
  );
  if (props.id === "visibility") {
    ctx.addCleanup(
      watch(
        () => [
          props.params.observerHeight,
          props.params.targetHeight,
          props.params.radius,
          props.params.heading,
          props.params.fov,
          props.params.verticalFov,
          props.params.pitch,
        ],
        () => {
          resultGeneration++;
          busy.value = false;
          viewshed?.destroy();
          viewshed = null;
          analysisEntities.forEach((e) => viewer.entities.remove(e));
          analysisEntities = [];
          emit("result", {
            title: "参数已改变",
            detail: "请重新运行通视或点击观察点更新视域",
          });
        },
      ),
    );
  }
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
      if (currentMaterial) {
        const u = currentMaterial.uniforms;
        if (props.id === "heatmap") {
          u.u_opacity = number("opacity");
          u.u_gain = number("gain");
        }
      }
      if (props.id === "flight" && props.params.playing) {
        flightProgress += ((delta * number("speed")) / 60) * 100;
        if (flightProgress >= 100) {
          flightProgress = 100;
          props.params.playing = false;
        }
        props.params.progress = flightProgress;
      }
      if (props.id === "flood" && props.params.playing && floodSamples.length) {
        props.params.level = Math.min(
          2050,
          number("level") + delta * number("speed"),
        );
        if (number("level") >= 2050) props.params.playing = false;
      }
    }),
  );
  ctx.addCleanup(() => {
    resultGeneration++;
    highlighted = null;
    originalColor = null;
    viewshed?.destroy();
    viewshed = null;
    if (currentMaterial && !currentMaterial.isDestroyed())
      currentMaterial.destroy();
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
function setTool(value: ToolMode): void {
  tool.value = value;
  inputPoints = [];
  pointCount.value = 0;
  instruction.value =
    value === "navigate"
      ? "拖动平移 · 右键缩放 · 中键旋转"
      : value === "observer"
        ? "单击地形设置观察点，执行含建筑遮挡的视域分析"
        : value === "sightline"
          ? "依次点击观察点和目标点，自动执行通视分析"
          : value === "polygon" || value === "area"
            ? "单击添加顶点 · 至少三点 · 右键或点击「完成」"
            : value === "distance"
              ? "单击添加测量点 · 右键或点击「完成」"
              : "点击建筑查看属性，点击地形读取坐标";
}
function marker(
  position: C.Cartesian3,
  color = C.Color.fromCssColorString("#8af0c3"),
): C.Entity | undefined {
  const ctx = context.value;
  if (!ctx) return;
  const e = ctx.viewer.entities.add({
    position,
    point: {
      pixelSize: 8,
      color,
      outlineColor: C.Color.fromCssColorString("#152623"),
      outlineWidth: 2,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
  });
  drawings.push(e);
  return e;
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
  inputPoints.push(p);
  pointCount.value = inputPoints.length;
  marker(p);
  if (inputPoints.length > 1) {
    const e = ctx.viewer.entities.add({
      polyline: {
        positions: [inputPoints[inputPoints.length - 2]!, p],
        width: 2,
        material: C.Color.fromCssColorString("#8af0c3"),
        depthFailMaterial: C.Color.fromCssColorString("#8af0c366"),
      },
    });
    drawings.push(e);
  }
  if (tool.value === "observer") {
    observerPoint = p;
    void analyzeViewshed();
    setTool("navigate");
  }
  if (tool.value === "sightline" && inputPoints.length === 2) {
    const points = [...inputPoints];
    setTool("navigate");
    void analyzeLine(points);
  }
}
function finishDrawing(): void {
  const ctx = context.value;
  if (!ctx || !["area", "distance", "polygon"].includes(tool.value)) return;
  if (tool.value === "distance" && inputPoints.length >= 2) {
    emit("result", {
      title: "空间距离",
      value: `${lineDistance(inputPoints).toFixed(1)} m`,
      detail: "点间三维折线长度，不是贴地距离",
    });
    setTool("navigate");
    return;
  }
  if (inputPoints.length < 3 || polygonArea(inputPoints) < 1) {
    instruction.value = "至少选择三个不同位置的顶点";
    return;
  }
  if (floodSamples.length) {
    floodSamples = [];
    floodTexture = null;
    props.params.playing = false;
    if (surface) {
      ctx.viewer.scene.primitives.remove(surface);
      surface = null;
    }
  }
  resultGeneration++;
  busy.value = false;
  selectedPolygon = [...inputPoints];
  const e = ctx.viewer.entities.add({
    polygon: {
      hierarchy: new C.PolygonHierarchy(selectedPolygon),
      material: C.Color.fromCssColorString("#75d8af").withAlpha(0.12),
      outline: true,
      outlineColor: C.Color.fromCssColorString("#75d8af"),
    },
  });
  drawings.push(e);
  emit("result", {
    title: "分析区域已绘制",
    value: `${(polygonArea(selectedPolygon) / 1e6).toFixed(3)} km²`,
    detail: "局部 ENU 平面近似面积 · 可点击「计算淹没」采样真实地形",
  });
  setTool("navigate");
}
function clear(): void {
  const ctx = context.value;
  if (!ctx) return;
  resultGeneration++;
  viewshed?.destroy();
  viewshed = null;
  observerPoint = null;
  [...drawings, ...analysisEntities].forEach((e) =>
    ctx.viewer.entities.remove(e),
  );
  drawings = [];
  analysisEntities = [];
  selectedPolygon = [];
  inputPoints = [];
  floodSamples = [];
  floodTexture = null;
  heatId++;
  heatData = null;
  busy.value = false;
  props.params.playing = false;
  if (surface) {
    ctx.viewer.scene.primitives.remove(surface);
    surface = null;
  }
  if (currentMaterial && !currentMaterial.isDestroyed())
    currentMaterial.destroy();
  currentMaterial = null;
  setTool("navigate");
  emit("result", { title: "已清除", detail: "分析结果和绘制对象已重置" });
}
function ready(buildings = false): boolean {
  const ctx = context.value;
  if (!ctx) return false;
  if (
    ctx.status.terrain !== "ready" ||
    (buildings && (ctx.status.buildings !== "ready" || !ctx.buildings?.show))
  ) {
    emit("result", {
      title: "空间数据尚未就绪",
      detail: buildings
        ? "需要真实地形和当前区域建筑加载完成，且建筑图层可见。请等待或点击重试数据。"
        : "需要真实地形。当前基础椭球不能用于真实分析。",
    });
    return false;
  }
  return true;
}
async function calculateFlood(): Promise<void> {
  const ctx = context.value;
  if (!ctx || !ready()) return;
  const generation = ++resultGeneration;
  busy.value = true;
  try {
    if (!selectedPolygon.length) {
      selectedPolygon = C.Cartesian3.fromDegreesArray([
        -120.055, 38.925, -120.025, 38.925, -120.025, 38.948, -120.055, 38.948,
      ]);
    }
    const vertices = selectedPolygon.map((p) =>
      C.Cartographic.fromCartesian(p),
    );
    floodBounds = C.Rectangle.fromCartographicArray(vertices);
    const polygon = vertices.map((p) => ({ x: p.longitude, y: p.latitude }));
    const size = 48;
    const locations: C.Cartographic[] = [];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        locations.push(
          new C.Cartographic(
            floodBounds.west + ((x + 0.5) / size) * floodBounds.width,
            floodBounds.south + ((y + 0.5) / size) * floodBounds.height,
          ),
        );
    const result = await withTimeout(
      C.sampleTerrainMostDetailed(ctx.viewer.terrainProvider, locations),
      60000,
    );
    if (!ctx.alive() || generation !== resultGeneration) return;
    if (result.some((p) => !Number.isFinite(p.height)))
      throw new Error("部分地形高程不可用，请缩小分析区域后重试");
    floodSamples = result.map((p) => ({
      x: p.longitude,
      y: p.latitude,
      height: p.height,
      inside: insidePolygon(p.longitude, p.latitude, polygon),
    }));
    const boundsCorners = C.Cartesian3.fromRadiansArray([
      floodBounds.west,
      floodBounds.south,
      floodBounds.east,
      floodBounds.south,
      floodBounds.east,
      floodBounds.north,
      floodBounds.west,
      floodBounds.north,
    ]);
    floodCellArea = polygonArea(boundsCorners) / (size * size);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const drawing = canvas.getContext("2d");
    if (!drawing) throw new Error("无法创建高程纹理");
    const image = drawing.createImageData(size, size);
    const minimum = Math.min(...result.map((p) => p.height));
    const range = Math.max(
      1,
      Math.max(...result.map((p) => p.height)) - minimum,
    );
    floodSamples.forEach((sample, i) => {
      const value = Math.round(((sample.height - minimum) / range) * 65535);
      const pixel = ((size - 1 - Math.floor(i / size)) * size + (i % size)) * 4;
      image.data[pixel] = value >> 8;
      image.data[pixel + 1] = value & 255;
      image.data[pixel + 2] = sample.inside ? 255 : 0;
      image.data[pixel + 3] = 255;
    });
    drawing.putImageData(image, 0, 0);
    floodTexture = canvas;
    if (surface) {
      ctx.viewer.scene.primitives.remove(surface);
      surface = null;
    }
    if (currentMaterial && !currentMaterial.isDestroyed())
      currentMaterial.destroy();
    currentMaterial = new C.Material({
      fabric: {
        source: floodMaterial,
        uniforms: {
          u_heights: floodTexture,
          u_level: number("level"),
          u_min: minimum,
          u_range: range,
        },
      },
      minificationFilter: C.TextureMinificationFilter.NEAREST,
      magnificationFilter: C.TextureMagnificationFilter.NEAREST,
      translucent: true,
    });
    renderFlood();
    updateFloodResult();
  } catch (error: unknown) {
    if (ctx.alive() && generation === resultGeneration)
      emit("result", { title: "淹没分析失败", detail: errorMessage(error) });
  } finally {
    if (generation === resultGeneration) busy.value = false;
  }
}
let lastFloodLevel = -Infinity;
function renderFlood(): void {
  const ctx = context.value;
  if (!ctx || !floodTexture || !currentMaterial || !floodSamples.length) return;
  currentMaterial.uniforms.u_level = number("level");
  // 水位动画按 0.5m 重建几何，避免逐帧生成大量 buffer。
  const level = Math.round(number("level") * 2) / 2;
  if (surface && level === lastFloodLevel) return;
  lastFloodLevel = level;
  if (surface) ctx.viewer.scene.primitives.remove(surface);
  surface = ctx.viewer.scene.primitives.add(
    new C.Primitive({
      geometryInstances: new C.GeometryInstance({
        geometry: new C.RectangleGeometry({
          rectangle: floodBounds,
          height: level,
          vertexFormat:
            C.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat,
        }),
      }),
      appearance: new C.MaterialAppearance({
        material: currentMaterial,
        translucent: true,
        faceForward: true,
        renderState: {
          depthTest: { enabled: true },
          depthMask: false,
          blending: C.BlendingState.ALPHA_BLEND,
        },
      }),
      asynchronous: false,
    }),
  );
}
function updateFloodResult(): void {
  if (!floodSamples.length) return;
  const wet = floodSamples.filter(
    (p) => p.inside && p.height <= number("level"),
  ).length;
  emit("result", {
    title: "等水位淹没估算",
    value: `${((wet * floodCellArea) / 1e6).toFixed(3)} km²`,
    detail: `水位 ${number("level").toFixed(1)}m · 48×48 高程网格\n单元约 ${Math.sqrt(floodCellArea).toFixed(0)}m · 不含水动力与连通性`,
  });
}
function recalculateHeat(): void {
  if (!heatWorker) return;
  busy.value = true;
  heatWorker.postMessage({
    id: ++heatId,
    points: heatPoints.value.map((p) => ({ ...p })),
    size: 48,
  });
}
function addHeatPoint(): void {
  if (heatPoints.value.length >= 32) return;
  const random = seededRandom(heatPoints.value.length * 83);
  heatPoints.value.push({
    x: 0.1 + random() * 0.8,
    y: 0.1 + random() * 0.8,
    value: Math.round(15 + random() * 25),
  });
  recalculateHeat();
}
function renderHeat(): void {
  const ctx = context.value;
  if (!ctx || !heatData) return;
  const size = heatSize;
  if (surface) ctx.viewer.scene.primitives.remove(surface);
  if (currentMaterial && !currentMaterial.isDestroyed())
    currentMaterial.destroy();
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const draw = canvas.getContext("2d");
  if (!draw) return;
  const image = draw.createImageData(size, size);
  const positions: number[] = [],
    st: number[] = [],
    indices: number[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const normalized = Math.max(0, Math.min(1, (heatData[i]! - 10) / 35));
      image.data.set(
        [Math.round(normalized * 255), 0, 0, 255],
        ((size - 1 - y) * size + x) * 4,
      );
      const p = C.Cartesian3.fromDegrees(
        CITY.longitude - 0.008 + (x / (size - 1)) * 0.016,
        CITY.latitude - 0.006 + (y / (size - 1)) * 0.012,
        props.params.raised ? 120 + normalized * number("gain", 1) * 450 : 110,
      );
      positions.push(p.x, p.y, p.z);
      st.push(x / (size - 1), y / (size - 1));
      if (x < size - 1 && y < size - 1)
        indices.push(i, i + 1, i + size, i + 1, i + size + 1, i + size);
    }
  draw.putImageData(image, 0, 0);
  currentMaterial = new C.Material({
    fabric: {
      source: heatMaterial,
      uniforms: {
        u_field: canvas,
        u_gain: number("gain", 1),
        u_opacity: number("opacity", 0.75),
      },
    },
    translucent: true,
  });
  let geometry = new C.Geometry({
    attributes: Object.assign(new C.GeometryAttributes(), {
      position: new C.GeometryAttribute({
        componentDatatype: C.ComponentDatatype.DOUBLE,
        componentsPerAttribute: 3,
        values: new Float64Array(positions),
      }),
      st: new C.GeometryAttribute({
        componentDatatype: C.ComponentDatatype.FLOAT,
        componentsPerAttribute: 2,
        values: new Float32Array(st),
      }),
    }),
    indices: new Uint16Array(indices),
    primitiveType: C.PrimitiveType.TRIANGLES,
    boundingSphere: C.BoundingSphere.fromVertices(positions),
  });
  geometry = C.GeometryPipeline.computeNormal(geometry);
  surface = ctx.viewer.scene.primitives.add(
    new C.Primitive({
      geometryInstances: new C.GeometryInstance({ geometry }),
      appearance: new C.MaterialAppearance({
        material: currentMaterial,
        translucent: true,
        faceForward: true,
        renderState: {
          depthTest: { enabled: true },
          depthMask: false,
          blending: C.BlendingState.ALPHA_BLEND,
        },
      }),
      asynchronous: false,
    }),
  );
}
async function analyzeLine(points: C.Cartesian3[]): Promise<void> {
  const ctx = context.value;
  if (!ctx || !ready(true)) return;
  const generation = ++resultGeneration;
  busy.value = true;
  try {
    const positions = points.map((p) => C.Cartographic.fromCartesian(p));
    await withTimeout(
      C.sampleTerrainMostDetailed(ctx.viewer.terrainProvider, positions),
    );
    if (!ctx.alive() || generation !== resultGeneration) return;
    const start = C.Cartesian3.fromRadians(
      positions[0]!.longitude,
      positions[0]!.latitude,
      positions[0]!.height + number("observerHeight", 30),
    );
    const end = C.Cartesian3.fromRadians(
      positions[1]!.longitude,
      positions[1]!.latitude,
      positions[1]!.height + number("targetHeight", 2),
    );
    const distance = C.Cartesian3.distance(start, end);
    if (distance < 1)
      throw new Error("两点距离过近，请选择至少相距 1 米的目标");
    const count = Math.min(2048, Math.max(64, Math.ceil(distance / 8)));
    const samples: C.Cartographic[] = [];
    const line: C.Cartesian3[] = [];
    for (let i = 1; i < count; i++) {
      const p = C.Cartesian3.lerp(start, end, i / count, new C.Cartesian3());
      line.push(p);
      samples.push(C.Cartographic.fromCartesian(p));
    }
    const heights = samples.map((p) => p.height);
    const direction = C.Cartesian3.normalize(
      C.Cartesian3.subtract(end, start, new C.Cartesian3()),
      new C.Cartesian3(),
    );
    const [terrain, hit] = await withTimeout(
      Promise.all([
        C.sampleTerrainMostDetailed(ctx.viewer.terrainProvider, samples),
        buildingIntersection(ctx.viewer.scene, new C.Ray(start, direction), [
          ...drawings,
          ...analysisEntities,
        ]),
      ]),
      60000,
    );
    if (!ctx.alive() || generation !== resultGeneration) return;
    if (terrain.some((p) => !Number.isFinite(p.height)))
      throw new Error("地形采样不完整，无法判定通视");
    let block: C.Cartesian3 | null = null;
    let reason = "";
    const i = terrain.findIndex((p, j) => p.height > heights[j]! + 0.5);
    if (i >= 0) {
      block = line[i]!;
      reason = "地形";
    }
    if (
      hit &&
      C.Cartesian3.distance(start, hit.position) < distance - 0.5 &&
      (!block ||
        C.Cartesian3.distance(start, hit.position) <
          C.Cartesian3.distance(start, block))
    ) {
      block = hit.position;
      reason = "建筑或不透明几何";
    }
    const addLine = (
      a: C.Cartesian3,
      b: C.Cartesian3,
      color: C.Color,
    ): void => {
      analysisEntities.push(
        ctx.viewer.entities.add({
          polyline: {
            positions: [a, b],
            width: 4,
            material: color,
            depthFailMaterial: color.withAlpha(0.6),
          },
        }),
      );
    };
    addLine(start, block ?? end, C.Color.fromCssColorString("#69e5ae"));
    if (block) {
      addLine(block, end, C.Color.fromCssColorString("#f07366"));
      marker(block, C.Color.fromCssColorString("#f07366"));
    }
    emit("result", {
      title: block ? "存在遮挡" : "采样范围内通视",
      value: `${distance.toFixed(1)} m`,
      detail: block
        ? `首个检测遮挡：${reason}\n距观察点 ${C.Cartesian3.distance(start, block).toFixed(1)}m · 地形间距约 ${(distance / count).toFixed(1)}m`
        : `含精细建筑射线检测 · 地形间距约 ${(distance / count).toFixed(1)}m\n结果仍受建筑完整性与地形精度影响`,
    });
  } catch (error: unknown) {
    if (ctx.alive() && generation === resultGeneration)
      emit("result", { title: "通视分析失败", detail: errorMessage(error) });
  } finally {
    if (generation === resultGeneration) busy.value = false;
  }
}
async function analyzeViewshed(): Promise<void> {
  const ctx = context.value;
  if (!ctx || !observerPoint || !ready(true)) return;
  const generation = ++resultGeneration;
  busy.value = true;
  try {
    const p = C.Cartographic.fromCartesian(observerPoint);
    const result = await withTimeout(
      C.sampleTerrainMostDetailed(ctx.viewer.terrainProvider, [p]),
    );
    if (!ctx.alive() || generation !== resultGeneration) return;
    if (!Number.isFinite(result[0]!.height))
      throw new Error("观察点地形高度不可用");
    const observer = C.Cartesian3.fromRadians(
      p.longitude,
      p.latitude,
      result[0]!.height + number("observerHeight"),
    );
    viewshed?.destroy();
    viewshed = createViewshed(ctx.viewer.scene, observer, {
      radius: number("radius"),
      heading: number("heading"),
      fov: number("fov"),
      verticalFov: number("verticalFov"),
      pitch: number("pitch"),
    });
    marker(observer, C.Color.YELLOW);
    emit("result", {
      title: "视域分析 · 含已加载建筑",
      detail:
        "绿色：可见 · 红色：遮挡\n观察点深度立方体 1024px · 近似分析\n超出当前瓦片覆盖的区域不保证完整，移动视角后请重新分析。",
    });
  } catch (error: unknown) {
    if (ctx.alive() && generation === resultGeneration)
      emit("result", { title: "视域分析失败", detail: errorMessage(error) });
  } finally {
    if (generation === resultGeneration) busy.value = false;
  }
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
    <button title="默认视角" @click="home">⌂</button
    ><button
      :class="{ active: tool === 'pick' }"
      title="拾取属性"
      @click="setTool('pick')"
    >
      ⌖</button
    ><button
      :class="{ active: tool === 'distance' }"
      title="距离测量"
      @click="setTool('distance')"
    >
      ↔</button
    ><button
      :class="{ active: tool === 'area' }"
      title="面积测量"
      @click="setTool('area')"
    >
      ▱</button
    ><span></span><button title="清除绘制和分析" @click="clear">×</button>
  </div>
  <div v-if="!hideRegion" class="region-switch">
    <span class="live-dot"></span
    ><select
      aria-label="区域预设"
      :value="lake ? 'lake' : 'city'"
      @change="
        chooseRegion(
          ($event.target as HTMLSelectElement).value as 'city' | 'lake',
        )
      "
    >
      <option value="city">旧金山 · 城市建筑</option>
      <option value="lake">太浩湖 · 山地地形</option>
    </select>
  </div>
  <div class="map-hint">
    <span>{{ instruction }}</span
    ><button
      v-if="['distance', 'area', 'polygon'].includes(tool) && pointCount > 1"
      @click="finishDrawing"
    >
      完成绘制
    </button>
  </div>
  <div v-if="id === 'flight'" class="floating-actions">
    <button
      @click="
        params.progress = 0;
        params.playing = true;
      "
    >
      重新播放</button
    ><span>60 秒预设巡检路径 · 可拖动右侧进度</span>
  </div>
  <div v-if="id === 'flood'" class="floating-actions">
    <button @click="setTool('polygon')">绘制分析区</button
    ><button :disabled="busy" class="primary" @click="calculateFlood">
      {{ busy ? "正在采样真实地形…" : "计算淹没" }}</button
    ><span>未绘制时使用预设区域</span>
  </div>
  <div v-if="id === 'visibility'" class="floating-actions">
    <button :disabled="busy" @click="setTool('sightline')">两点通视</button
    ><button :disabled="busy" class="primary" @click="setTool('observer')">
      设置观察点 · 视域</button
    ><span v-if="busy">分析中…</span><span v-else>绿：可见 · 红：遮挡</span>
  </div>
  <div v-if="id === 'heatmap'" class="heat-editor">
    <div class="heat-editor-head">
      <span>模拟温度监测点</span><button @click="addHeatPoint">＋ 添加</button>
    </div>
    <div class="heat-points">
      <label v-for="(point, i) in heatPoints" :key="i"
        ><span>P{{ String(i + 1).padStart(2, "0") }}</span
        ><input
          aria-label="温度"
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
      ><span>{{ params.raised ? "三维曲面" : "二维热力场" }}</span
      ><span>45°C</span>
    </div>
    <small>{{ busy ? "正在计算…" : "普通克里金 · 模拟数据" }}</small>
  </div>
</template>
