import { it, expect } from "vitest";
import { Cartographic } from "cesium";
import { profileRoute, profileStats } from "./profile";
it("samples a bent route at uniform ground distances including endpoints", () => {
  const vertices = [
    [179.99, 30],
    [-179.99, 30],
    [-179.99, 30.01],
  ].map(([x, y]) => Cartographic.fromDegrees(x, y));
  const samples = profileRoute(vertices, 32);
  expect(samples).toHaveLength(32);
  expect(samples[0].point.longitude).toBeCloseTo(vertices[0].longitude);
  expect(samples.at(-1)!.point.latitude).toBeCloseTo(vertices.at(-1)!.latitude);
  const spacing = samples[1].distance;
  samples
    .slice(1)
    .forEach((sample, i) =>
      expect(sample.distance - samples[i].distance).toBeCloseTo(spacing),
    );
});
it("reports gain loss and terrain slope, rejecting missing terrain", () => {
  const points = [100, 120, 110].map((height, i) => ({
    longitude: 0,
    latitude: 0,
    height,
    distance: i * 100,
  }));
  expect(profileStats(points)).toMatchObject({
    length: 200,
    min: 100,
    max: 120,
    ascent: 20,
    descent: 10,
  });
  expect(profileStats(points).slope).toBeCloseTo(11.3099);
  expect(() =>
    profileStats([{ ...points[0], height: NaN }, points[1]]),
  ).toThrow();
  expect(() =>
    profileRoute(
      [Cartographic.fromDegrees(0, 0), Cartographic.fromDegrees(0, 0)],
      32,
    ),
  ).toThrow();
});
