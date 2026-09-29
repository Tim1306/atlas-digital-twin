import { expect, it } from "vitest";
import {
  responseRoutes,
  routePose,
  districtViews,
  districtSize,
} from "./districtLayout";
import { districtFireWorld } from "./districtFire";
import { disposeThreeScene } from "../../../utils/threeResources";
import * as T from "three";
it("dispatch routes stay inside the district and preserve street corners", () => {
  for (const route of responseRoutes) {
    expect(routePose(route, 0).position.equals(route[0])).toBe(true);
    expect(routePose(route, 1).position.distanceTo(route.at(-1)!)).toBeLessThan(
      0.0001,
    );
    for (let i = 0; i <= 100; i++) {
      const pose = routePose(route, i / 100);
      expect(Math.abs(pose.position.x)).toBeLessThan(districtSize.width / 2);
      expect(Math.abs(pose.position.z)).toBeLessThan(districtSize.depth / 2);
      expect(
        Math.min(
          ...route
            .slice(1)
            .map((end, j) =>
              new T.Line3(route[j], end)
                .closestPointToPoint(pose.position, true, new T.Vector3())
                .distanceTo(pose.position),
            ),
        ),
      ).toBeLessThan(0.0001);
    }
  }
  for (const pose of Object.values(districtViews))
    expect(pose.position.distanceTo(pose.target)).toBeLessThan(620);
});
it("district geometry and transforms remain finite through response, recovery and reset", () => {
  const world = districtFireWorld();
  const scene = new T.Scene();
  scene.add(world.group);
  for (const phase of [
    "monitor",
    "alert",
    "handling",
    "verify",
    "closed",
    "monitor",
  ] as const) {
    for (const progress of [0, 0.3, 0.6, 1]) {
      world.update({
        phase,
        progress,
        started: true,
        value: 100,
        severity: 1,
        time: 8,
        delta: 0.016,
        budget: 400,
        cutaway: phase !== "monitor",
      });
      scene.updateMatrixWorld(true);
      world.group.traverse((object) => {
        expect(object.matrixWorld.elements.every(Number.isFinite)).toBe(true);
        if (object instanceof T.InstancedMesh)
          expect(
            Array.from(object.instanceMatrix.array).every(Number.isFinite),
          ).toBe(true);
      });
    }
  }
  disposeThreeScene(scene);
});
