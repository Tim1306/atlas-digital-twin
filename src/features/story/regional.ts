import type { Phase } from "./scenarios";
export type ReleasePlan = "staged" | "rapid";
/** 固定情景曲线用于演示方案差异，不作为水动力计算结果。 */
export function basinImpact(phase: Phase, progress: number, plan: ReleasePlan) {
  const p = Math.max(0, Math.min(1, progress)),
    peak = plan === "rapid" ? 1.35 : 0.72;
  const before = phase === "alert" || phase === "confirmed";
  const depth = before
    ? 0.38
    : phase === "handling"
      ? p < 0.35
        ? 0.38 + (peak - 0.38) * Math.sin(((p / 0.35) * Math.PI) / 2)
        : peak * Math.cos((((p - 0.35) / 0.65) * Math.PI) / 2)
      : 0;
  return {
    depth,
    riverLevel: 2 + depth * 1.8,
    evacuated:
      phase === "handling"
        ? Math.floor(p * 120)
        : phase === "verify" || phase === "closed"
          ? 120
          : 0,
    discharge: phase === "handling" ? (plan === "rapid" ? 860 : 520) : 120,
    pumpRunning: phase === "handling",
    peakDepth: peak,
  };
}
export function fireDeployment(phase: Phase, progress: number) {
  const p = Math.max(0, Math.min(1, progress));
  return {
    arrived:
      phase === "handling"
        ? p > 0.42
          ? 2
          : p > 0.2
            ? 1
            : 0
        : phase === "verify" || phase === "closed"
          ? 2
          : 0,
    evacuated:
      phase === "handling"
        ? Math.floor(p * 80)
        : phase === "verify" || phase === "closed"
          ? 80
          : 0,
    active: phase === "handling",
  };
}
