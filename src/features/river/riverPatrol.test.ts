import { describe, it, expect, vi } from "vitest";
import * as T from "three";
import { createPatrolCases, advancePatrol, patrolStages } from "./riverPatrol";
import { buildPatrolWorld } from "./riverPatrolWorld";
import { disposeThreeScene } from "../../utils/threeResources";
describe("river patrol response", () => {
  it("requires a writable role and progresses each independent issue without skipping verification", () => {
    const cases = createPatrolCases();
    expect(advancePatrol(cases.bank, false, 1)).toBe(false);
    expect(advancePatrol(cases.bank, true, NaN)).toBe(false);
    for (const [i, status] of patrolStages.slice(1).entries()) {
      expect(advancePatrol(cases.bank, true, 100 + i)).toBe(true);
      expect(cases.bank.status).toBe(status);
    }
    expect(advancePatrol(cases.bank, true, 200)).toBe(false);
    expect(cases.bank.events.map((e) => e.time)).toEqual([100, 101, 102, 103]);
    expect(cases.pier.events).toHaveLength(0);
    expect(createPatrolCases().bank.status).toBe("pending");
  });
  it("changes actual asset visibility after work and disposes the merged infrastructure", () => {
    const error = vi.spyOn(console, "error");
    const scene = new T.Scene(),
      world = buildPatrolWorld(scene);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    world.update(1, 0);
    expect(scene.getObjectByName("river-bank-repair")!.visible).toBe(false);
    expect(scene.getObjectByName("river-floating-debris")!.visible).toBe(true);
    world.setResolved({ bank: true, debris: true, outfall: true, pier: true });
    world.update(2, 1);
    expect(scene.getObjectByName("river-bank-repair")!.visible).toBe(true);
    expect(scene.getObjectByName("river-scour-repair")!.visible).toBe(true);
    expect(scene.getObjectByName("river-floating-debris")!.visible).toBe(false);
    expect(scene.getObjectByName("river-outfall-discharge")!.visible).toBe(
      false,
    );
    let meshes = 0;
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        meshes++;
        expect(
          [...o.geometry.attributes.position.array].every(Number.isFinite),
        ).toBe(true);
      }
    });
    expect(meshes).toBeLessThan(35);
    disposeThreeScene(scene);
    expect(scene.children).toHaveLength(0);
  });
});
