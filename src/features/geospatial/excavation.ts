import * as C from "cesium";
export function excavationFootprint(vertices: C.Cartographic[]) {
  if (vertices.length < 3 || vertices.length > 32)
    throw new Error("Use 3–32 vertices");
  const origin = C.Cartesian3.fromRadians(
    vertices[0].longitude,
    vertices[0].latitude,
  );
  const inverse = C.Matrix4.inverseTransformation(
    C.Transforms.eastNorthUpToFixedFrame(origin),
    new C.Matrix4(),
  );
  const points = vertices.map((p) =>
    C.Matrix4.multiplyByPoint(
      inverse,
      C.Cartesian3.fromRadians(p.longitude, p.latitude),
      new C.Cartesian3(),
    ),
  );
  if (points.some((p) => Math.hypot(p.x, p.y) > 5000))
    throw new Error("Limit excavation to 5 km");
  const cross = (a: C.Cartesian3, b: C.Cartesian3, c: C.Cartesian3) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  let sign = 0,
    area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length],
      c = points[(i + 2) % points.length];
    if (C.Cartesian3.distance(a, b) < 1)
      throw new Error("Vertices must be distinct");
    const turn = cross(a, b, c);
    if (Math.abs(turn) > 1e-4) {
      if (sign && sign !== Math.sign(turn))
        throw new Error("Use a convex boundary");
      sign = Math.sign(turn);
    }
    area += a.x * b.y - b.x * a.y;
    for (let j = i + 2; j < points.length; j++) {
      if ((j + 1) % points.length === i) continue;
      const d = points[j],
        e = points[(j + 1) % points.length];
      if (
        cross(a, b, d) * cross(a, b, e) < 0 &&
        cross(d, e, a) * cross(d, e, b) < 0
      )
        throw new Error("Boundary intersects itself");
    }
  }
  area = Math.abs(area) / 2;
  if (area < 10) throw new Error("Boundary is too small");
  return {
    area,
    positions: vertices.map((p) =>
      C.Cartesian3.fromRadians(p.longitude, p.latitude),
    ),
  };
}
export function excavationBase(heights: number[], depth: number) {
  if (
    heights.length < 3 ||
    heights.some((h) => !Number.isFinite(h)) ||
    !Number.isFinite(depth) ||
    depth < 1 ||
    depth > 200
  )
    throw new Error("Invalid terrain or excavation depth");
  return Math.min(...heights) - depth;
}
