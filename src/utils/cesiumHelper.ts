import {
  Cartesian3,
  Cartographic,
  Math as CesiumMath,
  Matrix4,
  Transforms,
} from "cesium";
import type { Coordinate } from "../types";
export function coordinate(position: Cartesian3): Coordinate {
  const cartographic = Cartographic.fromCartesian(position);
  return {
    longitude: CesiumMath.toDegrees(cartographic.longitude),
    latitude: CesiumMath.toDegrees(cartographic.latitude),
    height: cartographic.height,
  };
}
export function polygonArea(points: Cartesian3[]): number {
  if (points.length < 3) return 0;
  const inverse = Matrix4.inverseTransformation(
    Transforms.eastNorthUpToFixedFrame(points[0]!),
    new Matrix4(),
  );
  const local = points.map((p) =>
    Matrix4.multiplyByPoint(inverse, p, new Cartesian3()),
  );
  return (
    Math.abs(
      local.reduce((sum, p, i) => {
        const q = local[(i + 1) % local.length]!;
        return sum + p.x * q.y - q.x * p.y;
      }, 0),
    ) / 2
  );
}
export function lineDistance(points: Cartesian3[]): number {
  return points.reduce(
    (sum, p, i) => (i ? sum + Cartesian3.distance(points[i - 1]!, p) : 0),
    0,
  );
}
