import * as T from "three";
import { block, mesh, pipe, ring, particles, route } from "./primitives";
import type { StoryWorld } from "./primitives";
import { basinImpact } from "../regional";
import {
  riverX,
  riverWidth,
  terrainHeight,
  terrainGeometry,
} from "./basinTerrain";
import {
  basinWaterMaterial,
  riverGeometry,
  floodGeometry,
  tributaryGeometry,
} from "./basinWater";
const matte = (color: T.ColorRepresentation) =>
  new T.MeshStandardMaterial({ color, roughness: 0.83, metalness: 0.08 });
interface Structure {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: number;
}
function batch(group: T.Group, parts: Structure[]) {
  const instances = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      matte(0xffffff),
      parts.length,
    ),
    dummy = new T.Object3D();
  parts.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(p.w, p.h, p.d);
    dummy.updateMatrix();
    instances.setMatrixAt(i, dummy.matrix);
    instances.setColorAt(i, new T.Color(p.color));
  });
  instances.castShadow = true;
  instances.receiveShadow = true;
  group.add(instances);
  return instances;
}
export function basinWorld(): StoryWorld {
  const group = new T.Group();
  mesh(
    group,
    terrainGeometry(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.98,
      metalness: 0,
    }),
  );
  const waterMaterial = basinWaterMaterial(),
    water = mesh(group, riverGeometry(), waterMaterial);
  water.castShadow = false;
  mesh(group, tributaryGeometry(), waterMaterial).castShadow = false;
  const cityMaterial = basinWaterMaterial(true),
    retentionMaterial = basinWaterMaterial(true);
  const cityWater = mesh(group, floodGeometry(18, 89, 3, 91), cityMaterial),
    retentionWater = mesh(
      group,
      floodGeometry(-73, -7, 73, 135, true),
      retentionMaterial,
    );
  cityWater.castShadow = retentionWater.castShadow = false;
  const concrete = matte(0xaaa99a),
    steel = matte(0x3a5057),
    road = matte(0x454f4e);
  const gates: T.Mesh[][] = [],
    jets: ReturnType<typeof particles>[] = [];
  for (const [index, z] of [-86, -16].entries()) {
    const x = riverX(z),
      up = index === 0 ? 23 : 13,
      down = up - 10,
      width = riverWidth(z) * 2 + 7;
    block(group, width, 9.5, 3.8, concrete, x, down + 4.8, z);
    block(group, width + 2, 0.7, 5.5, concrete, x, up + 0.8, z);
    const set: T.Mesh[] = [];
    for (let j = -1; j <= 1; j++) {
      block(group, 3.4, 7.5, 0.15, steel, x + j * 4, up - 3, z + 2);
      set.push(
        block(
          group,
          2.8,
          5.5,
          0.35,
          matte(0x829397),
          x + j * 4,
          up - 2,
          z + 2.2,
        ),
      );
      block(group, 0.3, 3.5, 0.3, steel, x + j * 4, up + 2, z);
      const jet = particles(group, "spray", 0xc0efeb, 160);
      jet.points.position.set(x + j * 4, up - 4, z + 2.5);
      jet.points.rotation.y = Math.PI / 2;
      jet.points.scale.set(2, 2, 2);
      jets.push(jet);
    }
    gates.push(set);
    block(group, 5, 3, 4, matte(0x8b9e9c), x + width / 2 - 3, up + 2.5, z - 1);
    for (const dz of [-2.6, 2.6])
      block(group, width, 0.3, 0.18, steel, x, up + 1.7, z + dz);
  }
  const structures: Structure[] = [];
  const add = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) => structures.push({ x, y, z, w, h, d, color });
  for (let row = 0; row < 12; row++)
    for (let col = 0; col < 9; col++) {
      const x = 35 + col * 6,
        z = 4 + row * 6.3;
      if ((row > 8 && col > 4) || (col === 4 && row % 4 === 0)) continue;
      const h =
          3 +
          ((row * 7 + col * 11) % 9) * 0.85 +
          (col > 3 && col < 7 && row > 3 && row < 8 ? 10 : 0),
        y = terrainHeight(x, z),
        w = 3.1 + (col % 2) * 0.8,
        d = 3.3;
      add(
        x,
        y + h / 2,
        z,
        w,
        h,
        d,
        [0x9caeac, 0x7e989f, 0xbab8a2, 0x8ba0ad][(row + col) % 4],
      );
      add(x, y + h + 0.2, z, w + 0.3, 0.35, d + 0.3, 0xd2d2be);
      for (let f = 1; f < h; f += 1.5) {
        add(x, y + f, z + d / 2 + 0.025, w * 0.85, 0.45, 0.04, 0x2c515b);
        add(x + w / 2 + 0.025, y + f, z, 0.04, 0.45, d * 0.8, 0x345c66);
      }
    }
  // 老城区采用低层街坊，工业区使用大跨度厂房，与中心城区形成尺度差异。
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 6; c++) {
      const x = -68 + c * 6,
        z = 35 + r * 6,
        h = 2 + ((r + c) % 3),
        y = terrainHeight(x, z);
      add(x, y + h / 2, z, 4, h, 3.5, 0xb7aa8f);
      add(x, y + h + 0.25, z, 4.3, 0.5, 3.8, 0x925d42);
    }
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const x = 99 + c * 12,
        z = 78 + r * 14,
        y = terrainHeight(x, z);
      add(x, y + 2.2, z, 9, 4.4, 10, 0x829692);
      add(x, y + 4.6, z, 9.3, 0.3, 10.3, 0xb5beb4);
      add(x + 3, y + 7, z - 3, 1.2, 7, 1.2, 0xb9b0a0);
    }
  batch(group, structures);
  const streets: Structure[] = [];
  for (let x = 31; x < 91; x += 6)
    streets.push({
      x,
      y: 5.22,
      z: 42,
      w: 1.5,
      h: 0.08,
      d: 86,
      color: 0x475554,
    });
  for (let z = 0; z < 86; z += 6.3)
    streets.push({
      x: 59,
      y: 5.24,
      z,
      w: 59,
      h: 0.08,
      d: 1.55,
      color: 0x475554,
    });
  batch(group, streets);
  // 沿江道路和堤防随河道弯曲，桥梁连接两岸。
  for (const side of [-1, 1]) {
    const points: T.Vector3[] = [];
    for (let z = 0; z <= 110; z += 2)
      points.push(
        new T.Vector3(riverX(z) + side * (riverWidth(z) + 2.5), 5.35, z),
      );
    pipe(group, points, 0.45, concrete);
  }
  for (const z of [18, 66]) {
    const x = riverX(z),
      span = riverWidth(z) * 2 + 17;
    block(group, span, 0.5, 4, road, x, 7.1, z);
    for (const dx of [-span * 0.3, span * 0.3]) {
      block(group, 0.8, 10, 0.8, concrete, x + dx, 7.7, z);
      for (const dz of [-1.7, 1.7])
        pipe(
          group,
          [
            new T.Vector3(x - span / 2, 7.5, z + dz),
            new T.Vector3(x + dx, 12.7, z + dz),
            new T.Vector3(x + span / 2, 7.5, z + dz),
          ],
          0.08,
          steel,
        );
    }
  }
  const hospitalX = 72,
    hospitalZ = 77;
  block(group, 14, 4.5, 9, matte(0xdfdfcd), hospitalX, 7.4, hospitalZ);
  block(group, 5, 7, 6, matte(0xa4b9bc), hospitalX, 8.7, hospitalZ);
  const cross = matte(0xd45f4c);
  block(group, 2, 0.1, 0.65, cross, hospitalX, 12.3, hospitalZ);
  block(group, 0.65, 0.1, 2, cross, hospitalX, 12.35, hospitalZ);
  const shelterX = 77,
    shelterZ = 95;
  block(
    group,
    18,
    0.15,
    11,
    matte(0x5d8270),
    shelterX,
    terrainHeight(shelterX, shelterZ) + 0.1,
    shelterZ,
  );
  for (let i = 0; i < 6; i++) {
    const tent = mesh(
      group,
      new T.ConeGeometry(1.8, 1.4, 4),
      matte(0xe4dec2),
      shelterX - 6 + (i % 3) * 5,
      6.3,
      shelterZ - 2 + Math.floor(i / 3) * 4,
    );
    tent.rotation.y = Math.PI / 4;
  }
  // 下游滞洪区由田块、围堤和分洪渠组成。
  const fields: Structure[] = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) {
      const x = -64 + c * 10,
        z = 81 + r * 10;
      fields.push({
        x,
        y: 3.62,
        z,
        w: 9.2,
        h: 0.08,
        d: 9.2,
        color: (r + c) % 2 ? 0x667848 : 0x859065,
      });
    }
  batch(group, fields);
  pipe(
    group,
    [
      new T.Vector3(-72, 5, 74),
      new T.Vector3(-72, 5, 137),
      new T.Vector3(-12, 5, 137),
    ],
    0.6,
    matte(0x92977a),
  );
  pipe(
    group,
    [
      new T.Vector3(riverX(87), 3.6, 87),
      new T.Vector3(-12, 3.6, 89),
      new T.Vector3(-35, 3.6, 98),
    ],
    1.1,
    matte(0x318e97),
  );
  const diversionGate = block(group, 1.1, 3.3, 8, steel, -12, 5, 89);
  const pumps: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const z = 48 + i * 3;
    block(group, 3, 2.4, 2, matte(0x90aca8), 29, 6.5, z);
    pumps.push(ring(group, 0.7, matte(0x6fe1d9), 29, 7.9, z, 0.12));
  }
  const transferCurve = new T.CatmullRomCurve3([
    new T.Vector3(31, 6, 42),
    new T.Vector3(31, 6, 80),
    new T.Vector3(58, 6, 88),
    new T.Vector3(77, 6, 95),
  ]);
  const transfer = route(group, transferCurve.getPoints(40), 0xbce6b7, 28);
  const coaches = Array.from({ length: 3 }, () => {
    const vehicle = new T.Group();
    group.add(vehicle);
    block(vehicle, 3.6, 1.3, 1.4, matte(0xf0be62), 0, 0.8);
    block(vehicle, 2.8, 0.45, 1.45, matte(0x354f59), 0, 1.08);
    for (const x of [-1.1, 1.1])
      for (const z of [-0.75, 0.75])
        mesh(
          vehicle,
          new T.SphereGeometry(0.28, 8, 6),
          matte(0x263538),
          x,
          0.3,
          z,
        );
    return vehicle;
  });
  block(group, 4, 0.12, 7, road, 31, 3.95, 58);
  for (const x of [28.7, 33.3])
    block(group, 0.35, 1.6, 8, concrete, x, 4.5, 58);
  for (const z of [52, 64]) {
    const ramp = block(group, 4, 0.12, 5, road, 31, 4.55, z);
    ramp.rotation.x = z < 58 ? 0.22 : -0.22;
  }
  const barricades = [42, 60].map((z) =>
    block(group, 3, 0.5, 0.35, matte(0xffaa55), 31, 5.8, z),
  );
  const outflows = [48, 51, 54].map((z) => {
    const jet = particles(group, "spray", 0xa5e3e4, 120);
    jet.points.position.set(28, 6, z);
    jet.points.rotation.y = Math.PI;
    jet.points.scale.set(1.5, 1.1, 1.5);
    return jet;
  });
  const residents = new T.InstancedMesh(
    new T.CapsuleGeometry(0.13, 0.4, 3, 5),
    matte(0xe5d294),
    120,
  );
  group.add(residents);
  const resident = new T.Object3D();
  const trees = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      matte(0x294f3a),
      4200,
    ),
    dummy = new T.Object3D();
  let treeCount = 0;
  for (let i = 0; i < 10000 && treeCount < 4200; i++) {
    const x = Math.sin(i * 127.1) * 176,
      z = Math.cos(i * 311.7) * 220;
    if (
      (z > 0 && x > riverX(z) - 13) ||
      (z > 66 && x > -78 && x < 0) ||
      Math.abs(x - riverX(z)) < riverWidth(z) + 5
    )
      continue;
    const y = terrainHeight(x, z),
      size = 0.8 + (i % 9) * 0.13;
    dummy.position.set(x, y + size, z);
    dummy.scale.set(size, size * 1.9, size);
    dummy.rotation.y = i;
    dummy.updateMatrix();
    trees.setMatrixAt(treeCount, dummy.matrix);
    trees.setColorAt(
      treeCount,
      new T.Color().setHSL(0.31 + (i % 5) * 0.008, 0.25, 0.17 + (i % 7) * 0.01),
    );
    treeCount++;
  }
  trees.count = treeCount;
  trees.receiveShadow = true;
  group.add(trees);
  const rain = particles(group, "rain", 0xb1d5d9, 1400);
  rain.points.position.set(0, 30, -85);
  rain.points.scale.set(8, 5, 8);
  const pulse = ring(
    group,
    24,
    new T.MeshBasicMaterial({
      color: 0x78d9df,
      transparent: true,
      opacity: 0.55,
    }),
    riverX(-110),
    27,
    -110,
    0.18,
  );
  return {
    group,
    focus: new T.Vector3(0, 10, -12),
    anchors: [
      {
        id: "reservoir",
        label: "01 / UPPER RESERVOIR",
        labelZh: "01 / 上游水库",
        position: new T.Vector3(riverX(-104), 32, -104),
      },
      {
        id: "cascade",
        label: "02 / CASCADE DAM",
        labelZh: "02 / 梯级枢纽",
        position: new T.Vector3(riverX(-22), 23, -22),
      },
      {
        id: "pump",
        label: "03 / RIVERSIDE CITY",
        labelZh: "03 / 沿江城区",
        position: new T.Vector3(58, 29, 39),
      },
      {
        id: "retention",
        label: "04 / FLOOD STORAGE",
        labelZh: "04 / 下游滞洪区",
        position: new T.Vector3(-42, 8, 106),
      },
      {
        id: "shelter",
        label: "05 / HOSPITAL & SHELTER",
        labelZh: "05 / 医院与安置点",
        position: new T.Vector3(75, 16, 83),
      },
    ],
    update(s) {
      const impact = basinImpact(s.phase, s.progress, s.strategy ?? "staged"),
        active = s.phase === "handling";
      waterMaterial.uniforms.time.value = s.time;
      waterMaterial.uniforms.rise.value = s.started ? s.severity * 1.1 : 0;
      waterMaterial.uniforms.front.value = impact.front;
      for (const material of [cityMaterial, retentionMaterial])
        material.uniforms.time.value = s.time;
      cityMaterial.uniforms.level.value = 5.1 + impact.depth;
      cityMaterial.uniforms.extent.value =
        impact.depth > 0.03 ? Math.min(1, impact.depth * 0.82) : 0;
      cityWater.visible = impact.depth > 0.03;
      retentionMaterial.uniforms.level.value = 3.65 + impact.storageDepth;
      retentionMaterial.uniforms.extent.value = Math.min(
        1,
        impact.storageDepth,
      );
      retentionWater.visible = impact.storageDepth > 0.02;
      gates.forEach((set, i) =>
        set.forEach(
          (g) =>
            (g.position.y = T.MathUtils.damp(
              g.position.y,
              (i === 0 ? 21 : 11) + (active ? impact.gates[i] * 3 : 0),
              3,
              s.delta,
            )),
        ),
      );
      jets.forEach((jet, i) =>
        jet.update(
          s.time,
          active ? impact.gates[Math.floor(i / 3)] * 0.8 : 0,
          s.budget / 6,
        ),
      );
      diversionGate.position.y = 5 + (impact.storageDepth > 0 ? 2 : 0);
      pumps.forEach((p) => (p.rotation.z += active ? s.delta * 3 : 0));
      transfer(s.time, active);
      const recovered = s.phase === "verify" || s.phase === "closed";
      coaches.forEach((vehicle, i) => {
        const p = recovered
          ? 1
          : Math.max(0, Math.min(1, s.progress * 1.3 - i * 0.14));
        vehicle.visible = active || recovered;
        vehicle.position.copy(transferCurve.getPoint(p));
        vehicle.position.x += i * 0.3;
        const tangent = transferCurve.getTangent(p);
        vehicle.rotation.y = -Math.atan2(tangent.z, tangent.x);
      });
      barricades.forEach((b) => (b.visible = impact.depth > 0.05));
      outflows.forEach((jet) =>
        jet.update(s.time, active ? 0.7 : 0, s.budget / 5),
      );
      residents.count = impact.evacuated;
      for (let i = 0; i < impact.evacuated; i++) {
        const x = 70 + (i % 15) * 0.65,
          z = 92 + Math.floor(i / 15) * 0.6;
        resident.position.set(x, terrainHeight(x, z) + 0.65, z);
        resident.updateMatrix();
        residents.setMatrixAt(i, resident.matrix);
      }
      residents.instanceMatrix.needsUpdate = true;
      rain.update(
        s.time,
        s.started && s.phase !== "closed" && s.phase !== "verify" ? 0.45 : 0,
        s.budget,
      );
      pulse.visible = s.started && s.phase !== "closed";
      pulse.scale.setScalar(1 + Math.sin(s.time) * 0.06);
    },
  };
}
