import { Cartographic, EllipsoidGeodesic } from "cesium";
export interface ProfilePoint {
  longitude: number;
  latitude: number;
  height: number;
  distance: number;
}
export function profileRoute(vertices: Cartographic[], count: number) {
  if (vertices.length < 2) throw new Error("A route requires two points");
  const segments = vertices
    .slice(1)
    .map((end, i) => new EllipsoidGeodesic(vertices[i], end))
    .filter((segment) => segment.surfaceDistance > 0.01);
  const total = segments.reduce(
    (sum, segment) => sum + segment.surfaceDistance,
    0,
  );
  if (!Number.isFinite(total) || total < 1)
    throw new Error("Route is too short");
  const samples = Math.max(16, Math.min(512, Math.round(count)));
  let index = 0,
    start = 0;
  return Array.from({ length: samples }, (_, i) => {
    const distance = (total * i) / (samples - 1);
    while (
      index < segments.length - 1 &&
      distance > start + segments[index].surfaceDistance
    ) {
      start += segments[index++].surfaceDistance;
    }
    const point = segments[index].interpolateUsingSurfaceDistance(
      Math.min(segments[index].surfaceDistance, distance - start),
    );
    return { point, distance };
  });
}
export function profileStats(points: ProfilePoint[]) {
  if (points.length < 2 || points.some((p) => !Number.isFinite(p.height)))
    throw new Error("Incomplete terrain samples");
  let ascent = 0,
    descent = 0,
    slope = 0;
  for (let i = 1; i < points.length; i++) {
    const rise = points[i].height - points[i - 1].height;
    const run = points[i].distance - points[i - 1].distance;
    if (run <= 0) throw new Error("Distances must increase");
    ascent += Math.max(0, rise);
    descent += Math.max(0, -rise);
    slope = Math.max(slope, (Math.atan2(Math.abs(rise), run) * 180) / Math.PI);
  }
  return {
    length: points.at(-1)!.distance,
    min: Math.min(...points.map((p) => p.height)),
    max: Math.max(...points.map((p) => p.height)),
    ascent,
    descent,
    slope,
  };
}
