import { it, expect } from "vitest";
import * as T from "three";
import { floodWorld } from "./flood";
import { fireWorld } from "./fire";
import { phmWorld } from "./phm";
import { basinWorld } from "./basin";
import { districtFireWorld } from "./districtFire";
import { phases, scenarios } from "../scenarios";
import { disposeThreeScene } from "../../../utils/threeResources";
import { route } from "./primitives";
it("keeps path particles finite when the initial animation timestamp precedes setup", () => {
  const group = new T.Group();
  const update = route(
    group,
    [new T.Vector3(0, 0, 0), new T.Vector3(2, 0, 2)],
    0xffffff,
  );
  expect(() => update(-0.01)).not.toThrow();
  group.traverse((object) => {
    if (object instanceof T.InstancedMesh)
      expect(
        Array.from(object.instanceMatrix.array).every(Number.isFinite),
      ).toBe(true);
  });
  const scene = new T.Scene();
  scene.add(group);
  disposeThreeScene(scene);
});
for (const [domain, create] of Object.entries({
  flood: floodWorld,
  fire: fireWorld,
  phm: phmWorld,
  basin: basinWorld,
  "district-fire": districtFireWorld,
})) {
  it(`${domain} maintains finite geometry through every phase and releases scene objects`, () => {
    const world = create(),
      scene = new T.Scene();
    scene.add(world.group);
    const config = scenarios[domain as keyof typeof scenarios];
    expect(world.anchors.length).toBeGreaterThanOrEqual(3);
    expect(new Set(world.anchors.map((a) => a.id)).size).toBe(
      world.anchors.length,
    );
    for (const phase of phases) {
      world.update({
        phase,
        started: true,
        progress: 0.5,
        value: config.safe,
        severity: 0.5,
        time: 10,
        delta: 0.016,
        budget: 300,
      });
      scene.updateMatrixWorld(true);
      scene.traverse((object) =>
        expect(object.matrixWorld.elements.every(Number.isFinite)).toBe(true),
      );
    }
    disposeThreeScene(scene);
    expect(scene.children).toHaveLength(0);
  });
}
