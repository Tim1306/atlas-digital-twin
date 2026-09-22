import { ref, watch } from "vue";
import * as C from "cesium";
import type { CesiumContext } from "../../hooks/useCesium";
import type { HeatPoint, KrigingResponse } from "../../types";
import { CITY } from "../../config/scenes";
import { seededRandom } from "../../utils/webglHelper";
import { heatMaterial } from "../../shaders/cesium/materials";
import type { AnalysisSession } from "./useAnalysisSession";

export function useHeatmapAnalysis(session: AnalysisSession) {
  const { context, busy, number, emit, props } = session;
  const heatPoints = ref<HeatPoint[]>([
    { x: 0.15, y: 0.2, value: 18 },
    { x: 0.45, y: 0.15, value: 28 },
    { x: 0.8, y: 0.25, value: 35 },
    { x: 0.25, y: 0.7, value: 23 },
    { x: 0.65, y: 0.55, value: 41 },
    { x: 0.85, y: 0.85, value: 31 },
    { x: 0.4, y: 0.9, value: 20 },
  ]);

  let heatData: Float32Array | null = null;
  let heatSize = 48;
  let heatWorker: Worker | null = null;
  let heatId = 0;
  let surface: C.Primitive | null = null;
  let currentMaterial: C.Material | null = null;
  function setup(ctx: CesiumContext): void {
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

    ctx.addCleanup(clear);
  }
  function tick(): void {
    if (currentMaterial) {
      currentMaterial.uniforms.u_opacity = number("opacity");
      currentMaterial.uniforms.u_gain = number("gain");
    }
  }
  function clear(): void {
    heatId++;
    heatData = null;
    if (surface) {
      context.value?.viewer.scene.primitives.remove(surface);
      surface = null;
    }
    if (currentMaterial && !currentMaterial.isDestroyed())
      currentMaterial.destroy();
    currentMaterial = null;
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
          props.params.raised
            ? 120 + normalized * number("gain", 1) * 450
            : 110,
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

  return { setup, tick, clear, heatPoints, recalculateHeat, addHeatPoint };
}
