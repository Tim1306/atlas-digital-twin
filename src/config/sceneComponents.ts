import { defineAsyncComponent } from "vue";
import type { SceneDefinition } from "../types";

const campus = defineAsyncComponent(
  () => import("../components/ThreeScene/CampusScene.vue"),
);
const explorer = defineAsyncComponent(
  () => import("../components/CesiumScene/ExplorerScene.vue"),
);
const cesium = defineAsyncComponent(
  () => import("../components/CesiumScene/CesiumCanvas.vue"),
);
const three = defineAsyncComponent(
  () => import("../components/ThreeScene/ThreeCanvas.vue"),
);

/** 只有具有独立 UI 的场景需要专用入口，其余按引擎复用画布。 */
export function sceneComponent(scene: SceneDefinition) {
  if (scene.id === "campus") return campus;
  if (scene.id === "overview") return explorer;
  return scene.engine === "cesium" ? cesium : three;
}
