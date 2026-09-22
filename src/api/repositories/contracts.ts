import type {
  Alarm,
  Device,
  Metric,
  Region,
  TelemetryPoint,
} from "../../types/domain";
export interface DeviceRepository {
  list(signal?: AbortSignal): Promise<Device[]>;
}
export interface RegionRepository {
  list(signal?: AbortSignal): Promise<Region[]>;
}
export interface TelemetryRepository {
  sample(ts: number, signal?: AbortSignal): Promise<TelemetryPoint[]>;
  inject(metric: Metric, value: number): void;
  reset(): void;
}
export interface AlarmRepository {
  list(signal?: AbortSignal): Promise<Alarm[]>;
  inject(alarm: Alarm): Promise<void>;
  update(
    id: string,
    status: Alarm["status"],
    ts: number,
    actor: string,
  ): Promise<void>;
}
export interface Repositories {
  devices: DeviceRepository;
  regions: RegionRepository;
  telemetry: TelemetryRepository;
  alarms: AlarmRepository;
}
