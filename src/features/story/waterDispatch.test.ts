import { expect, it } from "vitest";
import { waterDispatch } from "./waterDispatch";
it("isolates the river before pumping and sequences pump startup", () => {
  expect(waterDispatch("monitor", 0, "balanced")).toMatchObject({
    gateClosure: 0,
    pumps: 0,
    storage: 0,
    transferred: 0,
  });
  expect(waterDispatch("alert", 0, "balanced")).toMatchObject({
    gateClosure: 1,
    pumps: 0,
    roadClosed: true,
  });
  expect(waterDispatch("handling", 0.18, "balanced").pumps).toBe(1);
  expect(waterDispatch("handling", 0.28, "balanced").pumps).toBe(2);
  expect(waterDispatch("handling", 0.4, "balanced")).toMatchObject({
    gateClosure: 1,
    pumps: 3,
    diversion: true,
    mobileRunning: true,
  });
});
it("separates storage and pump-only outcomes without reopening against high water", () => {
  expect(waterDispatch("handling", 0.22, "pump").depth).toBeCloseTo(1.45);
  expect(waterDispatch("handling", 0.22, "balanced").depth).toBeCloseTo(0.85);
  expect(waterDispatch("handling", 0.7, "pump")).toMatchObject({
    storage: 0,
    diversion: false,
    discharge: 72,
  });
  expect(waterDispatch("handling", 0.7, "balanced")).toMatchObject({
    storage: 1.6,
    diversion: true,
    discharge: 54,
  });
  for (const plan of ["pump", "balanced"] as const) {
    expect(waterDispatch("closed", 0, plan)).toMatchObject({
      depth: 0,
      transferred: 60,
      pumps: 0,
      mobileRunning: false,
      gateClosure: 1,
      roadClosed: false,
      outerLevel: 4.4,
    });
  }
  expect(waterDispatch("verify", 0, "balanced").storage).toBe(1.6);
  expect(waterDispatch("closed", 0, "pump").storage).toBe(0);
});
it("bounds progress and preserves monotonically increasing relocation", () => {
  let count = 0;
  for (let i = 0; i <= 100; i++) {
    const state = waterDispatch("handling", i / 100, "balanced");
    expect(state.transferred).toBeGreaterThanOrEqual(count);
    expect(state.transferred).toBeLessThanOrEqual(60);
    expect(state.depth).toBeGreaterThanOrEqual(0);
    expect(state.pumps > 0 ? state.gateClosure : 1).toBe(1);
    count = state.transferred;
  }
  expect(waterDispatch("handling", -2, "pump").pumps).toBe(0);
  expect(waterDispatch("handling", 2, "pump").depth).toBe(0);
});
