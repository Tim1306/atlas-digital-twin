import type { Phase } from "./scenarios";
import { arrivalTimes } from "./worlds/districtLayout";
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
  const active = phase === "handling";
  const recovered = phase === "verify" || phase === "closed";
  const engaged = active || recovered;
  const travel = arrivalTimes.map((at) =>
    recovered ? 1 : active ? Math.min(1, p / at) : 0,
  );
  const evacuation = recovered
    ? 1
    : active
      ? Math.max(0, Math.min(1, (p - 0.16) / 0.78))
      : 0;
  const suppression = active
    ? Math.max(0, Math.min(1, (p - 0.38) / 0.56))
    : recovered
      ? 1
      : 0;
  return {
    active,
    engaged,
    travel,
    arrived: travel.filter((t) => t >= 1).length,
    evacuated: Math.floor(evacuation * 180),
    searched: recovered
      ? 12
      : active
        ? Math.floor(Math.max(0, (p - 0.3) / 0.7) * 12)
        : 0,
    waterLines: active ? (p >= 0.44 ? 2 : p >= 0.24 ? 1 : 0) : 0,
    ladder: recovered
      ? 1
      : active
        ? Math.max(0, Math.min(1, (p - 0.32) / 0.12))
        : 0,
    cordon: phase !== "monitor" && phase !== "closed",
    firePower:
      phase === "alert" || phase === "confirmed"
        ? 1
        : active
          ? 1 - suppression
          : 0,
    smokePower:
      phase === "alert" || phase === "confirmed"
        ? 1
        : active
          ? 1 - suppression * 0.85
          : phase === "verify"
            ? (1 - p) * 0.15
            : 0,
    task: !engaged
      ? "standby"
      : recovered
        ? "complete"
        : p < 0.24
          ? "dispatch"
          : p < 0.4
            ? "supply"
            : p < 0.78
              ? "rescue"
              : "overhaul",
  };
}
