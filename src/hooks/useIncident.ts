import { computed, onScopeDispose, ref } from "vue";
import type { AnalysisResult } from "../types";

const steps = [
  "idle",
  "alarm",
  "confirmed",
  "dispatched",
  "arrived",
  "resolved",
] as const;
type IncidentStage = (typeof steps)[number];
const labels: Record<IncidentStage, string> = {
  idle: "待开始",
  alarm: "烟感报警",
  confirmed: "火警已确认",
  dispatched: "已通知并派单",
  arrived: "保安已到场",
  resolved: "火警已处置完成",
};

/** 手动与自动演示共用同一条状态流，离开场景时取消计时器。 */
export function useIncident(
  publish: (result: AnalysisResult) => void,
  focus: () => void,
) {
  const incidentStage = ref<IncidentStage>("idle");
  const autoDemo = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const active = computed(
    () => incidentStage.value !== "idle" && incidentStage.value !== "resolved",
  );

  function stopTimer(): void {
    clearTimeout(timer);
    timer = undefined;
  }
  function schedule(): void {
    stopTimer();
    if (autoDemo.value && active.value)
      timer = setTimeout(advanceIncident, 3000);
  }
  function setStage(stage: IncidentStage): void {
    incidentStage.value = stage;
    publish({
      title: labels[stage],
      detail: "B2 栋 2 楼 · 烟感火警模拟数据",
      value: labels[stage],
    });
    schedule();
  }
  function alarm(): void {
    focus();
    setStage("alarm");
  }
  function advanceIncident(): void {
    if (!active.value) return;
    setStage(steps[steps.indexOf(incidentStage.value) + 1]!);
  }
  function resetAlarm(): void {
    stopTimer();
    autoDemo.value = false;
    setStage("idle");
  }
  function toggleDemo(): void {
    if (autoDemo.value && !active.value) alarm();
    else schedule();
  }
  onScopeDispose(stopTimer);
  return {
    incidentStage,
    autoDemo,
    active,
    alarm,
    advanceIncident,
    resetAlarm,
    toggleDemo,
  };
}
