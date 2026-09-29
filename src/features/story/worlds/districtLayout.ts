import * as T from "three";

export const districtSize = { width: 248, depth: 214 };
export const incidentFloor = 6;
export const floorHeight = 2.8;
export const districtViews: Record<
  string,
  { target: T.Vector3; position: T.Vector3 }
> = {
  overview: {
    target: new T.Vector3(0, 4, -4),
    position: new T.Vector3(156, 155, 204),
  },
  top: { target: new T.Vector3(0, 0, 0), position: new T.Vector3(0, 285, 0.1) },
  hotspot: {
    target: new T.Vector3(0, 16, 0),
    position: new T.Vector3(49, 44, 64),
  },
  response: {
    target: new T.Vector3(0, 9, 14),
    position: new T.Vector3(56, 48, 85),
  },
  assembly: {
    target: new T.Vector3(-9, 1, 49),
    position: new T.Vector3(32, 42, 95),
  },
  hospital: {
    target: new T.Vector3(59, 4, 47),
    position: new T.Vector3(102, 54, 104),
  },
  "station-a": {
    target: new T.Vector3(-103, 3, -47),
    position: new T.Vector3(-65, 44, 6),
  },
  "station-b": {
    target: new T.Vector3(99, 3, 48),
    position: new T.Vector3(144, 48, 97),
  },
};

/** 折线路径保持在街道内，避免平滑样条切过街角建筑。 */
export const responseRoutes = [
  [
    [-103, -37],
    [-103, -24],
    [-30, -24],
    [-30, 24],
    [-12, 24],
  ],
  [
    [99, 37],
    [99, 24],
    [16, 24],
  ],
  [
    [-111, -37],
    [-111, -24],
    [-30, -24],
    [-30, 24],
    [-22, 24],
  ],
  [
    [59, 61],
    [59, 72],
    [30, 72],
    [30, 24],
    [25, 24],
  ],
].map((points) => points.map(([x, z]) => new T.Vector3(x, 0.45, z)));
export const arrivalTimes = [0.18, 0.32, 0.43, 0.52] as const;
export function routePose(points: T.Vector3[], progress: number) {
  const lengths = points.slice(1).map((p, i) => p.distanceTo(points[i]));
  let remaining =
    T.MathUtils.clamp(progress, 0, 1) * lengths.reduce((sum, n) => sum + n, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      return {
        position: points[i].clone().lerp(points[i + 1], remaining / lengths[i]),
        direction: points[i + 1].clone().sub(points[i]).normalize(),
      };
    }
    remaining -= lengths[i];
  }
  return { position: points[0].clone(), direction: new T.Vector3(1, 0, 0) };
}
