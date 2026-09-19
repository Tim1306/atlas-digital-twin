import { effectScope } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIncident } from "./useIncident";

const scopes: ReturnType<typeof effectScope>[] = [];
function setup() {
  const scope = effectScope();
  scopes.push(scope);
  const publish = vi.fn();
  const focus = vi.fn();
  const incident = scope.run(() => useIncident(publish, focus))!;
  return { ...incident, scope, publish, focus };
}
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop());
  vi.useRealTimers();
});
describe("园区火警演示", () => {
  it("按发现、确认、派单、到场、解除顺序推进，空闲和完成后不能继续", () => {
    const flow = setup();
    flow.advanceIncident();
    expect(flow.incidentStage.value).toBe("idle");
    flow.alarm();
    expect(flow.focus).toHaveBeenCalledOnce();
    expect(flow.active.value).toBe(true);
    for (const expected of ["confirmed", "dispatched", "arrived", "resolved"]) {
      flow.advanceIncident();
      expect(flow.incidentStage.value).toBe(expected);
    }
    flow.advanceIncident();
    expect(flow.incidentStage.value).toBe("resolved");
    expect(flow.active.value).toBe(false);
    flow.resetAlarm();
    expect(flow.incidentStage.value).toBe("idle");
  });
  it("自动演示只运行一轮，重复开启不会叠加计时器", () => {
    vi.useFakeTimers();
    const flow = setup();
    flow.autoDemo.value = true;
    flow.toggleDemo();
    flow.toggleDemo();
    vi.advanceTimersByTime(3000);
    expect(flow.incidentStage.value).toBe("confirmed");
    vi.advanceTimersByTime(9000);
    expect(flow.incidentStage.value).toBe("resolved");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("暂停、重置和销毁场景都会取消下一步", () => {
    vi.useFakeTimers();
    const flow = setup();
    flow.autoDemo.value = true;
    flow.toggleDemo();
    flow.autoDemo.value = false;
    flow.toggleDemo();
    vi.advanceTimersByTime(6000);
    expect(flow.incidentStage.value).toBe("alarm");
    flow.autoDemo.value = true;
    flow.toggleDemo();
    flow.resetAlarm();
    vi.advanceTimersByTime(6000);
    expect(flow.incidentStage.value).toBe("idle");
    flow.autoDemo.value = true;
    flow.toggleDemo();
    flow.scope.stop();
    vi.advanceTimersByTime(6000);
    expect(flow.incidentStage.value).toBe("alarm");
    expect(vi.getTimerCount()).toBe(0);
  });
});
