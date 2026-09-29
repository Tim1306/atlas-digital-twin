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
it("joint response establishes water only after arrival and completes accountability", () => {
  expect(fireDeployment("confirmed", 0)).toMatchObject({
    arrived: 0,
    evacuated: 0,
    waterLines: 0,
    searched: 0,
  });
  const first = fireDeployment("handling", 0.25);
  expect(first.arrived).toBe(1);
  expect(first.waterLines).toBe(1);
  expect(first.ladder).toBe(0);
  expect(first.firePower).toBe(1);
  const attack = fireDeployment("handling", 0.6);
  expect(attack.arrived).toBe(4);
  expect(attack.waterLines).toBe(2);
  expect(attack.ladder).toBe(1);
  expect(attack.firePower).toBeLessThan(first.firePower);
  expect(attack.evacuated).toBeGreaterThan(first.evacuated);
  expect(fireDeployment("verify", 0)).toMatchObject({
    arrived: 4,
    evacuated: 180,
    searched: 12,
    waterLines: 0,
    firePower: 0,
    active: false,
  });
  expect(fireDeployment("closed", 0)).toMatchObject({
    smokePower: 0,
    cordon: false,
  });
  expect(fireDeployment("monitor", 0)).toMatchObject({
    arrived: 0,
    evacuated: 0,
    ladder: 0,
    firePower: 0,
  });
});
it("joint response progress is bounded and does not lose people or vehicles", () => {
  let people = 0,
    vehicles = 0;
  for (let step = 0; step <= 100; step++) {
    const state = fireDeployment("handling", step / 100);
    expect(state.evacuated).toBeGreaterThanOrEqual(people);
    expect(state.arrived).toBeGreaterThanOrEqual(vehicles);
    expect(state.searched).toBeLessThanOrEqual(12);
    expect(state.evacuated).toBeLessThanOrEqual(180);
    people = state.evacuated;
    vehicles = state.arrived;
  }
  expect(fireDeployment("handling", 2).evacuated).toBe(180);
  expect(fireDeployment("handling", -1).arrived).toBe(0);
});
