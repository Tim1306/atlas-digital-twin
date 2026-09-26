import { expect, it } from "vitest";
import { basinImpact, fireDeployment } from "./regional";
it("release scenarios produce distinct downstream risk and recover to safe state", () => {
  expect(basinImpact("handling", 0.35, "rapid").depth).toBeCloseTo(1.35);
  expect(basinImpact("handling", 0.35, "staged").depth).toBeCloseTo(0.72);
  expect(basinImpact("handling", 0.5, "rapid").discharge).toBeGreaterThan(
    basinImpact("handling", 0.5, "staged").discharge,
  );
  for (const strategy of ["staged", "rapid"] as const) {
    expect(basinImpact("handling", 0, strategy).depth).toBeCloseTo(0.38);
    expect(basinImpact("handling", 1, strategy).depth).toBeCloseTo(0);
    expect(basinImpact("closed", 0, strategy)).toMatchObject({
      depth: 0,
      evacuated: 120,
      pumpRunning: false,
    });
  }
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
