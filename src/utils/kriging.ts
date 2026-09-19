import type { HeatPoint, KrigingModel } from "../types";
/** 带部分选主元的高斯消元。对奇异系统显式报错，避免传播 NaN。 */
export function solve(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i]!]);
  for (let k = 0; k < n; k++) {
    let pivot = k;
    for (let i = k + 1; i < n; i++)
      if (Math.abs(a[i]![k]!) > Math.abs(a[pivot]![k]!)) pivot = i;
    if (Math.abs(a[pivot]![k]!) < 1e-12)
      throw new Error("插值矩阵奇异，请调整采样点分布");
    [a[k], a[pivot]] = [a[pivot]!, a[k]!];
    const d = a[k]![k]!;
    for (let j = k; j <= n; j++) a[k]![j] = a[k]![j]! / d;
    for (let i = 0; i < n; i++) {
      if (i === k) continue;
      const f = a[i]![k]!;
      for (let j = k; j <= n; j++) a[i]![j] = a[i]![j]! - f * a[k]![j]!;
    }
  }
  return a.map((row) => row[n]!);
}
function gamma(
  distance: number,
  range: number,
  sill: number,
  nugget: number,
): number {
  return distance < 1e-10
    ? 0
    : nugget + sill * (1 - Math.exp((-3 * distance) / range));
}
/** 普通克里金：增广矩阵最后一行/列施加权重和为 1 的无偏约束。
 * 对称矩阵预解 K*a=[z,0]，预测时计算 k(x)^T*a，避免每像素求逆。 */
export function train(input: HeatPoint[]): KrigingModel {
  const groups = new Map<
    string,
    { x: number; y: number; sum: number; count: number }
  >();
  for (const p of input) {
    if (![p.x, p.y, p.value].every(Number.isFinite))
      throw new Error("采样值必须为有限数字");
    const key = `${p.x.toFixed(7)},${p.y.toFixed(7)}`;
    const g = groups.get(key) ?? { x: p.x, y: p.y, sum: 0, count: 0 };
    g.sum += p.value;
    g.count++;
    groups.set(key, g);
  }
  const points = [...groups.values()].map((g) => ({
    x: g.x,
    y: g.y,
    value: g.sum / g.count,
  }));
  if (points.length < 3) throw new Error("至少需要 3 个不同位置的采样点");
  const mean = points.reduce((s, p) => s + p.value, 0) / points.length;
  const sill = Math.max(
    0.01,
    points.reduce((s, p) => s + (p.value - mean) ** 2, 0) / points.length,
  );
  const range = Math.max(
    0.01,
    ...points.flatMap((p) =>
      points.map((q) => Math.hypot(p.x - q.x, p.y - q.y)),
    ),
  );
  const nugget = sill * 1e-6;
  const matrix = points.map((p) => [
    ...points.map((q) =>
      gamma(Math.hypot(p.x - q.x, p.y - q.y), range, sill, nugget),
    ),
    1,
  ]);
  matrix.push([...points.map(() => 1), 0]);
  return {
    points,
    weights: solve(matrix, [...points.map((p) => p.value), 0]),
    range,
    sill,
    nugget,
  };
}
export function predict(x: number, y: number, model: KrigingModel): number {
  return model.points.reduce(
    (v, p, i) =>
      v +
      model.weights[i]! *
        gamma(
          Math.hypot(x - p.x, y - p.y),
          model.range,
          model.sill,
          model.nugget,
        ),
    model.weights[model.points.length]!,
  );
}
export function insidePolygon(
  x: number,
  y: number,
  polygon: { x: number; y: number }[],
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!,
      b = polygon[j]!;
    if (
      a.y > y !== b.y > y &&
      x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
    )
      inside = !inside;
  }
  return inside;
}
