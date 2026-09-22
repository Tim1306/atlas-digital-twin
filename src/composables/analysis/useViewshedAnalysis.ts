import { watch } from "vue";
import * as C from "cesium";
import type { CesiumContext } from "../../hooks/useCesium";
import { withTimeout } from "../../utils/async";
import { errorMessage } from "../../utils/webglHelper";
import {
  buildingIntersection,
  createViewshed,
} from "../../utils/cesiumInternals";
import type { ViewshedHandle } from "../../utils/cesiumInternals";
import type { AnalysisSession } from "./useAnalysisSession";

export function useViewshedAnalysis(
  session: AnalysisSession,
  getDrawings: () => C.Entity[],
  marker: (position: C.Cartesian3, color?: C.Color) => C.Entity | undefined,
) {
  const { context, busy, number, emit, props, ready } = session;
  let viewshed: ViewshedHandle | null = null;
  let observerPoint: C.Cartesian3 | null = null;
  let analysisEntities: C.Entity[] = [];
  function setup(ctx: CesiumContext): void {
    const { viewer } = ctx;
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
          session.generation++;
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

    ctx.addCleanup(clear);
  }
  function clear(): void {
    viewshed?.destroy();
    viewshed = null;
    observerPoint = null;
    analysisEntities.forEach((entity) =>
      context.value?.viewer.entities.remove(entity),
    );
    analysisEntities = [];
  }
  function observe(point: C.Cartesian3): void {
    observerPoint = point;
    void analyzeViewshed();
  }
  async function analyzeLine(points: C.Cartesian3[]): Promise<void> {
    const ctx = context.value;
    if (!ctx || !ready(true)) return;
    const generation = ++session.generation;
    busy.value = true;
    try {
      const positions = points.map((p) => C.Cartographic.fromCartesian(p));
      await withTimeout(
        C.sampleTerrainMostDetailed(ctx.viewer.terrainProvider, positions),
      );
      if (!ctx.alive() || generation !== session.generation) return;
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
            ...getDrawings(),
            ...analysisEntities,
          ]),
        ]),
        60000,
      );
      if (!ctx.alive() || generation !== session.generation) return;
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
      if (ctx.alive() && generation === session.generation)
        emit("result", { title: "通视分析失败", detail: errorMessage(error) });
    } finally {
      if (generation === session.generation) busy.value = false;
    }
  }
  async function analyzeViewshed(): Promise<void> {
    const ctx = context.value;
    if (!ctx || !observerPoint || !ready(true)) return;
    const generation = ++session.generation;
    busy.value = true;
    try {
      const p = C.Cartographic.fromCartesian(observerPoint);
      const result = await withTimeout(
        C.sampleTerrainMostDetailed(ctx.viewer.terrainProvider, [p]),
      );
      if (!ctx.alive() || generation !== session.generation) return;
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
      if (ctx.alive() && generation === session.generation)
        emit("result", { title: "视域分析失败", detail: errorMessage(error) });
    } finally {
      if (generation === session.generation) busy.value = false;
    }
  }

  return { setup, clear, observe, analyzeLine };
}
