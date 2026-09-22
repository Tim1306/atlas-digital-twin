import { defineAsyncComponent } from "vue";
import LoadingSkeleton from "../features/error/LoadingSkeleton.vue";
import type { SceneDefinition } from "../types";

const campus = defineAsyncComponent({
  loader: () => import("../components/ThreeScene/CampusScene.vue"),
  loadingComponent: LoadingSkeleton,
  delay: 0,
});
const explorer = defineAsyncComponent({
  loader: () => import("../components/CesiumScene/ExplorerScene.vue"),
  loadingComponent: LoadingSkeleton,
  delay: 0,
});
const cesium = defineAsyncComponent({
  loader: () => import("../components/CesiumScene/CesiumCanvas.vue"),
  loadingComponent: LoadingSkeleton,
  delay: 0,
});
const three = defineAsyncComponent({
  loader: () => import("../components/ThreeScene/ThreeCanvas.vue"),
  loadingComponent: LoadingSkeleton,
  delay: 0,
});

/** 只有具有独立 UI 的场景需要专用入口，其余按引擎复用画布。 */
export function sceneComponent(scene: SceneDefinition) {
  if (scene.id === "campus") return campus;
  if (scene.id === "overview") return explorer;
  return scene.engine === "cesium" ? cesium : three;
}
