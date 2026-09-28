import { expect, it } from "vitest";
import {
  riverX,
  riverHeight,
  terrainHeight,
  terrainGeometry,
  basinViews,
  tributaryX,
  tributaryHeight,
} from "./basinTerrain";
import { riverGeometry, floodGeometry } from "./basinWater";
it("keeps both reservoirs above their beds and the city on dry land initially", () => {
  for (let z = -150; z <= 150; z += 2)
    expect(terrainHeight(riverX(z), z)).toBeLessThan(riverHeight(z));
  expect(tributaryX(28)).toBeCloseTo(riverX(28));
  expect(tributaryHeight(28)).toBe(riverHeight(28));
  expect(riverHeight(-100)).toBeGreaterThan(riverHeight(-35));
  expect(riverHeight(-35)).toBeGreaterThan(riverHeight(30));
  for (const x of [35, 60, 80])
    for (const z of [10, 40, 70])
      expect(terrainHeight(x, z)).toBeGreaterThan(3);
});
it("builds finite landscape, river and flood surfaces and bounded camera poses", () => {
  for (const geometry of [
    terrainGeometry(),
    riverGeometry(),
    floodGeometry(18, 89, 3, 91),
  ]) {
    expect(
      Array.from(geometry.attributes.position.array).every(Number.isFinite),
    ).toBe(true);
    expect(geometry.attributes.position.count).toBeGreaterThan(1000);
    geometry.dispose();
  }
  for (const pose of Object.values(basinViews))
    expect(pose.position.distanceTo(pose.target)).toBeLessThan(620);
});
