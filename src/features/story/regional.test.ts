import { expect, it } from "vitest";
import { basinImpact, fireDeployment } from "./regional";
it("cascade plans separate downstream risk and preserve retained flood storage", () => {
  expect(basinImpact("handling", 0.4, "early").depth).toBeCloseTo(1.65);
  expect(basinImpact("handling", 0.4, "staged").depth).toBeCloseTo(0.92);
  expect(basinImpact("handling", 0.4, "storage").depth).toBeCloseTo(0.42);
  for (const plan of ["early", "staged", "storage"] as const) {
    expect(basinImpact("handling", 0, plan).depth).toBeCloseTo(0.25);
    expect(basinImpact("handling", 1, plan).depth).toBeCloseTo(0);
    expect(basinImpact("closed", 0, plan)).toMatchObject({
      depth: 0,
      evacuated: 120,
      pumpRunning: false,
    });
  }
  expect(basinImpact("closed", 0, "storage").storageDepth).toBe(1.3);
  expect(basinImpact("closed", 0, "staged").storageDepth).toBe(0);
  const first = basinImpact("handling", 0.1, "staged"),
    last = basinImpact("handling", 0.9, "staged");
  expect(first.gates[0]).toBeGreaterThan(first.gates[1]);
  expect(last.gates[1]).toBeGreaterThan(last.gates[0]);
  expect(last.front).toBeGreaterThan(first.front);
});
it("two fire crews arrive in order and evacuation completes before closure", () => {
  expect(fireDeployment("confirmed", 0)).toMatchObject({
    arrived: 0,
    evacuated: 0,
  });
  expect(fireDeployment("handling", 0.3).arrived).toBe(1);
  expect(fireDeployment("handling", 0.5).arrived).toBe(2);
  expect(fireDeployment("verify", 0)).toMatchObject({
    arrived: 2,
    evacuated: 80,
    active: false,
  });
});
