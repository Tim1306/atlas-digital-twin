import { defineStore } from "pinia";
import { repositories } from "../api/repositories";
import type {
  Alarm,
  Device,
  Metric,
  Region,
  TelemetryPoint,
} from "../types/domain";
export const useCampusStore = defineStore("campus", {
  state: () => ({
    devices: [] as Device[],
    regions: [] as Region[],
    alarms: [] as Alarm[],
    telemetry: [] as TelemetryPoint[],
    now: Date.now(),
    speed: 1,
    story: "",
    error: "",
    loading: false,
  }),
  getters: {
    deviceCount: (state) => state.devices.length,
    alarmCount: (state) =>
      state.alarms.filter((a) => a.status !== "resolved").length,
  },
  actions: {
    async initialize(signal?: AbortSignal) {
      this.loading = true;
      try {
        const [devices, regions] = await Promise.all([
          repositories.devices.list(signal),
          repositories.regions.list(signal),
        ]);
        signal?.throwIfAborted();
        this.devices = devices;
        this.regions = regions;
        this.error = "";
      } catch (error) {
        if (!signal?.aborted)
          this.error =
            error instanceof Error ? error.message : "Data unavailable";
      } finally {
        this.loading = false;
      }
    },
    async tick(delta: number, signal?: AbortSignal) {
      if (!Number.isFinite(delta) || delta < 0) return;
      this.now += delta * this.speed;
      try {
        const points = await repositories.telemetry.sample(this.now, signal);
        const alarms = await repositories.alarms.list(signal);
        signal?.throwIfAborted();
        this.telemetry.push(...points);
        this.telemetry = this.telemetry.slice(-720);
        this.alarms = alarms;
        this.error = "";
      } catch (error) {
        if (!signal?.aborted)
          this.error =
            error instanceof Error ? error.message : "Data unavailable";
      }
    },
    latest(metric: Metric) {
      return (
        [...this.telemetry].reverse().find((point) => point.metric === metric)
          ?.value ?? 0
      );
    },
    setSpeed(speed: number) {
      if ([1, 5, 10].includes(speed)) this.speed = speed;
    },
    inject(metric: Metric, value: number) {
      repositories.telemetry.inject(metric, value);
    },
    async updateAlarm(id: string, status: Alarm["status"], actor: string) {
      await repositories.alarms.update(id, status, this.now, actor);
      this.alarms = await repositories.alarms.list();
    },
  },
});
