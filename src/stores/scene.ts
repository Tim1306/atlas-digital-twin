import { defineStore } from "pinia";
import { sceneById } from "../config/scenes";
import type {
  SceneId,
  SceneParameters,
  SceneMetrics,
  SceneStatus,
  Coordinate,
  AnalysisResult,
} from "../types";
export const useSceneStore = defineStore("scene", {
  state: () => ({
    id: "campus" as SceneId,
    params: {} as SceneParameters,
    metrics: {
      fps: 0,
      frameMs: 0,
      draws: null,
      triangles: null,
      drawLabel: "等待渲染",
    } as SceneMetrics,
    status: {
      terrain: "loading",
      buildings: "loading",
      message: "初始化空间引擎…",
    } as SceneStatus,
    coords: null as Coordinate | null,
    result: null as AnalysisResult | null,
  }),
  actions: {
    initialize(id: SceneId) {
      this.$reset();
      this.id = id;
      this.params = { ...sceneById(id).defaults };
    },
  },
});
