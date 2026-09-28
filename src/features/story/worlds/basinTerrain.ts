import * as T from "three";
/** 局部演练地形；高程与河道共用坐标，确保设施落在连续地表上。 */
export const riverX = (z: number) =>
  Math.sin((z + 140) * 0.028) * 14 + Math.sin(z * 0.011) * 11;
export const riverWidth = (z: number) =>
  4.5 +
  23 * Math.exp(-(((z + 112) / 21) ** 2)) +
  15 * Math.exp(-(((z + 45) / 23) ** 2)) +
  Math.max(0, z) * 0.025;
export const riverHeight = (z: number) => (z < -86 ? 23 : z < -16 ? 13 : 3);
function noise(x: number, z: number) {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = x - ix,
    fz = z - iz;
  const hash = (a: number, b: number) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const u = fx * fx * (3 - 2 * fx),
    v = fz * fz * (3 - 2 * fz);
  return T.MathUtils.lerp(
    T.MathUtils.lerp(hash(ix, iz), hash(ix + 1, iz), u),
    T.MathUtils.lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u),
    v,
  );
}
export const tributaryX = (z: number) =>
  -124 +
  ((z + 35) / 63) * (riverX(28) + 124) +
  Math.sin(((z + 35) / 63) * Math.PI) * 13;
export const tributaryHeight = (z: number) =>
  3 + Math.max(0, (28 - z) / 63) * 18;
export function terrainHeight(x: number, z: number) {
  const d = Math.abs(x - riverX(z)),
    w = riverWidth(z),
    bank = T.MathUtils.smoothstep(d, w - 1, w + 5);
  const urban =
    T.MathUtils.smoothstep(x - riverX(z), 10, 19) *
    (1 - T.MathUtils.smoothstep(x, 92, 112)) *
    T.MathUtils.smoothstep(z, -12, 0) *
    (1 - T.MathUtils.smoothstep(z, 90, 110));
  const highland =
    (1 - urban) *
    T.MathUtils.smoothstep(d, w + 8, w + 55) *
    (1 - T.MathUtils.smoothstep(z, -5, 65));
  const ridge =
    13 +
    35 * noise(x * 0.035, z * 0.026) +
    15 * (1 - Math.abs(noise(x * 0.075, z * 0.064) * 2 - 1));
  const detail =
    4 * noise(x * 0.19, z * 0.17) + 1.3 * noise(x * 0.48, z * 0.39);
  const lowland = z > 65 && x < -12 ? 0.5 : 2.1;
  const h =
    riverHeight(z) - 2.8 + bank * (2.8 + lowland) + highland * (ridge + detail);
  if (z >= -35 && z <= 28) {
    const edge = T.MathUtils.smoothstep(Math.abs(x - tributaryX(z)), 2.5, 7);
    return T.MathUtils.lerp(Math.min(h, tributaryHeight(z) - 1.5), h, edge);
  }
  const underpass = Math.exp(-((x - 31) ** 2 / 5 + (z - 58) ** 2 / 22));
  return h - underpass * 1.3;
}
export function terrainGeometry() {
  const geometry = new T.PlaneGeometry(360, 460, 300, 380);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position,
    colors: number[] = [];
  const forest = new T.Color(0x254b3b),
    meadow = new T.Color(0x69805b),
    rock = new T.Color(0x80908a),
    sand = new T.Color(0x9c9e82);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i),
      h = terrainHeight(x, z);
    positions.setY(i, h);
    const variation = (Math.sin(x * 0.5) * Math.cos(z * 0.6) + 1) / 2;
    const color = forest.clone().lerp(meadow, variation * 0.27);
    if (h > 40) color.lerp(rock, T.MathUtils.smoothstep(h, 40, 76));
    if (Math.abs(x - riverX(z)) < riverWidth(z) + 4) color.lerp(sand, 0.6);
    if (z > 0 && x > riverX(z) + 10 && x < 78 && z < 75) color.set(0x617773);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
export const basinViews: Record<
  string,
  { target: T.Vector3; position: T.Vector3 }
> = {
  overview: {
    target: new T.Vector3(0, 10, -12),
    position: new T.Vector3(210, 270, 345),
  },
  top: { target: new T.Vector3(0, 0, 0), position: new T.Vector3(0, 440, 0.1) },
  reservoir: {
    target: new T.Vector3(riverX(-86), 22, -92),
    position: new T.Vector3(65, 82, -25),
  },
  cascade: {
    target: new T.Vector3(riverX(-16), 12, -22),
    position: new T.Vector3(67, 65, 35),
  },
  pump: {
    target: new T.Vector3(27, 5, 45),
    position: new T.Vector3(102, 90, 130),
  },
  retention: {
    target: new T.Vector3(-34, 5, 101),
    position: new T.Vector3(42, 86, 167),
  },
  shelter: {
    target: new T.Vector3(67, 6, 80),
    position: new T.Vector3(110, 52, 117),
  },
};
