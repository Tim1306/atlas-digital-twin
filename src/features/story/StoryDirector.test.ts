import { describe, it, expect } from "vitest";
import { StoryDirector } from "./StoryDirector";
import { scripts } from "./scripts";
import { QualitySampler } from "./quality";
describe("scenario execution", () => {
  for (const [domain, steps] of Object.entries(scripts))
    it(`${domain} executes all steps exactly once and records actual time`, () => {
      let now = 1000;
      const calls: string[] = [];
      const d = new StoryDirector(
        steps,
        (s) => calls.push(s.id),
        () => now,
      );
      d.play();
      d.advance(8);
      d.pause();
      const time = d.time;
      d.advance(5);
      expect(d.time).toBe(time);
      d.setSpeed(2);
      d.play();
      now = 2000;
      d.advance(100);
      expect(calls).toEqual(steps.map((s) => s.id));
      expect(d.playing).toBe(false);
      expect(d.records.at(-1)?.executedAt).toBe(2000);
      d.skip();
      expect(calls).toHaveLength(steps.length);
      d.reset();
      expect(d.records).toEqual([]);
      d.skip();
      expect(d.index).toBe(0);
    });
  it("rejects invalid timelines and ignores invalid deltas", () => {
    expect(
      () =>
        new StoryDirector(
          [{ id: "x", time: -1, text: { zh: "", en: "" } }],
          () => {},
        ),
    ).toThrow();
    const d = new StoryDirector(scripts.fire, () => {});
    d.play();
    d.advance(NaN);
    d.advance(-1);
    expect(d.time).toBe(0);
  });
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
});

describe("scenario visual and business closure", () => {
  for (const [domain, steps] of Object.entries(scripts)) {
    it(`${domain} restores safe state after playback or repeated skips`, () => {
      function run(skip: boolean) {
        const parameters: Record<string, number> = {};
        const particles: Record<string, boolean> = {};
        const telemetry: Record<string, number> = {};
        const incidents: string[] = [];
        const cameras: string[] = [];
        const director = new StoryDirector(steps, (step) => {
          if (step.camera) {
            expect(
              [...step.camera.position, ...step.camera.target].every(
                Number.isFinite,
              ),
            ).toBe(true);
            cameras.push(step.id);
          }
          for (const action of step.actions ?? []) {
            if (action.type === "parameter")
              parameters[action.key] = action.value;
            if (action.type === "particle")
              particles[action.kind] = action.enabled;
            if (action.type === "telemetry")
              telemetry[action.metric] = action.value;
            if (action.type === "incident") incidents.push(action.status);
          }
        });
        if (skip) for (let i = 0; i < steps.length + 2; i++) director.skip();
        else {
          director.play();
          director.advance(director.duration);
        }
        expect(incidents).toEqual(["occurred", "ack", "handling", "resolved"]);
        expect(cameras).toEqual(["ack", "handling", "resolved"]);
        expect(Object.values(particles).every((enabled) => !enabled)).toBe(
          true,
        );
        expect(director.playing).toBe(false);
        if (domain === "flood") {
          expect(parameters.water).toBeLessThan(1);
          expect(telemetry.water_level).toBeLessThan(4);
        }
        if (domain === "fire") {
          expect(parameters.heat).toBe(0);
          expect(telemetry.temperature).toBeLessThan(60);
        }
        if (domain === "phm") {
          expect(parameters.order).toBe(4);
          expect(parameters.explode).toBe(0);
          expect(telemetry.vibration).toBeLessThan(3);
        }
        return { parameters, particles, telemetry, incidents, cameras };
      }
      expect(run(true)).toEqual(run(false));
    });
  }
});
