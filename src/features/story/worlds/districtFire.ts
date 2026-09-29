import * as T from "three";
import { block, mesh, metal, glow, pipe } from "./primitives";
import type { StoryWorld } from "./primitives";
import { fireDeployment } from "../regional";
import { cityBlocks, responseVehicle, waterArc } from "./districtAssets";
import { incidentPlume, flameSheets } from "./districtEffects";
import {
  districtSize,
  floorHeight,
  incidentFloor,
  responseRoutes,
  routePose,
} from "./districtLayout";

export function districtFireWorld(): StoryWorld {
  const group = new T.Group();
  const city = cityBlocks(group);
  const ground = metal(0x34424b, 0.98),
    paving = metal(0x687780, 0.94);
  const asphalt = metal(0x202b35, 0.96),
    roadPaint = metal(0xc9cfbe, 0.85);
  const lawn = metal(0x31534b, 0.98),
    concrete = metal(0xa7b5b9, 0.85);
  const dark = metal(0x283d4b, 0.7),
    red = metal(0xa74739, 0.6);
  const glass = metal(0x426781, 0.25),
    warmWindow = glow(0xf6dca2, 0.65),
    coolWindow = glow(0x8dc6dc, 0.45);
  const box = city.box;
  box(ground, 0, -1.2, 0, districtSize.width, 2.2, districtSize.depth);
  box(paving, 0, 0, 2, 244, 0.12, 200);
  // 北侧滨水带与桥梁建立片区边界。
  box(metal(0x245772, 0.23), 0, 0.04, -99, 244, 0.1, 14);
  for (const z of [-91, -106]) box(concrete, 0, 0.4, z, 244, 0.8, 1);
  for (const x of [-30, 82]) {
    box(asphalt, x, 0.9, -99, 9, 0.6, 18);
    for (const dx of [-5, 5]) box(concrete, x + dx, 1.3, -99, 0.3, 0.8, 18);
  }
  for (const x of [-82, -30, 30, 82]) {
    box(asphalt, x, 0.12, 0, 9, 0.12, 182);
    for (let z = -86; z <= 96; z += 5) {
      if ([-72, -24, 24, 72].some((cross) => Math.abs(cross - z) < 6)) continue;
      box(roadPaint, x, 0.2, z, 0.14, 0.02, 2.4);
    }
  }
  for (const z of [-72, -24, 24, 72]) {
    box(asphalt, 0, 0.14, z, 242, 0.12, 9);
    for (let x = -117; x < 119; x += 5) {
      if ([-82, -30, 30, 82].some((cross) => Math.abs(cross - x) < 6)) continue;
      box(roadPaint, x, 0.23, z, 2.4, 0.02, 0.14);
    }
    for (const x of [-82, -30, 30, 82])
      for (let i = -3; i <= 3; i++) {
        box(roadPaint, x + i, 0.23, z + 7, 0.5, 0.02, 2);
        box(roadPaint, x + 7, 0.23, z + i, 2, 0.02, 0.5);
      }
  }
  // 出库及医院接驳道路与主路连通。
  box(asphalt, -107, 0.14, -33, 17, 0.12, 18);
  box(asphalt, 99, 0.14, 33, 10, 0.12, 18);
  box(asphalt, 59, 0.14, 64, 9, 0.12, 16);
  function building(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    variant = 0,
  ) {
    const body = variant === 1 ? concrete : variant === 2 ? red : glass;
    box(body, x, h / 2 + 0.3, z, w, h, d);
    box(dark, x, h + 0.5, z, w + 0.7, 0.5, d + 0.7);
    box(concrete, x + w * 0.15, h + 1.1, z, w * 0.35, 0.9, d * 0.35);
    for (let y = 2; y < h; y += 2.8) {
      for (let dx = -w / 2 + 1; dx < w / 2; dx += 2.3)
        for (const dz of [-d / 2 - 0.03, d / 2 + 0.03])
          box(
            Math.round(dx + y) % 3 ? coolWindow : warmWindow,
            x + dx,
            y,
            z + dz,
            1.1,
            1.25,
            0.06,
          );
      for (const dx of [-w / 2 - 0.04, w / 2 + 0.04])
        box(coolWindow, x + dx, y, z, 0.06, 0.65, d * 0.75);
    }
  }
  // 后方商务天际线、中部住宅和前沿低层商业保持清晰层次。
  for (const x of [-106, -57, 0, 56, 105])
    for (const z of [-82, -55, -38]) {
      if (x === -106 && z > -70) continue;
      const h = z === -82 ? 18 + ((x + 120) % 21) : 13 + ((x + 135) % 17);
      building(x, z, z === -82 ? 15 : 18, 11, h, x < -50 ? 1 : 0);
    }
  for (const x of [-107, -58, 55, 105])
    for (const z of [-7, 8])
      building(x, z, 15, 10, 9 + ((x + 110) % 12), x < 0 ? 2 : 1);
  for (const x of [-108, -57, 2, 56, 106])
    for (const dx of [-8, 8])
      building(x + dx, 89, 10, 10, 4 + ((x + 112) % 4), 2);
  for (const x of [-58, -108])
    for (const z of [40, 56]) building(x, z, 16, 10, 7, 1);
  // 医疗区、双站车库和绿地集结区。
  building(59, 46, 27, 20, 11, 1);
  box(red, 59, 12, 46, 7, 0.3, 1.7);
  box(red, 59, 12.02, 46, 1.7, 0.3, 7);
  box(red, 59, 8, 56.1, 4, 0.8, 0.15);
  box(red, 59, 8, 56.2, 0.8, 4, 0.15);
  for (const [x, z, facing] of [
    [-105, -47, 1],
    [99, 49, -1],
  ]) {
    box(concrete, x, 3, z, 25, 6, 17);
    box(red, x, 6.3, z, 26, 0.5, 18);
    for (const dx of [-8, 0, 8])
      box(dark, x + dx, 2.2, z + facing * 8.55, 5.5, 4.2, 0.1);
    box(warmWindow, x, 5, z + facing * 8.65, 23, 0.32, 0.1);
  }
  box(lawn, -2, 0.18, 48, 44, 0.12, 33);
  box(paving, -8, 0.3, 46, 28, 0.12, 24);
  for (let x = -19; x < 16; x += 8) {
    box(roadPaint, x, 0.38, 60, 5, 0.02, 0.1);
    box(dark, x, 0.7, 64, 4, 0.55, 1.1);
  }
  for (const x of [-18, -8, 2]) {
    box(concrete, x, 1.1, 35, 6, 1.7, 4);
    box(glass, x, 2, 35, 6.5, 0.25, 4.5);
  }
  // 树阵、路灯与停车车辆均合批。
  const trunk = metal(0x66534a, 0.95),
    leaf = metal(0x427564, 0.95);
  for (let i = 0; i < 100; i++) {
    const x = -117 + (i % 20) * 12;
    const z = [-87, -64, 17, 65, 100][Math.floor(i / 20)];
    if ([-82, -30, 30, 82].some((road) => Math.abs(road - x) < 7)) continue;
    box(trunk, x, 1.2, z, 0.45, 2.4, 0.45);
    box(leaf, x, 3.1, z, 2.5, 2.6, 2.5);
  }
  for (let x = -112; x < 120; x += 24)
    for (const z of [-30, 30]) {
      box(dark, x, 2.5, z, 0.16, 5, 0.16);
      box(warmWindow, x, 5, z, 1.2, 0.15, 0.4);
    }
  for (let i = 0; i < 28; i++) {
    const x = -114 + (i % 14) * 17,
      z = i < 14 ? -75 : 75;
    box(i % 3 ? glass : concrete, x, 0.8, z, 3.7, 1.2, 1.6);
    box(dark, x, 1.5, z, 2, 0.5, 1.5);
  }
  city.finish();

  const tower = new T.Group();
  group.add(tower);
  const upper = new T.Group(),
    shell = new T.Group();
  tower.add(upper, shell);
  const towerBatches = new Map<T.Group, ReturnType<typeof cityBlocks>>();
  function towerBox(
    parent: T.Group,
    w: number,
    h: number,
    d: number,
    material: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    let batch = towerBatches.get(parent);
    if (!batch) {
      batch = cityBlocks(parent);
      towerBatches.set(parent, batch);
    }
    batch.box(material, x, y, z, w, h, d);
  }
  const core = metal(0x657b88),
    slab = metal(0xadb9b9);
  // 十二层综合体，以第六层作为剖切与救援目标。
  for (let floor = 0; floor < 12; floor++) {
    const layer = floor >= incidentFloor ? upper : tower;
    const y = floor * floorHeight + 0.6;
    towerBox(layer, 22, 0.25, 18, slab, 0, y);
    for (const x of [-10.5, 10.5])
      for (const z of [-8.5, 8.5])
        towerBox(layer, 0.35, floorHeight, 0.35, core, x, y + 1.4, z);
    towerBox(layer, 4.2, floorHeight, 5, core, -6, y + 1.4, -5);
    for (const x of [-2, 4, 8]) {
      towerBox(layer, 2.5, 0.75, 1.4, dark, x, y + 0.55, 0);
      towerBox(layer, 2.5, 0.75, 1.4, dark, x, y + 0.55, 5);
    }
    for (const z of [-9.05, 9.05]) {
      towerBox(shell, 21.5, 2.45, 0.1, glass, 0, y + 1.4, z);
      towerBox(shell, 22, 0.15, 0.16, coolWindow, 0, y + 2.65, z);
      for (let x = -10; x <= 10; x += 2)
        towerBox(shell, 0.09, 2.6, 0.13, slab, x, y + 1.4, z);
    }
    for (const x of [-11.05, 11.05])
      towerBox(shell, 0.1, 2.6, 18, glass, x, y + 1.4);
  }
  towerBox(upper, 23, 0.7, 19, slab, 0, 34.2);
  towerBox(upper, 8, 2, 6, core, -4, 35.4, -3);
  towerBox(tower, 28, 0.35, 23, core, 0, 0.3);
  towerBatches.forEach((batch) => batch.finish());
  const hazardMaterial = new T.MeshBasicMaterial({
    color: 0xff742b,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const hazard = block(tower, 22.2, 0.05, 18.2, hazardMaterial, 0, 14.92);
  const searchedFloors = Array.from({ length: 12 }, (_, i) =>
    block(
      i >= incidentFloor ? upper : tower,
      3.8,
      0.12,
      0.12,
      glow(0x7ee9b2, 0.6),
      -6,
      i * floorHeight + 2,
      -2.35,
    ),
  );
  const flameUpdate = flameSheets(group);
  const fireUpdate = incidentPlume(group, false),
    smokeUpdate = incidentPlume(group, true);
  const firelight = new T.PointLight(0xff7025, 0, 48, 1.4);
  firelight.position.set(3, 18, 12);
  group.add(firelight);
  const perimeter = new T.Group();
  group.add(perimeter);
  const cordonMaterial = glow(0xff9b52, 0.6);
  for (const z of [-16, 17])
    block(perimeter, 38, 0.15, 0.15, cordonMaterial, 0, 1.1, z);
  for (const x of [-19, 19])
    block(perimeter, 0.15, 0.15, 33, cordonMaterial, x, 1.1, 0.5);
  for (const x of [-19, 19])
    for (const z of [-16, 17])
      block(perimeter, 0.25, 1.2, 0.25, red, x, 0.6, z);
  for (const x of [-27, 28])
    for (const z of [18, 30]) {
      block(perimeter, 4.5, 0.5, 0.3, roadPaint, x, 1, z);
      for (const dx of [-1.5, 1.5])
        block(perimeter, 0.15, 1, 0.5, red, x + dx, 0.5, z);
    }

  const vehicles = (["engine", "ladder", "support", "medical"] as const).map(
    (kind) => {
      const vehicle = responseVehicle(kind);
      group.add(vehicle.group);
      return vehicle;
    },
  );
  const tracks = new T.Group();
  group.add(tracks);
  responseRoutes.forEach((points, i) => {
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints(
        points.map((p) => p.clone().setY(0.28)),
      ),
      new T.LineDashedMaterial({
        color: i === 3 ? 0x8de6c3 : 0xffb17b,
        dashSize: 2,
        gapSize: 1,
      }),
    );
    line.computeLineDistances();
    tracks.add(line);
  });
  const hoseGroup = new T.Group();
  group.add(hoseGroup);
  const hose = metal(0xe4bd79, 0.95);
  for (const [x, end] of [
    [-21, -12],
    [23, 16],
  ]) {
    mesh(group, new T.CylinderGeometry(0.35, 0.45, 1.3, 12), red, x, 0.8, 14);
    block(group, 1.2, 0.25, 0.3, red, x, 1.1, 14);
    pipe(
      hoseGroup,
      [
        new T.Vector3(x, 0.35, 14),
        new T.Vector3(x - 2, 0.35, 20),
        new T.Vector3(end, 0.35, 24),
      ],
      0.18,
      hose,
    );
  }
  const waterA = waterArc(
    group,
    new T.Vector3(-12, 2.7, 24),
    new T.Vector3(0, 16.3, 9.5),
    10,
  );
  const waterB = waterArc(
    group,
    new T.Vector3(18, 0.65, 0)
      .applyEuler(new T.Euler(0, -0.83, 0.72))
      .add(new T.Vector3(-1.5, 2.4, 0))
      .applyAxisAngle(new T.Vector3(0, 1, 0), -Math.PI)
      .add(responseRoutes[1][responseRoutes[1].length - 1]),
    new T.Vector3(4, 16, 9.3),
    2,
  );
  const evacPoints = [
    new T.Vector3(-11, 0.9, 12),
    new T.Vector3(-17, 0.9, 19),
    new T.Vector3(-17, 0.9, 33),
    new T.Vector3(-8, 0.9, 45),
  ];
  const evacuationRoute = new T.Line(
    new T.BufferGeometry().setFromPoints(evacPoints),
    new T.LineDashedMaterial({ color: 0x8bf0c1, dashSize: 1.3, gapSize: 0.7 }),
  );
  evacuationRoute.computeLineDistances();
  group.add(evacuationRoute);
  const people = new T.InstancedMesh(
    new T.CapsuleGeometry(0.23, 0.65, 3, 5),
    metal(0x83c9af, 0.8),
    180,
  );
  // 人群会从楼前移动至广场，不能沿用首帧实例包围球裁剪。
  people.frustumCulled = false;
  const rescuers = new T.InstancedMesh(
    new T.CapsuleGeometry(0.3, 0.8, 3, 6),
    glow(0xf4be57, 0.2),
    12,
  );
  group.add(people, rescuers);
  const dummy = new T.Object3D();
  const drone = new T.Group();
  group.add(drone);
  block(drone, 1.4, 0.3, 1.4, concrete);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const rotor = mesh(
        drone,
        new T.CylinderGeometry(0.7, 0.7, 0.04, 16),
        dark,
        x,
        0.2,
        z,
      );
      rotor.material = dark;
    }
  block(drone, 0.3, 0.2, 0.3, glow(0xff633e, 2), 0, -0.3, 0);

  return {
    group,
    focus: new T.Vector3(0, 5, 0),
    anchors: [
      {
        id: "hotspot",
        label: "01 / COMPLEX · LEVEL 06",
        labelZh: "01 / 综合体 · 六层火场",
        position: new T.Vector3(0, 35, 0),
      },
      {
        id: "response",
        label: "02 / FIREGROUND",
        labelZh: "02 / 供水与举高救援",
        position: new T.Vector3(14, 4, 24),
      },
      {
        id: "assembly",
        label: "03 / ASSEMBLY · 180",
        labelZh: "03 / 疏散广场 · 180人",
        position: new T.Vector3(-8, 4, 48),
      },
      {
        id: "hospital",
        label: "04 / MEDICAL SUPPORT",
        labelZh: "04 / 医疗保障",
        position: new T.Vector3(59, 15, 46),
      },
      {
        id: "station-a",
        label: "A / WEST STATION",
        labelZh: "A / 西侧消防站",
        position: new T.Vector3(-105, 8, -47),
      },
      {
        id: "station-b",
        label: "B / EAST STATION",
        labelZh: "B / 东侧消防站",
        position: new T.Vector3(99, 8, 49),
      },
    ],
    update(s) {
      const state = fireDeployment(s.phase, s.progress);
      const cutaway = s.cutaway ?? false;
      shell.visible = upper.visible = !cutaway;
      hazard.visible = state.firePower > 0;
      searchedFloors.forEach((mark, i) => {
        mark.visible = i < state.searched;
      });
      hazardMaterial.opacity = 0.25 + Math.sin(s.time * 3) * 0.08;
      fireUpdate(s.time, state.firePower, s.budget);
      flameUpdate(s.time, state.firePower);
      smokeUpdate(s.time, state.smokePower, s.budget);
      firelight.intensity = state.firePower * (70 + Math.sin(s.time * 13) * 10);
      perimeter.visible = state.cordon;
      tracks.visible = state.active;
      hoseGroup.visible = state.engaged;
      waterA(s.time, state.waterLines >= 1);
      waterB(s.time, state.waterLines >= 2);
      vehicles.forEach((vehicle, i) => {
        const pose = routePose(responseRoutes[i], state.travel[i]);
        vehicle.group.position.copy(pose.position);
        vehicle.group.rotation.y = -Math.atan2(
          pose.direction.z,
          pose.direction.x,
        );
        vehicle.beaconMaterial.emissiveIntensity = state.engaged
          ? 1 + (Math.sin(s.time * 12 + i) > 0 ? 3 : 0)
          : 0.2;
      });
      // 举高车停在东侧车道，梯架向西北方向伸展至六层窗口。
      vehicles[1].boom.rotation.set(
        0,
        -0.83 * state.ladder,
        0.72 * state.ladder,
      );
      vehicles[1].boom.scale.x = 0.24 + 0.76 * state.ladder;
      people.visible = state.engaged;
      for (let i = 0; i < 180; i++) {
        if (i < state.evacuated) {
          dummy.position.set(
            -18 + (i % 15) * 1.15,
            1.1,
            43 + Math.floor(i / 15) * 0.85,
          );
        } else {
          const t = state.active
            ? Math.max(
                0,
                Math.min(
                  0.98,
                  (((s.progress - 0.16) / 0.78) * 180 - i + 12) / 12,
                ),
              )
            : 0;
          dummy.position.copy(routePose(evacPoints, t).position);
          dummy.position.x += (i % 3) * 0.6;
        }
        dummy.scale.setScalar(i >= state.evacuated + 12 ? 0 : 1);
        dummy.updateMatrix();
        people.setMatrixAt(i, dummy.matrix);
      }
      people.instanceMatrix.needsUpdate = true;
      rescuers.visible = state.arrived > 0;
      for (let i = 0; i < 12; i++) {
        dummy.position.set(
          -10 + (i % 4) * 1.1,
          1.2,
          18 + Math.floor(i / 4) * 1.2,
        );
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        rescuers.setMatrixAt(i, dummy.matrix);
      }
      rescuers.instanceMatrix.needsUpdate = true;
      evacuationRoute.visible = state.engaged;
      drone.visible = state.cordon;
      drone.position.set(
        22 + Math.cos(s.time * 0.3) * 5,
        39,
        Math.sin(s.time * 0.3) * 9,
      );
      drone.rotation.y = s.time * 0.3;
    },
  };
}
