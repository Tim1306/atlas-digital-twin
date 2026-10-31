import { describe, it, expect } from "vitest";
import * as T from "three";
import {
  riverDefaults,
  riverBed,
  riverCenter,
  riverPreset,
  riverWave,
  immersion,
  pierX,
  bridgeZ,
  type RiverView,
} from "./riverModel";
import { buildRiverWorld } from "./riverWorld";
import { disposeThreeScene } from "../../utils/threeResources";
describe("river observation model", () => {
  it("keeps a continuous submerged channel, rising banks and a deeper inspection depression", () => {
    for (let z = -490; z <= 490; z += 5) {
      const x = riverCenter(z);
      expect(riverBed(x, z)).toBeLessThan(-1);
      expect(riverBed(x - 100, z)).toBeGreaterThan(3);
      expect(riverBed(x + 100, z)).toBeGreaterThan(3);
    }
    expect(riverBed(riverCenter(-100), -100)).toBeLessThan(
      riverBed(riverCenter(220), 220) - 9,
    );
    expect(riverBed(pierX, bridgeZ)).toBeLessThan(
      riverBed(pierX, bridgeZ + 24),
    );
  });
  it("keeps surface and submerged camera presets usable throughout the adjustable water levels", () => {
    const views: RiverView[] = [
      "overview",
      "surface",
      "underwater",
      "pier",
      "shallows",
      "pool",
    ];
    for (const level of [-1, 0, 3])
      for (const view of views) {
        const { eye, target } = riverPreset(view, level);
        expect([...eye, ...target].every(Number.isFinite)).toBe(true);
        expect(eye[1]).toBeGreaterThan(riverBed(eye[0], eye[2]) + 0.5);
        if (view === "surface") expect(eye[1]).toBeGreaterThan(level + 0.5);
        if (view === "underwater" || view === "pier")
          expect(eye[1]).toBeLessThan(level - 1);
      }
    expect(immersion(0.4, 0)).toBe(0);
    expect(immersion(-0.4, 0)).toBe(1);
    expect(immersion(0, 0)).toBeCloseTo(0.5);
    expect(Math.abs(riverWave(100, 200, 50, 2))).toBeLessThanOrEqual(2.5875);
  });
  it("defaults to the previous wave shape and allows opting into wave groups", () => {
    expect(riverDefaults.uneven).toBe(false);
    const x = 7,
      z = -120,
      t = 3;
    const previous =
      (0.55 + 0.6 * Math.exp(-(((z + 120) / 85) ** 2))) *
      (0.27 * Math.sin(x * 0.14 + z * 0.22 - t * 1.8) +
        0.165 * Math.sin(x * 0.37 - z * 0.19 - t * 2.5) +
        0.075 * Math.sin(x * 0.69 + z * 0.48 - t * 3.1));
    expect(riverWave(x, z, t, 1)).toBeCloseTo(previous);
    expect(riverWave(x, z, t, 1, true)).not.toBeCloseTo(previous);
  });
  it("produces visible animated crests while keeping the maximum setting bounded", () => {
    const samples = Array.from({ length: 400 }, (_, i) =>
      riverWave(riverCenter(-120), -120, i * 0.05, 1, true),
    );
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(1.0);
    for (const height of samples) {
      expect(Number.isFinite(height)).toBe(true);
      expect(Math.abs(height * 2)).toBeLessThanOrEqual(2.5875);
    }
    expect(riverWave(0, -120, 1, 0)).toBe(0);
  });
  it("varies wave energy across the channel and evolves smoothly", () => {
    const energy = (x: number, z: number) =>
      Math.sqrt(
        Array.from(
          { length: 600 },
          (_, i) => riverWave(x, z, i * 0.1, 1, true) ** 2,
        ).reduce((a, b) => a + b, 0) / 600,
      );
    const center = riverCenter(-120);
    expect(energy(center, -120)).toBeGreaterThan(
      energy(center + 60, -120) * 1.5,
    );
    expect(energy(center, -120)).toBeGreaterThan(energy(riverCenter(215), 215));
    for (let t = 0; t < 20; t += 0.1) {
      expect(
        Math.abs(
          riverWave(center, -120, t + 0.016, 2, true) -
            riverWave(center, -120, t, 2, true),
        ),
      ).toBeLessThan(0.1);
    }
  });
  it("generates finite geometry and instance transforms, merges bridge parts, and releases scene resources", () => {
    const scene = new T.Scene();
    buildRiverWorld(scene);
    let meshes = 0,
      instances = 0;
    scene.traverse((object) => {
      if (object instanceof T.Mesh) {
        meshes++;
        for (const value of object.geometry.attributes.position.array)
          expect(Number.isFinite(value)).toBe(true);
      }
      if (object instanceof T.InstancedMesh) {
        instances++;
        expect([...object.instanceMatrix.array].every(Number.isFinite)).toBe(
          true,
        );
      }
    });
    expect(meshes).toBeLessThan(20);
    expect(instances).toBe(4);
    disposeThreeScene(scene);
    expect(scene.children).toHaveLength(0);
  });
});
