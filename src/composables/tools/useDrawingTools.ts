import { ref } from "vue";
import * as C from "cesium";
import { polygonArea, lineDistance } from "../../utils/cesiumHelper";
import type { ToolMode } from "../../types";
import type { AnalysisSession } from "../analysis/useAnalysisSession";

interface DrawingCallbacks {
  clearFlood: () => void;
  clearAnalysis: () => void;
  observe: (point: C.Cartesian3) => void;
  analyzeLine: (points: C.Cartesian3[]) => void;
}

export function useDrawingTools(
  session: AnalysisSession,
  callbacks: DrawingCallbacks,
) {
  const { context, props, emit } = session;
  const tool = ref<ToolMode>("navigate");
  const instruction = ref("拖动平移 · 右键缩放 · 中键旋转");
  const pointCount = ref(0);
  let selectedPolygon: C.Cartesian3[] = [];
  let inputPoints: C.Cartesian3[] = [];
  let drawings: C.Entity[] = [];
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

  function addPoint(p: C.Cartesian3): void {
    const ctx = context.value;
    if (!ctx) return;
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
      callbacks.observe(p);
      setTool("navigate");
    }
    if (tool.value === "sightline" && inputPoints.length === 2) {
      const points = [...inputPoints];
      setTool("navigate");
      callbacks.analyzeLine(points);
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
    callbacks.clearFlood();
    session.invalidate();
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
    session.invalidate();
    callbacks.clearAnalysis();
    drawings.forEach((entity) => ctx.viewer.entities.remove(entity));
    drawings = [];
    selectedPolygon = [];
    inputPoints = [];
    props.params.playing = false;
    setTool("navigate");
    emit("result", { title: "已清除", detail: "分析结果和绘制对象已重置" });
  }
  return {
    tool,
    instruction,
    pointCount,
    setTool,
    marker,
    addPoint,
    finishDrawing,
    clear,
    getPolygon: () => selectedPolygon,
    setPolygon: (points: C.Cartesian3[]) => {
      selectedPolygon = points;
    },
    getDrawings: () => drawings,
  };
}
