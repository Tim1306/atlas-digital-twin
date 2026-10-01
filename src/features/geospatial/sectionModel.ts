import { Cartesian3 } from "cesium";
export type SectionAxis = "x" | "y" | "z";
export interface SectionPlane {
  normal: Cartesian3;
  distance: number;
}
export function sectionPlanes(
  axis: SectionAxis,
  offset: number,
  reverse: boolean,
  box: boolean,
  size: number,
): SectionPlane[] {
  if (
    !Number.isFinite(offset) ||
    !Number.isFinite(size) ||
    size < 10 ||
    size > 100
  )
    throw new Error("Invalid section dimensions");
  if (!box) {
    const sign = reverse ? -1 : 1;
    return [
      {
        normal: new Cartesian3(
          axis === "x" ? sign : 0,
          axis === "y" ? sign : 0,
          axis === "z" ? sign : 0,
        ),
        distance: -offset * sign,
      },
    ];
  }
  const ratio = size / 100;
  return [
    { normal: new Cartesian3(1, 0, 0), distance: 24 * ratio },
    { normal: new Cartesian3(-1, 0, 0), distance: 24 * ratio },
    { normal: new Cartesian3(0, 1, 0), distance: 16 * ratio },
    { normal: new Cartesian3(0, -1, 0), distance: 16 * ratio },
    { normal: new Cartesian3(0, 0, 1), distance: 15.2 * ratio - 15.2 },
    { normal: new Cartesian3(0, 0, -1), distance: 15.2 * ratio + 15.2 },
  ];
}

/** A compact glTF building with explicit slabs, rooms, facade and columns. */
export function createSectionBuilding(): ArrayBuffer {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  const faces = [
    {
      n: [1, 0, 0],
      p: [
        [0.5, -0.5, -0.5],
        [0.5, 0.5, -0.5],
        [0.5, 0.5, 0.5],
        [0.5, -0.5, 0.5],
      ],
    },
    {
      n: [-1, 0, 0],
      p: [
        [-0.5, -0.5, 0.5],
        [-0.5, 0.5, 0.5],
        [-0.5, 0.5, -0.5],
        [-0.5, -0.5, -0.5],
      ],
    },
    {
      n: [0, 1, 0],
      p: [
        [-0.5, 0.5, -0.5],
        [-0.5, 0.5, 0.5],
        [0.5, 0.5, 0.5],
        [0.5, 0.5, -0.5],
      ],
    },
    {
      n: [0, -1, 0],
      p: [
        [-0.5, -0.5, 0.5],
        [-0.5, -0.5, -0.5],
        [0.5, -0.5, -0.5],
        [0.5, -0.5, 0.5],
      ],
    },
    {
      n: [0, 0, 1],
      p: [
        [-0.5, -0.5, 0.5],
        [0.5, -0.5, 0.5],
        [0.5, 0.5, 0.5],
        [-0.5, 0.5, 0.5],
      ],
    },
    {
      n: [0, 0, -1],
      p: [
        [0.5, -0.5, -0.5],
        [-0.5, -0.5, -0.5],
        [-0.5, 0.5, -0.5],
        [0.5, 0.5, -0.5],
      ],
    },
  ];
  faces.forEach((face, i) => {
    face.p.forEach((p) => {
      positions.push(...p);
      normals.push(...face.n);
    });
    const b = i * 4;
    indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const pos = new Float32Array(positions),
    norm = new Float32Array(normals),
    ind = new Uint16Array(indices);
  const binary = new Uint8Array(
    pos.byteLength + norm.byteLength + ind.byteLength,
  );
  binary.set(new Uint8Array(pos.buffer), 0);
  binary.set(new Uint8Array(norm.buffer), pos.byteLength);
  binary.set(new Uint8Array(ind.buffer), pos.byteLength + norm.byteLength);
  const palette = [
    { name: "Concrete slabs", color: [0.64, 0.7, 0.73, 1] },
    { name: "Interior partitions", color: [0.81, 0.7, 0.49, 1] },
    { name: "Structural columns", color: [0.35, 0.44, 0.5, 1] },
    { name: "Facade panels", color: [0.21, 0.51, 0.59, 1] },
    { name: "Service core", color: [0.65, 0.37, 0.27, 1] },
  ];
  const nodes: {
    name: string;
    mesh: number;
    translation: number[];
    scale: number[];
  }[] = [];
  const box = (
    name: string,
    material: number,
    x: number,
    height: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) =>
    nodes.push({
      name,
      mesh: material,
      translation: [x, height, z],
      scale: [w, h, d],
    });
  for (let floor = 0; floor < 6; floor++) {
    const y = floor * 5;
    box(`Level ${floor + 1} slab`, 0, 0, y + 0.2, 0, 48, 0.4, 32);
    for (const x of [-18, -6, 6, 18])
      for (const z of [-12, 0, 12])
        box(`Level ${floor + 1} column`, 2, x, y + 2.5, z, 0.75, 5, 0.75);
    for (const x of [-12, 0, 12])
      for (const z of [-10, 10])
        box(
          `Level ${floor + 1} room partition`,
          1,
          x,
          y + 2.25,
          z,
          0.22,
          4.1,
          11,
        );
    for (const z of [-4, 4])
      box(`Level ${floor + 1} corridor`, 1, 0, y + 2.25, z, 46, 4.1, 0.22);
    for (const z of [-15.8, 15.8])
      box(`Level ${floor + 1} facade`, 3, 0, y + 2.5, z, 48, 4.6, 0.35);
    for (const x of [-23.8, 23.8])
      box(`Level ${floor + 1} facade`, 3, x, y + 2.5, 0, 0.35, 4.6, 32);
    box(`Level ${floor + 1} service core`, 4, 17, y + 2.3, 0, 6, 4.2, 6);
  }
  box("Roof slab", 0, 0, 30.2, 0, 48, 0.4, 32);
  const document = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    buffers: [{ byteLength: binary.byteLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pos.byteLength, target: 34962 },
      {
        buffer: 0,
        byteOffset: pos.byteLength,
        byteLength: norm.byteLength,
        target: 34962,
      },
      {
        buffer: 0,
        byteOffset: pos.byteLength + norm.byteLength,
        byteLength: ind.byteLength,
        target: 34963,
      },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 24,
        type: "VEC3",
        min: [-0.5, -0.5, -0.5],
        max: [0.5, 0.5, 0.5],
      },
      { bufferView: 1, componentType: 5126, count: 24, type: "VEC3" },
      { bufferView: 2, componentType: 5123, count: 36, type: "SCALAR" },
    ],
    meshes: palette.map((p) => ({
      name: p.name,
      primitives: [
        {
          attributes: { POSITION: 0, NORMAL: 1 },
          indices: 2,
          material: palette.indexOf(p),
        },
      ],
    })),
    materials: palette.map((p) => ({
      name: p.name,
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: p.color,
        metallicFactor: 0.05,
        roughnessFactor: 0.85,
      },
    })),
  };
  const json = new TextEncoder().encode(JSON.stringify(document)),
    jsonLength = Math.ceil(json.length / 4) * 4,
    binLength = Math.ceil(binary.length / 4) * 4;
  const result = new ArrayBuffer(12 + 8 + jsonLength + 8 + binLength),
    view = new DataView(result),
    bytes = new Uint8Array(result);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, result.byteLength, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.fill(32, 20, 20 + jsonLength);
  bytes.set(json, 20);
  view.setUint32(20 + jsonLength, binLength, true);
  view.setUint32(24 + jsonLength, 0x004e4942, true);
  bytes.set(binary, 28 + jsonLength);
  return result;
}
