import { describe, it, expect } from "vitest";
import {
  RiverTour,
  riverTourDuration,
  riverTourStages,
  riverTourPose,
} from "./riverTour";
import { riverBed } from "./riverModel";
describe("river tour playback", () => {
  it("pauses, resumes, restarts and finishes without wrapping or advancing while idle", () => {
    const tour = new RiverTour();
    tour.advance(5);
    expect(tour.time).toBe(0);
    tour.play();
    tour.advance(9);
    tour.pause();
    tour.advance(20);
    expect(tour.time).toBe(9);
    tour.play();
    tour.advance(2);
    expect(tour.time).toBe(11);
    tour.restart();
    expect(tour.time).toBe(0);
    tour.advance(riverTourDuration + 20);
    expect(tour.status).toBe("complete");
    expect(tour.time).toBe(riverTourDuration);
    tour.play();
    expect(tour.time).toBe(0);
    tour.stop();
    expect(tour.status).toBe("idle");
  });
  it("seeks in bounds and ignores invalid time increments", () => {
    const tour = new RiverTour();
    tour.seek(-10);
    expect(tour.time).toBe(0);
    expect(tour.status).toBe("paused");
    tour.seek(18);
    tour.play();
    tour.advance(NaN);
    tour.advance(-1);
    expect(tour.time).toBe(18);
    tour.seek(Infinity);
    expect(tour.time).toBe(18);
    tour.seek(1000);
    expect(tour.status).toBe("complete");
  });
  it("crosses stage boundaries continuously and keeps all low-water tour poses above the riverbed", () => {
    let boundary = 0;
    for (const stage of riverTourStages.slice(0, -1)) {
      boundary += stage.duration;
      const a = riverTourPose(boundary - 1e-5, 0),
        b = riverTourPose(boundary + 1e-5, 0);
      for (let i = 0; i < 3; i++) {
        expect(Math.abs(a.eye[i] - b.eye[i])).toBeLessThan(0.001);
        expect(Math.abs(a.target[i] - b.target[i])).toBeLessThan(0.001);
      }
    }
    for (const level of [-1, 0, 3])
      for (let t = 0; t <= riverTourDuration; t += 0.25) {
        const p = riverTourPose(t, level);
        expect([...p.eye, ...p.target].every(Number.isFinite)).toBe(true);
        expect(p.eye[1]).toBeGreaterThan(riverBed(p.eye[0], p.eye[2]) + 0.4);
      }
    expect(riverTourPose(riverTourDuration, 0).view).toBe("overview");
  });
});
