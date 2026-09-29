import * as T from "three";
export const waterCityViews: Record<
  string,
  { target: T.Vector3; position: T.Vector3 }
> = {
  overview: {
    target: new T.Vector3(-8, 3, 5),
    position: new T.Vector3(188, 188, 252),
  },
  top: { target: new T.Vector3(0, 0, 0), position: new T.Vector3(0, 350, 0.1) },
  reservoir: {
    target: new T.Vector3(-65, 3, -38),
    position: new T.Vector3(16, 78, 58),
  },
  pump: {
    target: new T.Vector3(32, 5, -38),
    position: new T.Vector3(104, 62, 34),
  },
  gate: {
    target: new T.Vector3(46, 6, -12),
    position: new T.Vector3(102, 48, 52),
  },
  underpass: {
    target: new T.Vector3(17, 4, 54),
    position: new T.Vector3(65, 48, 116),
  },
  retention: {
    target: new T.Vector3(-72, 4, 47),
    position: new T.Vector3(-8, 72, 120),
  },
  assembly: {
    target: new T.Vector3(-20, 6, 69),
    position: new T.Vector3(25, 47, 117),
  },
};
export function waterCityHeight(x: number, z: number) {
  if (x > 20 && x < 29 && z >= -63 && z <= -20) return 0.25;
  if (x > 48 && x < 104) return -1.5;
  if (x >= -119 && x <= 48 && z >= -20 && z <= -4) return 0.25;
  if (((x + 87) / 31) ** 2 + ((z + 47) / 30) ** 2 < 1) return 0.3;
  if (x > -79 && x < -65 && z >= -4 && z < 25) return 1.1;
  if (x > -101 && x < -43 && z >= 25 && z < 73) return 2.3;
  if (x > 10 && x < 24 && z > 32 && z < 77)
    return 2.5 + Math.max(0, Math.abs(z - 54.5) - 12) * 0.23;
  return 5.2;
}
export function waterCityTerrain() {
  const geometry = new T.PlaneGeometry(280, 240, 280, 240);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const color = new T.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i),
      h = waterCityHeight(x, z);
    position.setY(i, h);
    color.setHex(
      h < 1
        ? 0x365e62
        : h < 4
          ? 0x547965
          : x > 104
            ? 0x607070
            : z < -80
              ? 0x446c56
              : 0x65766c,
    );
    color.multiplyScalar(
      0.96 + Math.sin(x * 0.12) * Math.cos(z * 0.14) * 0.035,
    );
    colors.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
export function cityWaterGeometry(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
) {
  const g = new T.PlaneGeometry(
    x1 - x0,
    z1 - z0,
    Math.ceil((x1 - x0) / 2),
    Math.ceil((z1 - z0) / 2),
  );
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(i, waterCityHeight(p.getX(i), p.getZ(i)));
  return g;
}
