import { describe, it, expect } from "vitest";
import { MockGenerator, createMockRepositories } from "./generator";
describe("telemetry generator", () => {
  it("reproduces inventory and samples for a seed", () => {
    const a = new MockGenerator(7);
    const b = new MockGenerator(7);
    expect(a.devices).toEqual(b.devices);
    expect(a.sample(10000)).toEqual(b.sample(10000));
    expect(new MockGenerator(8).sample(10000)).not.toEqual(a.sample(10000));
    expect(a.regions).toHaveLength(4);
  });
  it("follows the rising water trend and injected recovery", () => {
    const g = new MockGenerator();
    expect(g.sample(60000)[0].value).toBeGreaterThan(g.sample(0)[0].value);
    g.inject("water_level", 7);
    expect(g.sample(1000)[0].value).toBe(7);
    g.inject("water_level", 2);
    expect(g.sample(2000)[0].value).toBe(2);
    g.reset();
    expect(g.sample(3000)[0].value).not.toBe(2);
  });
  it("rejects invalid sizes, timestamps and values", () => {
    for (const n of [0, 49, 101, NaN, 50.5])
      expect(() => new MockGenerator(1, n)).toThrow();
    const g = new MockGenerator();
    for (const n of [-1, NaN, Infinity]) {
      expect(() => g.sample(n)).toThrow();
      expect(() => g.inject("gas", n)).toThrow();
    }
    expect(new MockGenerator(1, 100).devices).toHaveLength(100);
  });
  it("bounds metrics and avoids duplicate events", () => {
    const g = new MockGenerator();
    for (let ts = 0; ts < 300000; ts += 1000)
      for (const p of g.sample(ts)) {
        expect(p.value).toBeGreaterThanOrEqual(0);
        if (p.metric === "humidity") expect(p.value).toBeLessThanOrEqual(100);
      }
    g.sample(300000);
    g.sample(300000);
    expect(new Set(g.alarms.map((a) => a.id)).size).toBe(g.alarms.length);
  });
  it("supports cancellation and immutable snapshots", async () => {
    const repos = createMockRepositories();
    const c = new AbortController();
    c.abort();
    await expect(repos.devices.list(c.signal)).rejects.toThrow();
    const devices = await repos.devices.list();
    devices.pop();
    expect(await repos.devices.list()).toHaveLength(72);
  });
});
