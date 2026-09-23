import { expect, it } from "vitest";
import { Scene, Raycaster, Vector3 } from "three";
import { campusEnvironment } from "./assets";
import { scripts } from "./scripts";
import { disposeThreeScene } from "../../utils/threeResources";

it("scripted focal points remain visible through the static campus geometry", () => {
  const scene = new Scene();
  scene.add(campusEnvironment());
  scene.updateMatrixWorld(true);
  try {
    for (const [domain, steps] of Object.entries(scripts)) {
      for (const step of steps) {
        if (!step.camera) continue;
        const origin = new Vector3(...step.camera.position);
        const target = new Vector3(...step.camera.target);
        const ray = new Raycaster(
          origin,
          target.clone().sub(origin).normalize(),
          0,
          origin.distanceTo(target) - 0.5,
        );
        expect
          .soft(
            ray
              .intersectObjects(scene.children, true)
              .map((hit) => ({
                position: hit.object.position.toArray(),
                distance: hit.distance,
              })),
            `${domain}/${step.id} camera occlusion`,
          )
          .toEqual([]);
      }
    }
  } finally {
    disposeThreeScene(scene);
  }
});
