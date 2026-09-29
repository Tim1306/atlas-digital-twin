import * as T from "three";
import { expect, it } from "vitest";
import {
  waterCityHeight,
  waterCityTerrain,
  cityWaterGeometry,
  waterCityViews,
} from "./waterCityLayout";
import { floodWorld } from "./flood";
import { disposeThreeScene } from "../../../utils/threeResources";
it("separates river, canal, forebay, storage depression and dry city land", () => {
  for (const [x, z] of [
    [70, 0],
    [-87, -47],
    [-40, -12],
    [24, -40],
  ])
    expect(waterCityHeight(x, z)).toBeLessThan(1.2);
  expect(waterCityHeight(-72, 50)).toBe(2.3);
  expect(waterCityHeight(17, 54)).toBe(2.5);
  expect(waterCityHeight(-15, 38)).toBe(5.2);
  for (const g of [waterCityTerrain(), cityWaterGeometry(48, 104, -120, 120)]) {
    expect(Array.from(g.attributes.position.array).every(Number.isFinite)).toBe(
      true,
    );
    g.dispose();
  }
  for (const pose of Object.values(waterCityViews))
    expect(pose.position.distanceTo(pose.target)).toBeLessThan(620);
});
it("keeps water-city transforms finite across both plans, recovery and reset", () => {
  const world = floodWorld(),
    scene = new T.Scene();
  scene.add(world.group);
  for (const plan of ["pump", "balanced"] as const)
    for (const phase of [
      "monitor",
      "alert",
      "handling",
      "verify",
      "closed",
      "monitor",
    ] as const) {
      world.update({
        phase,
        progress: 0.6,
        started: true,
        value: 3,
        severity: 0.5,
        time: 5,
        delta: 0.016,
        budget: 300,
        waterPlan: plan,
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
  disposeThreeScene(scene);
});
