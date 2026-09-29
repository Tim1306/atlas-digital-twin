import type { Phase } from "./scenarios";
export type WaterPlan = "pump" | "balanced";
export const waterPlans = {
  pump: { zh: "泵闸强排", en: "Pump-led drainage", peak: 1.45 },
  balanced: { zh: "调蓄协同", en: "Storage coordination", peak: 0.85 },
} satisfies Record<WaterPlan, { zh: string; en: string; peak: number }>;
/** 固定演练曲线，展示泵闸与调蓄时序，不进行水动力求解。 */
export function waterDispatch(phase: Phase, progress: number, plan: WaterPlan) {
  const p = Math.max(0, Math.min(1, progress));
  const active = phase === "handling",
    recovered = phase === "verify" || phase === "closed";
  const gateClosure =
    phase === "monitor" ? Math.min(1, Math.max(0, (p - 0.25) / 0.25)) : 1;
  const pumps = active ? [0.16, 0.25, 0.34].filter((t) => p >= t).length : 0;
  const peak = waterPlans[plan].peak;
  const depth =
    phase === "alert" || phase === "confirmed"
      ? 0.4
      : active
        ? p < 0.22
          ? 0.4 + ((peak - 0.4) * p) / 0.22
          : peak * Math.max(0, 1 - (p - 0.22) / 0.7)
        : 0;
  const storage =
    plan === "balanced"
      ? recovered
        ? 1.6
        : active
          ? Math.min(1, Math.max(0, (p - 0.28) / 0.36)) * 1.6
          : 0
      : 0;
  const transfer = recovered
    ? 1
    : active
      ? Math.min(1, Math.max(0, (p - 0.12) / 0.72))
      : 0;
  return {
    active,
    recovered,
    gateClosure,
    pumps,
    depth,
    storage,
    outerLevel:
      phase === "monitor"
        ? 1.1 + p * 4.7
        : recovered
          ? 4.4
          : active
            ? 5.8 - p * 1.4
            : 5.8,
    discharge: pumps * (plan === "balanced" ? 18 : 24),
    diversion: active && plan === "balanced" && p >= 0.28,
    mobileProgress: recovered ? 1 : active ? Math.min(1, p / 0.32) : 0,
    mobileRunning: active && p >= 0.35 && p < 0.94,
    transferred: Math.floor(transfer * 60),
    roadClosed: phase !== "monitor" && phase !== "closed",
    task: recovered
      ? "verify"
      : !active
        ? "watch"
        : p < 0.16
          ? "isolate"
          : p < 0.35
            ? "pump"
            : p < 0.84
              ? "drain"
              : "inspect",
  };
}
