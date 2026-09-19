import { describe, expect, it } from "vitest";
import { train, predict, solve, insidePolygon } from "./kriging";
import { polygonArea, lineDistance } from "./cesiumHelper";
import { Cartesian3, Matrix4, Transforms } from "cesium";
const points = [
  { x: 0, y: 0, value: 10 },
  { x: 1, y: 0, value: 20 },
  { x: 0, y: 1, value: 30 },
  { x: 1, y: 1, value: 40 },
];
describe("普通克里金数值正确性", () => {
  it("在采样位置重建输入值", () => {
    const model = train(points);
    for (const p of points)
      expect(predict(p.x, p.y, model)).toBeCloseTo(p.value, 6);
  });
  it("常值场在域内与域外保持常量（无偏约束）", () => {
    const model = train(points.map((p) => ({ ...p, value: 27 })));
    expect(predict(0.35, 0.75, model)).toBeCloseTo(27, 6);
    expect(predict(3, -1, model)).toBeCloseTo(27, 6);
  });
  it("采样顺序不影响预测，中心满足对称性", () => {
    expect(predict(0.5, 0.5, train(points))).toBeCloseTo(25, 6);
    expect(predict(0.31, 0.67, train([...points].reverse()))).toBeCloseTo(
      predict(0.31, 0.67, train(points)),
      6,
    );
  });
  it("重复坐标合并为均值而不是奇异矩阵", () => {
    const model = train([...points, { x: 0, y: 0, value: 14 }]);
    expect(model.points).toHaveLength(4);
    expect(predict(0, 0, model)).toBeCloseTo(12, 6);
  });
  it("拒绝非有限值和不足的点集", () => {
    expect(() => train([{ x: 0, y: 0, value: NaN }, ...points])).toThrow();
    expect(() => train(points.slice(0, 2))).toThrow();
  });
  it("求解需要主元交换的线性系统并拒绝奇异矩阵", () => {
    expect(
      solve(
        [
          [0, 1],
          [2, 3],
        ],
        [2, 8],
      ),
    ).toEqual([1, 2]);
    expect(() =>
      solve(
        [
          [1, 1],
          [2, 2],
        ],
        [1, 2],
      ),
    ).toThrow();
  });
});
describe("GIS 空间计算", () => {
  it("凹多边形掩膜正确排除凹陷", () => {
    const shape = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 0, y: 2 },
    ];
    expect(insidePolygon(0.5, 1.5, shape)).toBe(true);
    expect(insidePolygon(1.5, 1.5, shape)).toBe(false);
  });
  it("ENU 100×100 米正方形面积为一万平方米，反向不变", () => {
    const origin = Cartesian3.fromDegrees(-122.4, 37.8);
    const transform = Transforms.eastNorthUpToFixedFrame(origin);
    const vertices = [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ].map(([x, y]) =>
      Matrix4.multiplyByPoint(
        transform,
        new Cartesian3(x, y, 0),
        new Cartesian3(),
      ),
    );
    expect(polygonArea(vertices)).toBeCloseTo(10000, 3);
    expect(polygonArea([...vertices].reverse())).toBeCloseTo(10000, 0);
    expect(lineDistance(vertices)).toBeCloseTo(300, 6);
  });
});
