import { afterEach, describe, expect, it, vi } from "vitest";
import { EntityCollection, Cartesian3 } from "cesium";
import type { Viewer } from "cesium";
import type { CesiumContext } from "../../hooks/useCesium";
import type { AnalysisResult, SceneId } from "../../types";
import { useAnalysisSession } from "./useAnalysisSession";
import { useFloodAnalysis } from "./useFloodAnalysis";
import { useDrawingTools } from "../tools/useDrawingTools";

const terrain = vi.hoisted(() => ({ sample: vi.fn() }));
vi.mock("cesium", async (original) => ({
  ...(await original<typeof import("cesium")>()),
  sampleTerrainMostDetailed: terrain.sample,
}));

function fixture(id: SceneId = "flood") {
  const results: AnalysisResult[] = [];
  const entities = new EntityCollection();
  const context: CesiumContext = {
    viewer: { entities, terrainProvider: {} } as Viewer,
    buildings: null,
    alive: () => true,
    addCleanup: () => {},
    status: { terrain: "ready", buildings: "fallback", message: "" },
    publish: () => {},
  };
  const session = useAnalysisSession(
    () => context,
    { id, params: { playing: false } },
    (result) => results.push(result),
  );
  return { context, session, results, entities };
}

afterEach(() => vi.clearAllMocks());

describe("分析任务生命周期", () => {
  it("缺少真实地形时阻止采样并说明原因", async () => {
    const { session, context, results } = fixture();
    context.status.terrain = "fallback";
    const flood = useFloodAnalysis(
      session,
      () => [],
      () => {},
    );
    await flood.calculateFlood();
    expect(terrain.sample).not.toHaveBeenCalled();
    expect(results.at(-1)?.title).toBe("空间数据尚未就绪");
    expect(session.busy.value).toBe(false);
  });

  it("清除后迟到的采样结果不能覆盖清除状态", async () => {
    const { session, results } = fixture();
    let finish: ((value: []) => void) | undefined;
    terrain.sample.mockReturnValue(
      new Promise<[]>((resolve) => {
        finish = resolve;
      }),
    );
    const flood = useFloodAnalysis(
      session,
      () => [],
      () => {},
    );
    const pending = flood.calculateFlood();
    expect(session.busy.value).toBe(true);
    session.invalidate();
    flood.clear();
    finish?.([]);
    await pending;
    expect(results).toEqual([]);
    expect(session.busy.value).toBe(false);
  });

  it("旧任务失败不能解除新任务的忙碌状态", async () => {
    const { session, results } = fixture();
    let fail: ((reason: Error) => void) | undefined;
    terrain.sample.mockReturnValue(
      new Promise<never>((_resolve, reject) => {
        fail = reject;
      }),
    );
    const flood = useFloodAnalysis(
      session,
      () => [],
      () => {},
    );
    const pending = flood.calculateFlood();
    session.invalidate();
    session.busy.value = true;
    fail?.(new Error("旧请求失败"));
    await pending;
    expect(results).toEqual([]);
    expect(session.busy.value).toBe(true);
  });
});

describe("绘制工具状态机", () => {
  it("测距完成后回到导航，清除同时移除标记和折线", () => {
    const { session, results, entities } = fixture();
    const clearAnalysis = vi.fn();
    const drawing = useDrawingTools(session, {
      clearFlood: vi.fn(),
      clearAnalysis,
      observe: vi.fn(),
      analyzeLine: vi.fn(),
    });
    drawing.setTool("distance");
    drawing.addPoint(Cartesian3.fromDegrees(120, 30));
    drawing.addPoint(Cartesian3.fromDegrees(120.001, 30));
    drawing.finishDrawing();
    expect(results.at(-1)?.title).toBe("空间距离");
    expect(drawing.tool.value).toBe("navigate");
    expect(entities.values).toHaveLength(3);
    const generation = session.generation;
    drawing.clear();
    expect(entities.values).toHaveLength(0);
    expect(clearAnalysis).toHaveBeenCalledOnce();
    expect(session.generation).toBe(generation + 1);
    expect(drawing.pointCount.value).toBe(0);
  });

  it("面积不足三个顶点时保留绘制，完成后才使旧分析失效", () => {
    const { session } = fixture();
    const clearFlood = vi.fn();
    const drawing = useDrawingTools(session, {
      clearFlood,
      clearAnalysis: vi.fn(),
      observe: vi.fn(),
      analyzeLine: vi.fn(),
    });
    drawing.setTool("polygon");
    drawing.addPoint(Cartesian3.fromDegrees(120, 30));
    drawing.addPoint(Cartesian3.fromDegrees(120.001, 30));
    drawing.finishDrawing();
    expect(clearFlood).not.toHaveBeenCalled();
    expect(drawing.tool.value).toBe("polygon");
    drawing.addPoint(Cartesian3.fromDegrees(120.001, 30.001));
    drawing.finishDrawing();
    expect(clearFlood).toHaveBeenCalledOnce();
    expect(drawing.getPolygon()).toHaveLength(3);
    expect(session.generation).toBe(1);
    expect(drawing.tool.value).toBe("navigate");
  });

  it("通视两点独立传递，切换工具不残留上一轮输入", () => {
    const { session } = fixture("visibility");
    const analyzeLine = vi.fn();
    const observe = vi.fn();
    const drawing = useDrawingTools(session, {
      clearFlood: vi.fn(),
      clearAnalysis: vi.fn(),
      observe,
      analyzeLine,
    });
    const a = Cartesian3.fromDegrees(120, 30);
    const b = Cartesian3.fromDegrees(120.001, 30);
    drawing.setTool("sightline");
    drawing.addPoint(a);
    expect(analyzeLine).not.toHaveBeenCalled();
    drawing.addPoint(b);
    expect(analyzeLine).toHaveBeenCalledWith([a, b]);
    expect(drawing.pointCount.value).toBe(0);
    drawing.setTool("observer");
    drawing.addPoint(b);
    expect(observe).toHaveBeenCalledWith(b);
    expect(drawing.tool.value).toBe("navigate");
  });
});
