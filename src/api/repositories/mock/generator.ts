import type {
  Alarm,
  Device,
  Metric,
  Region,
  TelemetryPoint,
} from "../../../types/domain";
import type { Repositories } from "../contracts";
export const metrics: Metric[] = [
  "water_level",
  "temperature",
  "humidity",
  "gas",
  "vibration",
  "current",
];
const bases = [2.4, 26, 58, 12, 2, 16];
const units = ["m", "°C", "%", "ppm", "mm/s", "A"];
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function check(signal?: AbortSignal) {
  signal?.throwIfAborted();
}
export class MockGenerator {
  readonly devices: Device[];
  readonly regions: Region[];
  readonly alarms: Alarm[] = [];
  private overrides = new Map<Metric, number>();
  private lastEvent = -1;
  constructor(
    readonly seed = 42,
    count = 72,
  ) {
    if (!Number.isInteger(count) || count < 50 || count > 100)
      throw new RangeError("Device count must be 50–100");
    const random = seeded(seed);
    this.regions = Array.from({ length: 4 }, (_, i) => ({
      id: `zone-${i + 1}`,
      name: {
        zh: ["生产区", "研发区", "仓储区", "公共区"][i],
        en: ["Production", "Research", "Warehouse", "Public"][i],
      },
      buildings: [{ id: `building-${i + 1}`, name: `B${i + 1}`, level: 4 + i }],
    }));
    this.devices = Array.from({ length: count }, (_, i) => ({
      id: `device-${i + 1}`,
      name: `AT-${String(i + 1).padStart(3, "0")}`,
      type: (
        ["sensor", "camera", "pump", "valve", "fire_equip", "robot"] as const
      )[i % 6],
      zoneId: `zone-${(i % 4) + 1}`,
      buildingId: `building-${(i % 4) + 1}`,
      status: random() > 0.06 ? "online" : "offline",
      position: { x: random() * 40 - 20, y: 0, z: random() * 30 - 15 },
    }));
    // 防汛演示监测点与泵在设备台账中保持稳定身份和位置。
    Object.assign(this.devices[0], {
      name: "WL-01",
      status: "online",
      position: { x: 13, y: 0, z: 2.8 },
    });
    Object.assign(this.devices[2], {
      name: "P-01",
      zoneId: "zone-1",
      buildingId: "building-1",
      status: "online",
      position: { x: 11, y: 0.3, z: -1.3 },
    });
  }
  inject(metric: Metric, value: number) {
    if (!metrics.includes(metric) || !Number.isFinite(value) || value < 0)
      throw new RangeError("Invalid telemetry override");
    this.overrides.set(metric, value);
  }
  reset() {
    this.overrides.clear();
  }
  sample(ts: number): TelemetryPoint[] {
    if (!Number.isFinite(ts) || ts < 0)
      throw new RangeError("Invalid timestamp");
    const seconds = ts / 1000;
    const random = seeded(this.seed + Math.floor(seconds));
    const points = metrics.map((metric, i) => ({
      deviceId: `device-${i + 1}`,
      ts,
      metric,
      unit: units[i],
      value: Math.max(
        0,
        Math.min(
          metric === "humidity" ? 100 : Infinity,
          this.overrides.get(metric) ??
            bases[i] +
              Math.sin(seconds / 90 + i) * bases[i] * 0.08 +
              (random() - 0.5) * bases[i] * 0.02,
        ),
      ),
    }));
    const bucket = Math.floor(seconds / 30);
    if (bucket > this.lastEvent) {
      this.lastEvent = bucket;
      if (bucket % 3 === 0) {
        this.alarms.unshift({
          id: `event-${bucket}`,
          level: "B3",
          type: "inspection",
          deviceId: "device-7",
          zoneId: "zone-3",
          title: { zh: "设备巡检提醒", en: "Equipment inspection due" },
          ts,
          status: "open",
          timeline: [{ ts, action: "open" }],
        });
        this.alarms.splice(100);
      }
    }
    return points;
  }
}
export function createMockRepositories(
  generator = new MockGenerator(),
): Repositories {
  return {
    devices: {
      async list(signal) {
        check(signal);
        return structuredClone(generator.devices);
      },
    },
    regions: {
      async list(signal) {
        check(signal);
        return structuredClone(generator.regions);
      },
    },
    telemetry: {
      async sample(ts, signal) {
        check(signal);
        return generator.sample(ts);
      },
      inject: (metric, value) => generator.inject(metric, value),
      reset: () => generator.reset(),
    },
    alarms: {
      async list(signal) {
        check(signal);
        return structuredClone(generator.alarms);
      },
      async inject(alarm) {
        generator.alarms.unshift(structuredClone(alarm));
        generator.alarms.splice(100);
      },
      async update(id, status, ts, actor) {
        const alarm = generator.alarms.find((item) => item.id === id);
        if (!alarm) throw new Error("Alarm not found");
        alarm.status = status;
        alarm.handler = actor;
        alarm.timeline.push({ ts, action: status, actor });
      },
    },
  };
}
