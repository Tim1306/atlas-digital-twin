import { ref } from "vue";
import type { CesiumContext } from "../../hooks/useCesium";
import type { AnalysisResult, SceneId, SceneParameters } from "../../types";

/** 各分析共享任务代次，清除或重绘后拒绝迟到结果。 */
export function useAnalysisSession(
  getContext: () => CesiumContext | null | undefined,
  props: { readonly id: SceneId; readonly params: SceneParameters },
  publish: (result: AnalysisResult) => void,
) {
  const context = {
    get value() {
      return getContext();
    },
  };
  const busy = ref(false);
  const number = (key: string, fallback = 0): number =>
    Number(props.params[key] ?? fallback);
  const emit = (_event: "result", result: AnalysisResult): void =>
    publish(result);
  const session = {
    context,
    props,
    busy,
    number,
    emit,
    generation: 0,
    ready,
    invalidate,
  };
  function invalidate(): void {
    session.generation++;
    busy.value = false;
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

  return session;
}
export type AnalysisSession = ReturnType<typeof useAnalysisSession>;
