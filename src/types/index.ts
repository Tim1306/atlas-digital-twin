export type Engine = "cesium" | "three";
export type SceneId =
  | "campus"
  | "overview"
  | "water"
  | "flood"
  | "weather"
  | "flight"
  | "outline"
  | "elevation"
  | "flow"
  | "heatmap"
  | "visibility"
  | "radar"
  | "particles"
  | "bloom"
  | "explode"
  | "stress";
export interface Parameter {
  key: string;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  type?: "toggle";
}
export interface SceneDefinition {
  id: SceneId;
  title: string;
  subtitle: string;
  engine: Engine;
  group: string;
  number: string;
  description: string;
  principles: string[];
  limits: string;
  controls: Parameter[];
  defaults: SceneParameters;
}
export interface SceneParameters {
  [key: string]: number | boolean;
}
export interface Coordinate {
  longitude: number;
  latitude: number;
  height: number;
}
export interface SceneMetrics {
  fps: number;
  frameMs: number;
  draws: number | null;
  triangles: number | null;
  drawLabel: string;
}
export type ResourceState = "loading" | "ready" | "fallback" | "error";
export interface SceneStatus {
  terrain: ResourceState;
  buildings: ResourceState;
  message: string;
}
export type ToolMode =
  | "navigate"
  | "pick"
  | "distance"
  | "area"
  | "polygon"
  | "sightline"
  | "observer";
export interface AnalysisResult {
  title: string;
  detail: string;
  value?: string;
}
export interface ShaderSource {
  name: string;
  stage: string;
  source: string;
}
export interface HeatPoint {
  x: number;
  y: number;
  value: number;
}
export interface KrigingModel {
  points: HeatPoint[];
  weights: number[];
  range: number;
  sill: number;
  nugget: number;
}
export interface KrigingRequest {
  id: number;
  points: HeatPoint[];
  size: number;
}
export interface KrigingResponse {
  id: number;
  size: number;
  data?: Float32Array;
  error?: string;
}
export interface ParticleUniforms {
  uTime: { value: number };
  uSpeed: { value: number };
  uSize: { value: number };
  uOpacity: { value: number };
}

/** 每个案例显式定义参数，默认配置在编译期校验，UI 通过统一参数表编辑。 */
export interface ExplorerParameters extends SceneParameters {
  buildings: boolean;
}
export interface WaterParameters extends SceneParameters {
  speed: number;
  wave: number;
  opacity: number;
  foam: boolean;
}
export interface FloodParameters extends SceneParameters {
  level: number;
  playing: boolean;
  speed: number;
}
export interface WeatherParameters extends SceneParameters {
  rain: boolean;
  fog: boolean;
  density: number;
  speed: number;
  fogDensity: number;
}
export interface FlightParameters extends SceneParameters {
  playing: boolean;
  speed: number;
  progress: number;
  path: boolean;
}
export interface OutlineParameters extends SceneParameters {
  width: number;
  strength: number;
}
export interface ElevationParameters extends SceneParameters {
  low: number;
  high: number;
  blend: number;
}
export interface FlowParameters extends SceneParameters {
  speed: number;
  height: number;
  opacity: number;
}
export interface HeatParameters extends SceneParameters {
  gain: number;
  opacity: number;
  raised: boolean;
}
export interface VisibilityParameters extends SceneParameters {
  observerHeight: number;
  targetHeight: number;
  radius: number;
  fov: number;
  heading: number;
  verticalFov: number;
  pitch: number;
}
export interface RadarParameters extends SceneParameters {
  speed: number;
  radius: number;
  rings: number;
}
export interface ParticleParameters extends SceneParameters {
  count: number;
  speed: number;
  size: number;
  opacity: number;
}
export interface BloomParameters extends SceneParameters {
  threshold: number;
  strength: number;
  radius: number;
}
export interface ExplodeParameters extends SceneParameters {
  amount: number;
  rotate: boolean;
}
export interface StressParameters extends SceneParameters {
  running: boolean;
  count: number;
  resolution: number;
  speed: number;
  bloom: boolean;
}
export interface CampusParameters extends SceneParameters {
  night: boolean;
  flow: boolean;
  fence: boolean;
  scan: boolean;
  speed: number;
}
export interface SceneParameterMap {
  campus: CampusParameters;
  overview: ExplorerParameters;
  water: WaterParameters;
  flood: FloodParameters;
  weather: WeatherParameters;
  flight: FlightParameters;
  outline: OutlineParameters;
  elevation: ElevationParameters;
  flow: FlowParameters;
  heatmap: HeatParameters;
  visibility: VisibilityParameters;
  radar: RadarParameters;
  particles: ParticleParameters;
  bloom: BloomParameters;
  explode: ExplodeParameters;
  stress: StressParameters;
}
