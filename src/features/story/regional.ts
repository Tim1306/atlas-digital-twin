import type { Phase } from "./scenarios";
export type ReleasePlan = "staged" | "early" | "storage";
export const releasePlans = {
  early: { zh: "提前预泄", en: "Advance release", peak: 1.65 },
  staged: { zh: "梯级错峰", en: "Staggered cascade", peak: 0.92 },
  storage: { zh: "启用滞洪区", en: "Flood storage", peak: 0.42 },
} satisfies Record<ReleasePlan, { zh: string; en: string; peak: number }>;
/** 三种固定情景用于比较调度影响，不作为实时水动力模型。 */
export function basinImpact(phase: Phase, progress: number, plan: ReleasePlan) {
  const p = Math.max(0, Math.min(1, progress)),
    peak = releasePlans[plan].peak;
  const active = phase === "handling",
    recovered = phase === "verify" || phase === "closed";
  const depth =
    phase === "alert" || phase === "confirmed"
      ? 0.25
      : active
        ? p < 0.4
          ? 0.25 + (peak - 0.25) * Math.sin(((p / 0.4) * Math.PI) / 2)
          : peak * Math.cos((((p - 0.4) / 0.6) * Math.PI) / 2)
        : 0;
  const pulse = Math.sin(p * Math.PI);
  const gates: [number, number] = !active
    ? [0, 0]
    : plan === "staged"
      ? [Math.max(0.15, 1 - p * 1.4), Math.min(1, 0.15 + p * 1.2)]
      : plan === "early"
        ? [1, 1]
        : [0.5, 0.4];
  return {
    depth,
    peakDepth: peak,
    riverLevel: 3 + depth,
    lowerLevel: recovered
      ? 102
      : phase === "monitor"
        ? 102 + p * 2
        : 104 + depth,
    evacuated: active ? Math.floor(p * 120) : recovered ? 120 : 0,
    discharge: active
      ? Math.round(
          (plan === "early" ? 860 : plan === "staged" ? 520 : 360) *
            (0.45 + 0.55 * pulse),
        )
      : 120,
    pumpRunning: active,
    gates,
    storageDepth:
      plan === "storage"
        ? active
          ? Math.min(1, p * 2.5) * 1.3
          : recovered
            ? 1.3
            : 0
        : 0,
    front:
      phase === "monitor"
        ? -160 + p * 80
        : phase === "alert"
          ? -80
          : phase === "confirmed"
            ? -40
            : active
              ? -40 + p * 205
              : 165,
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
