import * as T from "three";
import { metal, glow, block, mesh, pipe, ring } from "./primitives";
import type { StoryWorld } from "./primitives";
import { waterDispatch } from "../waterDispatch";
import { waterCityTerrain, cityWaterGeometry } from "./waterCityLayout";
import {
  cityWaterMaterial,
  cityRain,
  dischargeJet,
  waterDisturbance,
} from "./waterCityEffects";

export function floodWorld(): StoryWorld {
  const group = new T.Group();
  mesh(
    group,
    waterCityTerrain(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
  );
  const concrete = metal(0x9aaeb0, 0.86),
    asphalt = metal(0x344751, 0.96),
    grass = metal(0x476f57, 0.95),
    steel = metal(0x506e7d, 0.45),
    pale = metal(0xb8c7c5, 0.8),
    glass = metal(0x356777, 0.3);
  const cyan = glow(0x73d9e4, 0.55),
    windows = glow(0xc2e0df, 0.32),
    amber = glow(0xffb55a, 0.65);
  const batches = new Map<T.Material, T.Matrix4[]>(),
    dummy = new T.Object3D();
  function box(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const items = batches.get(mat) ?? [];
    items.push(dummy.matrix.clone());
    batches.set(mat, items);
  }
  // 垂直边缘与堤岸围合各水域，保留泵闸口及内河连接。
  box(steel, 0, -2.1, 0, 280, 1, 240);
  for (const z of [-120, 120]) box(concrete, 0, 1.5, z, 280, 7, 0.5);
  for (const x of [-140, 140]) box(concrete, x, 1.5, 0, 0.5, 7, 240);
  for (const [z, d] of [
    [-70, 100],
    [58, 124],
  ])
    box(concrete, 47, 5.5, z, 2, 2.4, d);
  box(concrete, 105, 5.6, 0, 2, 2.2, 240);
  for (const z of [-21, -3]) box(concrete, -33, 3, z, 160, 5, 1);
  // 主干道、两岸步道与跨内河桥。
  for (const z of [-91, 87]) box(asphalt, -30, 5.32, z, 210, 0.22, 9);
  for (const x of [-128, -38, 32, 122]) box(asphalt, x, 5.34, 0, 8, 0.25, 232);
  for (const x of [-38, 32]) {
    box(concrete, x, 6, -12, 10, 1, 22);
    box(asphalt, x, 6.56, -12, 8, 0.12, 22);
    for (const dx of [-4.7, 4.7]) box(pale, x + dx, 7, -12, 0.18, 1.4, 23);
  }
  for (const z of [-91, 87])
    for (let x = -131; x < 42; x += 7) box(pale, x, 5.47, z, 3, 0.02, 0.15);
  for (const x of [-38, 32, 122])
    for (let z = -113; z < 119; z += 7)
      if (z < -26 || z > 4) box(pale, x, 5.49, z, 0.15, 0.02, 3);
  // 外江跨桥与斜拉索构成水域地标。
  box(asphalt, 76, 10.5, 86, 56, 1.2, 10);
  for (let i = 0; i < 16; i++) {
    const y = 5.4 + ((i + 0.5) / 16) * 5.7;
    box(asphalt, 32.5 + i, y - 0.2, 86, 1.02, 0.4, 10);
    box(asphalt, 121.5 - i * 1.125, y - 0.2, 86, 1.15, 0.4, 10);
  }
  for (const x of [57, 96]) {
    for (const z of [81, 91]) {
      box(concrete, x, 13, z, 1.5, 26, 1.5);
      for (const dx of [-8, -5, -2, 2, 5, 8]) {
        const curve = new T.LineCurve3(
          new T.Vector3(x, 24, z),
          new T.Vector3(x + dx, 11, z),
        );
        mesh(group, new T.TubeGeometry(curve, 1, 0.075, 5, false), pale);
      }
    }
    box(concrete, x, 24, 86, 2, 0.6, 12);
  }
  function building(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    mat: T.Material,
  ) {
    box(mat, x, 5.2 + h / 2, z, w, h, d);
    box(pale, x, 5.5 + h, z, w + 0.7, 0.6, d + 0.7);
    box(steel, x, 6.4 + h, z, w * 0.45, 1.1, d * 0.4);
    for (let y = 7; y < 5 + h; y += 2.8) {
      for (let dx = -w / 2 + 1.4; dx < w / 2; dx += 2.7)
        for (const dz of [-d / 2 - 0.04, d / 2 + 0.04])
          box(windows, x + dx, y, z + dz, 1.25, 1.35, 0.08);
      for (const dx of [-w / 2 - 0.04, w / 2 + 0.04])
        box(cyan, x + dx, y, z, 0.07, 0.35, d * 0.8);
    }
  }
  for (const [x, z, w, d, h] of [
    [-12, -64, 20, 18, 26],
    [8, -67, 14, 18, 38],
    [-14, -34, 18, 16, 18],
    [-58, -95, 18, 12, 12],
    [-94, -99, 19, 12, 9],
    [-15, 15, 20, 14, 14],
    [-12, 38, 16, 14, 20],
    [4, 16, 12, 14, 25],
    [-15, 105, 18, 12, 10],
    [15, 105, 14, 12, 13],
  ])
    building(x, z, w, d, h, glass);
  for (const z of [-84, -53, -24, 8, 38, 108])
    building(123, z, 21, 18, 9, z < 0 ? concrete : steel);
  for (let i = 0; i < 6; i++)
    box(
      i % 2 ? steel : concrete,
      118 + (i % 2) * 11,
      6.7,
      -105 + Math.floor(i / 2) * 5,
      9,
      3,
      3,
    );
  // 调蓄湖岸线以低矮植被勾勒，不复制盆地模型。
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2,
      x = -87 + Math.cos(a) * 34,
      z = -47 + Math.sin(a) * 33;
    if (z > -24) continue;
    box(grass, x, 6.9, z, 2.8, 3.2, 2.8);
    box(steel, x, 5.9, z, 0.35, 1.5, 0.35);
  }
  for (let i = 0; i < 55; i++) {
    const x = -127 + (i % 11) * 14,
      z = [-85, 8, 81, 99, 116][Math.floor(i / 11)];
    if ((x > 7 && x < 40) || (x < -43 && x > -105 && z > 20 && z < 75))
      continue;
    box(grass, x, 7, z, 2.5, 3.2, 2.5);
    box(steel, x, 5.8, z, 0.3, 1.5, 0.3);
  }
  // 下沉公园保留台阶、步道与分洪口，蓄水后仍能辨识范围。
  for (let i = 0; i < 4; i++) {
    box(concrete, -72, 2.7 + i * 0.65, 74 + i * 0.95, 62, 0.65, 1);
    box(concrete, -102 - i * 0.75, 2.7 + i * 0.65, 49, 1, 0.65, 48);
  }
  for (const x of [-93, -80, -67, -54])
    for (const z of [36, 51, 66]) box(grass, x, 2.5, z, 10, 0.3, 10);
  box(concrete, -72, 5.1, 23, 18, 0.6, 3);
  const diversionGate = block(group, 12, 3, 0.35, steel, -72, 2.6, 24);
  for (const x of [-80, -64]) box(concrete, x, 5, 24, 0.6, 7, 0.8);
  box(cyan, -72, 8.6, 24, 17, 0.25, 0.6);
  // 低洼通道与高架路面分离，局部积水只覆盖下沉路段。
  for (let i = 0; i < 45; i++) {
    const z = 32 + i,
      y = 2.5 + Math.max(0, Math.abs(z - 54.5) - 12) * 0.23;
    box(asphalt, 17, y + 0.08, z, 12, 0.14, 1);
    box(pale, 17, y + 0.17, z, 0.12, 0.03, 0.45);
  }
  for (const x of [9, 25]) box(concrete, x, 4, 54.5, 0.7, 3.5, 45);
  box(concrete, 17, 7.4, 54, 25, 0.8, 9);
  box(asphalt, 17, 7.85, 54, 25, 0.1, 7);
  for (const x of [5, 29]) box(concrete, x, 6, 54, 1, 3, 8);
  box(concrete, -17, 5.5, 69, 28, 0.5, 22);
  for (const x of [-24, -14]) {
    box(pale, x, 6.4, 62, 7, 1.5, 5);
    box(cyan, x, 7.3, 62, 7.5, 0.3, 5.5);
  }
  // 关闸防倒灌，闸板高度由同一闭合比例驱动。
  for (const z of [-20, -12, -4]) box(concrete, 46, 6, z, 2, 12, 1);
  box(concrete, 46, 12, -12, 3, 1, 18);
  const gates = [-16, -8].map((z) =>
    block(group, 0.6, 6, 6.7, steel, 46, 11, z),
  );
  for (const z of [-16, -8]) {
    box(amber, 46, 12.8, z, 2, 0.8, 2);
    box(pale, 46, 10, z, 0.18, 6, 0.18);
  }
  // 三套可辨识的泵组、集水前池与出水管。
  const rotors: T.Group[] = [],
    jets: ReturnType<typeof dischargeJet>[] = [];
  for (let i = 0; i < 3; i++) {
    const z = -53 + i * 9;
    box(concrete, 36, 5.6, z, 17, 0.7, 7);
    const rotor = new T.Group();
    rotor.position.set(36, 7, z);
    group.add(rotor);
    const housing = mesh(
      group,
      new T.CylinderGeometry(2, 2, 4.4, 24),
      steel,
      36,
      7,
      z,
    );
    housing.rotation.z = Math.PI / 2;
    for (let k = 0; k < 6; k++) {
      const blade = block(
        rotor,
        0.25,
        1.8,
        0.6,
        cyan,
        2.3,
        Math.cos((k * Math.PI) / 3) * 0.8,
        Math.sin((k * Math.PI) / 3) * 0.8,
      );
      blade.rotation.x = (k * Math.PI) / 3;
    }
    ring(group, 2.05, pale, 38.3, 7, z, 0.15).rotation.set(0, Math.PI / 2, 0);
    pipe(
      group,
      [
        new T.Vector3(22, 2, z),
        new T.Vector3(25, 6.2, z),
        new T.Vector3(36, 6.2, z),
        new T.Vector3(51, 6.2, z),
      ],
      0.7,
      steel,
    );
    jets.push(dischargeJet(group, 51, z));
    rotors.push(rotor);
  }
  for (const x of [20, 29]) box(concrete, x, 3, -42, 0.5, 5, 42);
  box(asphalt, 0, 5.34, 80, 62, 0.2, 6);
  building(18, -78, 18, 12, 6, concrete);
  for (const [x, z] of [
    [-59, -18],
    [42, -2],
    [22, 73],
  ]) {
    box(pale, x, 6, z, 0.25, 5, 0.25);
    box(steel, x, 8, z, 1.5, 1, 1);
    for (let i = 0; i < 10; i++)
      box(i > 6 ? amber : cyan, x + 0.4, 1 + i * 0.55, z, 0.7, 0.07, 0.13);
  }
  box(concrete, -27, 5.38, 47, 3, 0.2, 46);
  box(concrete, -5, 5.38, 24, 42, 0.2, 3);
  for (const [material, matrices] of batches) {
    const m = new T.InstancedMesh(
      new T.BoxGeometry(),
      material,
      matrices.length,
    );
    matrices.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  const inner = cityWaterMaterial(0x12687a),
    outer = cityWaterMaterial(0x12687a),
    stored = cityWaterMaterial(0x297e76),
    ponded = cityWaterMaterial(0x2b8995);
  inner.name = "water-city-inner";
  outer.name = "water-city-outer";
  for (const bounds of [
    [-119, 48, -20, -4],
    [-119, -55, -79, -20],
    [-79, -65, -4, 25],
    [20, 29, -63, -20],
  ])
    mesh(
      group,
      cityWaterGeometry(...(bounds as [number, number, number, number])),
      inner,
    );
  mesh(group, cityWaterGeometry(48, 104, -120, 120), outer);
  const parkWater = mesh(group, cityWaterGeometry(-102, -42, 24, 74), stored);
  const streetWater = mesh(group, cityWaterGeometry(9.5, 24.5, 32, 77), ponded);
  const rain = cityRain(group);
  const gateRipples = waterDisturbance(group, 54, -12, 5);
  const parkRipples = waterDisturbance(group, -72, 29, 5);
  const runoff = new T.Group();
  group.add(runoff);
  for (const x of [-26, 20])
    pipe(
      runoff,
      [
        new T.Vector3(x, 5.5, -25),
        new T.Vector3(x, 4, -22),
        new T.Vector3(x, 2.5, -17),
      ],
      0.24,
      cyan,
    );
  const barriers = new T.Group();
  group.add(barriers);
  for (const z of [31, 78]) {
    block(barriers, 15, 0.4, 0.35, amber, 17, 6, z);
    for (const x of [11, 23]) block(barriers, 0.3, 1.3, 0.8, steel, x, 5.6, z);
  }
  const truck = new T.Group();
  group.add(truck);
  block(truck, 5, 1.8, 2.5, metal(0xe0a84b), 0, 1.5);
  block(truck, 1.5, 1.2, 2.4, concrete, 2, 2);
  block(truck, 0.1, 0.65, 1.9, glass, 2.8, 2.2);
  block(truck, 1, 0.18, 1.4, cyan, 2, 2.75);
  for (const x of [-1.6, 1.8])
    for (const z of [-1.25, 1.25]) {
      const wheel = mesh(
        truck,
        new T.CylinderGeometry(0.55, 0.55, 0.35, 12),
        asphalt,
        x,
        0.55,
        z,
      );
      wheel.rotation.x = Math.PI / 2;
    }
  const mobileHose = new T.Group();
  group.add(mobileHose);
  pipe(
    mobileHose,
    [
      new T.Vector3(17, 3, 68),
      new T.Vector3(23, 5.5, 75),
      new T.Vector3(27, 5.6, 80),
      new T.Vector3(31, 5.6, 11),
      new T.Vector3(30, 2.5, -8),
    ],
    0.3,
    glow(0x83dbd3, 0.45),
  );
  const mobilePulse = mesh(group, new T.SphereGeometry(0.65, 10, 8), cyan);
  const people = new T.InstancedMesh(
    new T.CapsuleGeometry(0.24, 0.65, 3, 5),
    metal(0xe6c484, 0.8),
    60,
  );
  people.frustumCulled = false;
  group.add(people);
  const evacuationPath = new T.CatmullRomCurve3([
    new T.Vector3(17, 6.2, 28),
    new T.Vector3(-24, 6.2, 24),
    new T.Vector3(-27, 6.2, 51),
    new T.Vector3(-24, 6.2, 70),
  ]);
  const boat = new T.Group();
  group.add(boat);
  block(boat, 10, 1, 3.4, steel, 0, 0.7);
  block(boat, 4, 1.8, 2.8, pale, -1, 2);
  block(boat, 0.1, 0.8, 2.3, glass, 1.1, 2.2);
  block(boat, 5, 0.25, 3.1, amber, -1, 3);
  const wake = block(
    boat,
    8,
    0.03,
    4,
    new T.MeshBasicMaterial({
      color: 0xafd9dc,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
    -8,
    0.03,
  );
  const flowDots = new T.InstancedMesh(
    new T.SphereGeometry(0.4, 8, 5),
    cyan,
    36,
  );
  flowDots.frustumCulled = false;
  group.add(flowDots);
  let waveTime = 0;
  return {
    group,
    focus: new T.Vector3(-8, 3, 0),
    anchors: [
      {
        id: "reservoir",
        label: "01 / LAKE & INNER CANAL",
        labelZh: "01 / 调蓄湖与城市内河",
        position: new T.Vector3(-85, 7, -43),
      },
      {
        id: "gate",
        label: "02 / BACKFLOW GATE",
        labelZh: "02 / 外江防倒灌闸",
        position: new T.Vector3(46, 14, -12),
      },
      {
        id: "pump",
        label: "03 / DRAINAGE STATION",
        labelZh: "03 / 三泵强排枢纽",
        position: new T.Vector3(35, 12, -45),
      },
      {
        id: "retention",
        label: "04 / STORAGE PARK",
        labelZh: "04 / 下沉调蓄公园",
        position: new T.Vector3(-72, 6, 50),
      },
      {
        id: "underpass",
        label: "05 / LOW-LYING PASSAGE",
        labelZh: "05 / 低洼通道与移动排水",
        position: new T.Vector3(17, 10, 54),
      },
      {
        id: "assembly",
        label: "06 / SAFE ASSEMBLY",
        labelZh: "06 / 安置与物资点",
        position: new T.Vector3(-20, 9, 69),
      },
    ],
    update(s) {
      const d = waterDispatch(s.phase, s.progress, s.waterPlan ?? "balanced");
      waveTime += s.delta * Math.max(0, Math.min(4, s.waveSpeed ?? 2));
      for (const material of [inner, outer, stored, ponded])
        material.uniforms.time.value = waveTime;
      inner.uniforms.level.value = s.value;
      inner.uniforms.flow.value = outer.uniforms.flow.value = d.active ? 1 : 0;
      outer.uniforms.level.value = d.outerLevel;
      stored.uniforms.level.value = 2.3 + d.storage;
      parkWater.visible = d.storage > 0.03;
      ponded.uniforms.level.value = 2.65 + d.depth;
      streetWater.visible = d.depth > 0.01;
      gates.forEach((g) => (g.position.y = 11 - 7.5 * d.gateClosure));
      diversionGate.position.y = d.diversion ? 6 : 2.6;
      gateRipples(s.time, s.started && d.gateClosure < 0.95, d.outerLevel);
      parkRipples(s.time, d.diversion, 2.3 + d.storage);
      rotors.forEach((r, i) => {
        if (i < d.pumps) r.rotation.x += s.delta * 7;
        jets[i](s.time, i < d.pumps, d.outerLevel);
      });
      rain(s.time, s.started && !d.recovered ? 1 : 0, s.budget);
      runoff.visible = s.started && !d.recovered;
      barriers.visible = d.roadClosed;
      truck.position.set(-25 + d.mobileProgress * 52, 5.45, 80);
      mobileHose.visible = d.mobileRunning;
      mobilePulse.visible = d.mobileRunning;
      mobilePulse.position.set(30, s.value + 0.4, -8);
      mobilePulse.scale.setScalar(0.7 + Math.sin(s.time * 8) * 0.2);
      boat.position.set(80, d.outerLevel, 5 + Math.sin(s.time * 0.025) * 63);
      boat.rotation.y =
        Math.cos(s.time * 0.025) >= 0 ? -Math.PI / 2 : Math.PI / 2;
      wake.visible = true;
      people.visible = d.active || d.recovered;
      for (let i = 0; i < 60; i++) {
        if (i < d.transferred)
          dummy.position.set(
            -28 + (i % 10) * 1.1,
            6.25,
            70 + Math.floor(i / 10) * 1.05,
          );
        else {
          const t = Math.max(
            0,
            Math.min(0.99, (((s.progress - 0.12) / 0.72) * 60 - i + 8) / 8),
          );
          dummy.position.copy(evacuationPath.getPoint(t));
          dummy.position.x += (i % 2) * 0.5;
        }
        dummy.scale.setScalar(i < d.transferred + 8 ? 1 : 0);
        dummy.updateMatrix();
        people.setMatrixAt(i, dummy.matrix);
      }
      people.instanceMatrix.needsUpdate = true;
      flowDots.visible = d.diversion;
      for (let i = 0; i < 36; i++) {
        dummy.position.set(
          -72 + Math.sin(i * 2.3) * 3,
          Math.max(1.5, s.value) + 0.1,
          -2 + ((i / 36 + s.time * 0.14) % 1) * 28,
        );
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        flowDots.setMatrixAt(i, dummy.matrix);
      }
      flowDots.instanceMatrix.needsUpdate = true;
    },
  };
}
