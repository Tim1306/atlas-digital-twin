import { it, expect } from "vitest";
import { QualitySampler } from "./quality";
it("samples initial quality and degrades after sustained low FPS", () => {
  const q = new QualitySampler();
  let quality: "high" | "medium" | "low" = "high";
  for (let i = 0; i < 250; i++)
    quality = q.update(1 / 60, quality, true, 1, true);
  expect(quality).toBe("high");
  for (let i = 0; i < 110; i++)
    quality = q.update(0.05, quality, true, 1, true);
  expect(quality).toBe("medium");
  for (let i = 0; i < 110; i++)
    quality = q.update(0.05, quality, true, 1, true);
  expect(quality).toBe("low");
});
it("respects disabled automatic quality and hardware capability", () => {
  const q = new QualitySampler();
  for (let i = 0; i < 100; i++)
    expect(q.update(0.1, "high", false, 3, false)).toBe("high");
  let result: "high" | "medium" | "low" = "high";
  for (let i = 0; i < 50; i++) result = q.update(0.1, result, true, 1, false);
  expect(result).toBe("low");
  expect(q.sampled).toBe(true);
  const weak = new QualitySampler();
  expect(weak.update(4, "high", true, 1, false)).toBe("low");
});
