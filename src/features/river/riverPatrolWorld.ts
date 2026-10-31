import { riverNoise } from "./riverShaders";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  riverBed,
  riverCenter,
  riverWidth,
  bridgeZ,
  pierX,
} from "./riverModel";
import { patrolPoints, type PatrolId } from "./riverPatrol";
export function buildPatrolWorld(scene: T.Scene) {
  const staticRoot = new T.Group(),
    repairs = new T.Group(),
    debris = new T.Group();
  staticRoot.name = "river-patrol-infrastructure";
  repairs.name = "river-bank-repair";
  debris.name = "river-floating-debris";
  scene.add(staticRoot, repairs, debris);
  const concrete = new T.MeshStandardMaterial({
    color: "#a3a99e",
    roughness: 0.9,
  });
  const dark = new T.MeshStandardMaterial({
    color: "#25424b",
    metalness: 0.6,
    roughness: 0.4,
  });
  const orange = new T.MeshStandardMaterial({
    color: "#f4aa46",
    roughness: 0.55,
  });
  const stone = new T.MeshStandardMaterial({ color: "#747c74", roughness: 1 });
  const white = new T.MeshStandardMaterial({
    color: "#d4e3da",
    roughness: 0.65,
  });
  const solar = new T.MeshStandardMaterial({
    color: "#163e62",
    metalness: 0.45,
    roughness: 0.3,
  });
  const add = (
    root: T.Group,
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const box = (
    root: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material,
  ) => add(root, new T.BoxGeometry(w, h, d), m, x, y, z);
  const pole = (
    root: T.Group,
    x: number,
    y: number,
    z: number,
    h: number,
    r = 0.12,
    m: T.Material = dark,
  ) => add(root, new T.CylinderGeometry(r, r, h, 8), m, x, y + h / 2, z);
  // 沿真实场景河岸取高，步道和护岸贴合弯曲河道。
  for (let z = 75; z < 280; z += 4) {
    const x = riverCenter(z) + riverWidth(z) + 18,
      y = riverBed(x, z) + 0.25;
    box(staticRoot, x, y, z, 4, 0.5, 4.3, concrete);
    for (const side of [-1, 1]) {
      pole(staticRoot, x + side * 1.85, y, z, 1.3, 0.065);
      box(staticRoot, x + side * 1.85, y + 1.25, z, 0.08, 0.08, 4.5, dark);
    }
    for (let j = 0; j < 3; j++) {
      const sx = riverCenter(z) + riverWidth(z) + 4 + j * 4,
        sy = riverBed(sx, z) + 0.2;
      const root = z >= 204 && z <= 224 ? repairs : staticRoot;
      const mesh = box(root, sx, sy, z, 4.3, 0.6, 4.2, stone);
      mesh.rotation.z = 0.35;
    }
  }
  for (let i = 0; i < 22; i++) {
    const z = 206 + (i % 6) * 3,
      x = riverCenter(z) + riverWidth(z) + 2 + Math.sin(i * 3.1) * 4;
    const rock = add(
      staticRoot,
      new T.DodecahedronGeometry(0.8 + (i % 3) * 0.3),
      stone,
      x,
      riverBed(x, z) + 0.6,
      z,
    );
    rock.rotation.set(i * 0.3, i * 0.7, 0);
  }
  // 破损区警示柱和警戒索明确岸线检查范围。
  for (const bz of [202, 226]) {
    const bx = riverCenter(bz) + riverWidth(bz) + 15,
      by = riverBed(bx, bz) + 0.5;
    pole(staticRoot, bx, by, bz, 1.6, 0.16, orange);
    box(staticRoot, bx, by + 1.1, bz, 0.35, 0.18, 0.36, dark);
  }
  // 排口翼墙、管道、栅栏与分层出流。
  const z = 100,
    c = riverCenter(z),
    w = riverWidth(z),
    x = c + w - 3;
  const pipe = add(
    staticRoot,
    new T.CylinderGeometry(2.2, 2.2, 12, 24, 1, true),
    concrete,
    x + 5,
    1,
    z,
  );
  pipe.rotation.z = Math.PI / 2;
  box(staticRoot, x + 7, 2.2, z, 4, 6, 9, concrete);
  for (const dz of [-4.4, 4.4])
    box(staticRoot, x + 2, 1, z + dz, 12, 4, 0.65, concrete);
  for (let dz = -1.8; dz <= 1.8; dz += 0.45)
    box(staticRoot, x - 0.95, 1, z + dz, 0.16, 3.8, 0.08, dark);
  const discharge = new T.Group();
  discharge.name = "river-outfall-discharge";
  scene.add(discharge);
  const dischargeTime = { value: 0 };
  const flowMaterial = new T.MeshStandardMaterial({
    color: "#83b1aa",
    transparent: true,
    opacity: 0.35,
    roughness: 0.25,
    depthWrite: false,
    side: T.DoubleSide,
  });
  flowMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uDischargeTime = dischargeTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vDischargeUv;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvDischargeUv=uv;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec2 vDischargeUv;uniform float uDischargeTime;\n${riverNoise}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      float edge=smoothstep(0.,.18,vDischargeUv.y)*(1.-smoothstep(.82,1.,vDischargeUv.y));
      float flowNoise=noise21(vec2(vDischargeUv.x*13.-uDischargeTime*1.5,vDischargeUv.y*8.));
      diffuseColor.a*=edge*smoothstep(0.,.35,vDischargeUv.x)*(.3+.7*flowNoise);
      diffuseColor.rgb+=vec3(.10)*pow(flowNoise,5.);
    `,
      );
  };
  const flowGeometry = new T.PlaneGeometry(12, 8, 32, 12);
  flowGeometry.rotateX(-Math.PI / 2);
  const fp = flowGeometry.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const u = (fp.getX(i) + 6) / 12;
    fp.setXYZ(
      i,
      fp.getX(i) - 6,
      0.12 + Math.sin(u * 8) * 0.025,
      fp.getZ(i) * (0.45 + 0.55 * (1 - u)),
    );
  }
  flowGeometry.computeVertexNormals();
  add(discharge, flowGeometry, flowMaterial, x - 1, 0, z);
  // 监测站：平台、太阳能板、遥测箱、雷达测头、水尺。
  const stationZ = 145,
    stationX = riverCenter(stationZ) + riverWidth(stationZ) + 13;
  const base = riverBed(stationX, stationZ) + 0.4;
  box(staticRoot, stationX, base, stationZ, 8, 0.7, 10, concrete);
  for (const dx of [-3, 3])
    for (const dz of [-4, 4]) {
      const gy = riverBed(stationX + dx, stationZ + dz) - 0.3;
      if (base > gy)
        pole(
          staticRoot,
          stationX + dx,
          gy,
          stationZ + dz,
          base - gy,
          0.22,
          concrete,
        );
    }
  pole(staticRoot, stationX, base, stationZ, 9, 0.18);
  box(staticRoot, stationX, base + 4, stationZ, 1.2, 1.8, 0.7, white);
  const panel = box(
    staticRoot,
    stationX,
    base + 8.8,
    stationZ,
    3,
    0.12,
    2,
    solar,
  );
  panel.rotation.z = 0.3;
  box(staticRoot, stationX - 3, base + 6.8, stationZ, 6, 0.15, 0.2, dark);
  add(
    staticRoot,
    new T.CylinderGeometry(0.3, 0.42, 0.6, 12),
    white,
    stationX - 6,
    base + 6.5,
    stationZ,
  );
  const gaugeX = riverCenter(stationZ) + riverWidth(stationZ) - 1;
  box(staticRoot, gaugeX, 2, stationZ, 1.2, 9, 0.2, white);
  for (const face of [-1, 1])
    for (let i = 0; i < 18; i++)
      box(
        staticRoot,
        gaugeX + (i % 2 ? 0.2 : 0),
        -2.2 + i * 0.5,
        stationZ + face * 0.14,
        i % 2 ? 0.6 : 1,
        0.09,
        0.05,
        i > 12 ? orange : dark,
      );
  // 水面拦截浮筒、漂浮木料与巡检艇。
  for (let i = 0; i < 10; i++) {
    const bx = riverCenter(202) + 4 + i * 2.7;
    const buoy = add(
      debris,
      new T.CylinderGeometry(0.35, 0.35, 2.6, 10),
      orange,
      bx,
      0.5,
      202 + i * 0.22,
    );
    buoy.rotation.z = Math.PI / 2;
  }
  for (let i = 0; i < 16; i++) {
    const log = box(
      debris,
      riverCenter(207) + 12 + Math.sin(i * 4.7) * 9,
      0.25,
      207 + Math.cos(i * 1.3) * 5,
      1 + (i % 4),
      0.3,
      0.45,
      i % 3 ? stone : dark,
    );
    log.rotation.y = i * 0.9;
  }
  const boat = new T.Group();
  boat.name = "river-patrol-boat";
  scene.add(boat);
  const hull = add(
    boat,
    new T.CylinderGeometry(1.7, 1.15, 5.5, 5),
    dark,
    0,
    0.65,
    0,
  );
  hull.rotation.x = Math.PI / 2;
  hull.scale.y = 0.7;
  box(boat, 0, 1.7, -0.3, 2.3, 1.8, 2.2, white);
  box(boat, 0, 2.75, -0.3, 2.5, 0.15, 2.7, orange);
  box(boat, 0, 1.9, 1, 1.8, 0.65, 0.08, solar);
  pole(boat, 0, 2.8, -0.3, 1.5, 0.06);
  const scan = new T.Mesh(
    new T.RingGeometry(1, 1.1, 64),
    new T.MeshBasicMaterial({
      color: "#59e8d7",
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    }),
  );
  scan.name = "river-patrol-scan";
  scan.rotation.x = -Math.PI / 2;
  scene.add(scan);
  const rov = new T.Group();
  rov.name = "river-inspection-rov";
  scene.add(rov);
  box(rov, 0, 0, 0, 1.7, 0.8, 1.2, orange);
  for (const side of [-1, 1]) {
    box(rov, side * 0.95, -0.3, 0, 0.12, 0.12, 2, dark);
    add(
      rov,
      new T.SphereGeometry(0.15, 8, 6),
      new T.MeshBasicMaterial({ color: "#b7f6ff" }),
      side * 0.45,
      0,
      -0.7,
    );
  }
  const beam = add(
    rov,
    new T.ConeGeometry(2, 6, 16, 1, true),
    new T.MeshBasicMaterial({
      color: "#7edcdf",
      transparent: true,
      opacity: 0.045,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    0,
    -1,
    -3.4,
  );
  beam.rotation.x = -Math.PI / 2 - 0.2;
  // 桥墩基础细节和护底修复块石，可在水下核查。
  const scourRepair = new T.Group();
  scourRepair.name = "river-scour-repair";
  scene.add(scourRepair);
  for (let i = 0; i < 36; i++) {
    const angle = i * 2.4,
      r = 3.5 + (i % 4) * 0.8,
      px = pierX + Math.cos(angle) * r,
      pz = bridgeZ + Math.sin(angle) * r;
    add(
      scourRepair,
      new T.DodecahedronGeometry(0.65),
      stone,
      px,
      riverBed(px, pz) + 0.6,
      pz,
    );
  }
  const foundationY = riverBed(pierX, bridgeZ) + 1.4;
  for (let i = 0; i < 8; i++)
    box(
      staticRoot,
      pierX - 2.8 + i * 0.8,
      foundationY,
      bridgeZ + 3.6,
      0.11,
      1.5,
      0.11,
      dark,
    );
  const routePositions: number[] = [];
  for (let rz = 270; rz >= 40; rz -= 3)
    routePositions.push(riverCenter(rz) - 6, 0.65, rz);
  const route = new T.Line(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(routePositions, 3),
    ),
    new T.LineDashedMaterial({
      color: "#68d6c9",
      dashSize: 3,
      gapSize: 2,
      transparent: true,
      opacity: 0.7,
    }),
  );
  route.computeLineDistances();
  route.name = "river-patrol-route";
  scene.add(route);
  const markers = patrolPoints.map((p) => {
    const mesh = add(
      new T.Group(),
      new T.OctahedronGeometry(0.85),
      new T.MeshBasicMaterial({ color: "#ffb55c", depthTest: false }),
      ...p.position,
    );
    mesh.renderOrder = 20;
    mesh.name = p.id;
    scene.add(mesh);
    return mesh;
  });
  // 静态设施按材质合并，避免护岸和栏杆产生大量绘制调用。
  const batch = (root: T.Group) => {
    const groups = new Map<T.Material, T.BufferGeometry[]>();
    for (const obj of [...root.children])
      if (obj instanceof T.Mesh && !Array.isArray(obj.material)) {
        obj.updateMatrix();
        let g = obj.geometry.clone().applyMatrix4(obj.matrix);
        // 基本体包含索引与非索引两类，批次内统一顶点布局。
        if (g.index) {
          const expanded = g.toNonIndexed();
          g.dispose();
          g = expanded;
        }
        const list = groups.get(obj.material) ?? [];
        list.push(g);
        groups.set(obj.material, list);
        obj.geometry.dispose();
        root.remove(obj);
      }
    groups.forEach((gs, m) => {
      const g = mergeGeometries(gs);
      gs.forEach((v) => v.dispose());
      if (g) {
        const mesh = new T.Mesh(g, m);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        root.add(mesh);
      }
    });
  };
  [staticRoot, repairs, debris, boat, scourRepair, rov].forEach(batch);
  let repaired: Partial<Record<PatrolId, boolean>> = {};
  return {
    markers,
    setResolved: (states: Partial<Record<PatrolId, boolean>>) => {
      repaired = states;
    },
    update: (t: number, level: number) => {
      repairs.visible = Boolean(repaired.bank);
      debris.visible = !repaired.debris;
      discharge.visible = !repaired.outfall;
      scourRepair.visible = Boolean(repaired.pier);
      debris.position.y = level + Math.sin(t * 0.7) * 0.06;
      discharge.position.y = level;
      dischargeTime.value = t;
      boat.position.set(
        riverCenter(170) - 12,
        level + Math.sin(t * 0.8) * 0.09,
        170,
      );
      boat.rotation.z = Math.sin(t * 0.6) * 0.025;
      route.position.y = level;
      const phase = (t * 0.18) % 1;
      scan.position.set(boat.position.x, level + 0.17, boat.position.z);
      scan.scale.setScalar(2 + phase * 10);
      (scan.material as T.MeshBasicMaterial).opacity = (1 - phase) * 0.35;
      rov.position.set(
        pierX + 1 + Math.sin(t * 0.15) * 0.3,
        -5.2 + Math.sin(t * 0.6) * 0.12,
        bridgeZ + 7,
      );
      markers.forEach((m, i) => {
        m.rotation.y = t * 0.3;
        m.visible = !repaired[patrolPoints[i].id];
      });
    },
  };
}
