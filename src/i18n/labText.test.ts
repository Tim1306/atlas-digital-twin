import { it, expect } from "vitest";
import { scenes } from "../config/scenes";
import { translateLab } from "./labText";
it("translates every laboratory title, control, explanation and limitation", () => {
  for (const scene of scenes)
    for (const value of [
      scene.title,
      scene.description,
      scene.limits,
      ...scene.principles,
      ...scene.controls.map((c) => c.label),
    ])
      expect(translateLab(value, "en")).not.toMatch(/[\u4e00-\u9fff]/);
});
it("preserves numeric analysis values in translated results", () => {
  expect(
    translateLab(
      "水位 1900.0m · 48×48 高程网格\n单元约 54m · 不含水动力与连通性",
      "en",
    ),
  ).toBe(
    "Water level 1900.0m · 48×48 elevation grid\ncell size approximately 54m · Excludes hydrodynamics and connectivity",
  );
});
