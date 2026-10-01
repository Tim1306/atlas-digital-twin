import { describe, expect, it } from "vitest";
import { createSectionBuilding, sectionPlanes } from "./sectionModel";
import { Cartesian3 } from "cesium";
describe("model section", () => {
  it("encodes a self-contained aligned GLB with real internal geometry", () => {
    const data = createSectionBuilding(),
      header = new DataView(data),
      length = header.getUint32(12, true);
    expect(header.getUint32(0, true)).toBe(0x46546c67);
    expect(header.getUint32(4, true)).toBe(2);
    expect(header.getUint32(8, true)).toBe(data.byteLength);
    expect(length % 4).toBe(0);
    expect(header.getUint32(24 + length, true)).toBe(0x004e4942);
    const doc = JSON.parse(
      new TextDecoder().decode(new Uint8Array(data, 20, length)),
    ) as {
      nodes: { name: string; scale: number[] }[];
      buffers: { byteLength: number }[];
      scenes: { nodes: number[] }[];
    };
    expect(doc.nodes.some((n) => n.name.includes("room partition"))).toBe(true);
    expect(doc.nodes.some((n) => n.name.includes("column"))).toBe(true);
    expect(doc.scenes[0].nodes).toHaveLength(doc.nodes.length);
    expect(doc.nodes.every((n) => n.scale.every((v) => v > 0))).toBe(true);
    expect(data.byteLength - (28 + length)).toBe(doc.buffers[0].byteLength);
  });
  it("reverses a section without moving it and retains only the box interior", () => {
    const p = sectionPlanes("z", 15, false, false, 100)[0],
      r = sectionPlanes("z", 15, true, false, 100)[0];
    expect(p.distance).toBe(-15);
    expect(r.distance).toBe(15);
    expect(r.normal.z).toBe(-1);
    const planes = sectionPlanes("x", 0, false, true, 50),
      inside = new Cartesian3(0, 0, 15),
      outside = new Cartesian3(20, 0, 15);
    expect(
      planes.every((p) => Cartesian3.dot(p.normal, inside) + p.distance > 0),
    ).toBe(true);
    expect(
      planes.some((p) => Cartesian3.dot(p.normal, outside) + p.distance < 0),
    ).toBe(true);
    expect(
      sectionPlanes("x", 0, false, true, 100).every(
        (p) =>
          Cartesian3.dot(p.normal, new Cartesian3(0, 0, 30.3)) + p.distance > 0,
      ),
    ).toBe(true);
    expect(() => sectionPlanes("x", 0, false, true, 0)).toThrow();
    expect(() => sectionPlanes("x", NaN, false, false, 100)).toThrow();
  });
});
