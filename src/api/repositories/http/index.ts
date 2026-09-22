import { client, request } from "../../client";
import type {
  Alarm,
  Device,
  Region,
  TelemetryPoint,
} from "../../../types/domain";
import type { Repositories } from "../contracts";
export function createHttpRepositories(): Repositories {
  return {
    devices: { list: (signal) => request<Device[]>("/devices", signal) },
    regions: { list: (signal) => request<Region[]>("/regions", signal) },
    telemetry: {
      sample: (ts, signal) =>
        request<TelemetryPoint[]>(`/telemetry?ts=${ts}`, signal),
      inject() {
        throw new Error("Scenario injection is available only with mock data");
      },
      reset() {},
    },
    alarms: {
      list: (signal) => request<Alarm[]>("/alarms", signal),
      async inject(alarm) {
        await client.post("/alarms", alarm);
      },
      async update(id, status, ts, actor) {
        await client.patch(`/alarms/${encodeURIComponent(id)}`, {
          status,
          ts,
          actor,
        });
      },
    },
  };
}
