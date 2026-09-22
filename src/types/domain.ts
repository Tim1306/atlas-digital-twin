export interface Localized {
  zh: string;
  en: string;
}
export type Metric =
  "water_level" | "temperature" | "humidity" | "gas" | "vibration" | "current";
export interface Device {
  id: string;
  name: string;
  type: "sensor" | "camera" | "pump" | "valve" | "fire_equip" | "robot";
  zoneId: string;
  buildingId: string;
  status: "online" | "offline" | "warning";
  position: { x: number; y: number; z: number };
  meta?: Record<string, string | number>;
}
export interface TelemetryPoint {
  deviceId: string;
  ts: number;
  value: number;
  metric: Metric;
  unit: string;
}
export interface Alarm {
  id: string;
  level: "B1" | "B2" | "B3";
  type: string;
  deviceId: string;
  zoneId: string;
  title: Localized;
  ts: number;
  status: "open" | "ack" | "resolved";
  handler?: string;
  timeline: { ts: number; action: string; actor?: string }[];
}
export interface Region {
  id: string;
  name: Localized;
  buildings: { id: string; name: string; level: number }[];
}
export interface CameraCommand {
  position: [number, number, number];
  target: [number, number, number];
}
export type StoryAction =
  | { type: "parameter"; key: string; value: number }
  | { type: "telemetry"; metric: Metric; value: number }
  | { type: "alarm"; level: Alarm["level"]; title: Localized }
  | {
      type: "particle";
      kind: "rain" | "fire" | "smoke" | "water";
      enabled: boolean;
    }
  | { type: "message"; text: Localized }
  | { type: "incident"; status: "occurred" | "ack" | "handling" | "resolved" };
export interface StoryStep {
  id: string;
  time: number;
  text: Localized;
  camera?: CameraCommand;
  actions?: StoryAction[];
  ui?: { alarm?: string; chart?: string };
}
