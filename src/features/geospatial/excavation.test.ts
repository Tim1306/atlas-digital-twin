import { expect, it } from "vitest";
import { Cartographic } from "cesium";
import { excavationFootprint, excavationBase } from "./excavation";
const polygon = [
  [0, 0],
  [0.001, 0],
  [0.001, 0.001],
  [0, 0.001],
].map(([x, y]) => Cartographic.fromDegrees(x, y));
it("accepts both orientations and computes local area", () => {
  expect(excavationFootprint(polygon).area).toBeGreaterThan(12000);
  expect(excavationFootprint([...polygon].reverse()).area).toBeCloseTo(
    excavationFootprint(polygon).area,
    1,
  );
});
it("rejects self intersections and limits footprint extent", () => {
  expect(() =>
    excavationFootprint([polygon[0], polygon[2], polygon[1], polygon[3]]),
  ).toThrow();
  expect(() =>
    excavationFootprint([polygon[0], polygon[0], polygon[1]]),
  ).toThrow();
  expect(() =>
    excavationFootprint([
      polygon[0],
      Cartographic.fromDegrees(1, 0),
      Cartographic.fromDegrees(0, 1),
    ]),
  ).toThrow();
});
it("places the base below every sampled edge, rejecting missing data", () => {
  expect(excavationBase([100, 125, 110], 20)).toBe(80);
  expect(() => excavationBase([100, NaN, 110], 20)).toThrow();
});
