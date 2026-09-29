import * as T from "three";
import { block, mesh, metal, glow } from "./primitives";

/** 静态街区按材质实例化，密集立面不增加逐窗绘制调用。 */
export function cityBlocks(parent: T.Group) {
  const batches = new Map<T.Material, T.Matrix4[]>();
  const dummy = new T.Object3D();
  return {
    box(
      material: T.Material,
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
      const list = batches.get(material) ?? [];
      list.push(dummy.matrix.clone());
      batches.set(material, list);
    },
    finish() {
      for (const [material, matrices] of batches) {
        const instances = new T.InstancedMesh(
          new T.BoxGeometry(),
          material,
          matrices.length,
        );
        matrices.forEach((matrix, i) => instances.setMatrixAt(i, matrix));
        instances.castShadow = true;
        instances.receiveShadow = true;
        parent.add(instances);
      }
    },
  };
}

export function responseVehicle(
  kind: "engine" | "ladder" | "support" | "medical",
) {
  const group = new T.Group();
  const paint = metal(kind === "medical" ? 0xdde8e6 : 0xc3332c, 0.5);
  const silver = metal(0xaab8bc, 0.35),
    rubber = metal(0x101820, 0.9);
  block(group, 5.8, 1.65, 2.25, paint, 0, 1.4);
  block(group, 1.65, 1.05, 2.2, paint, 2, 2.1);
  block(group, 0.07, 0.7, 1.9, metal(0x5796b0), 2.86, 2.15);
  for (const z of [-1.14, 1.14]) {
    block(group, 5.5, 0.18, 0.04, glow(0xece9be, 0.15), 0, 1.55, z);
    for (const x of [-1.75, -0.35]) {
      block(group, 1.05, 0.95, 0.05, silver, x, 1.65, z);
      for (let y = 1.3; y < 2; y += 0.15)
        block(group, 1, 0.025, 0.06, rubber, x, y, z);
    }
  }
  for (const x of [-1.9, 1.8])
    for (const z of [-1.2, 1.2]) {
      const wheel = mesh(
        group,
        new T.CylinderGeometry(0.55, 0.55, 0.3, 12),
        rubber,
        x,
        0.55,
        z,
      );
      wheel.rotation.x = Math.PI / 2;
      const hub = mesh(
        group,
        new T.CylinderGeometry(0.25, 0.25, 0.32, 12),
        silver,
        x,
        0.55,
        z,
      );
      hub.rotation.x = Math.PI / 2;
    }
  const beaconMaterial = glow(0x59b7ff, 2);
  block(group, 0.55, 0.22, 1.55, beaconMaterial, 2, 2.75);
  const boom = new T.Group();
  boom.position.set(-1.5, 2.4, 0);
  group.add(boom);
  if (kind === "ladder") {
    for (const z of [-0.4, 0.4]) block(boom, 18, 0.16, 0.12, silver, 9, 0, z);
    for (let x = 0; x < 18; x += 0.8)
      block(boom, 0.09, 0.09, 0.9, silver, x, 0, 0);
    block(boom, 1.5, 0.8, 1.7, paint, 18, 0.25, 0);
  }
  if (kind === "medical") {
    block(group, 1.15, 0.25, 0.04, glow(0xd9403b, 0.4), 0, 2, 1.16);
    block(group, 0.25, 0.9, 0.04, glow(0xd9403b, 0.4), 0, 2, 1.17);
  }
  return { group, boom, beaconMaterial };
}

export function waterArc(
  parent: T.Group,
  from: T.Vector3,
  to: T.Vector3,
  lift: number,
) {
  const midpoint = from
    .clone()
    .lerp(to, 0.5)
    .add(new T.Vector3(0, lift, 0));
  const curve = new T.QuadraticBezierCurve3(from, midpoint, to);
  const material = new T.MeshBasicMaterial({
    color: 0xb9ecff,
    transparent: true,
    opacity: 0.68,
  });
  const stream = mesh(
    parent,
    new T.TubeGeometry(curve, 48, 0.13, 6, false),
    material,
  );
  const droplets = new T.InstancedMesh(
    new T.SphereGeometry(0.15, 5, 4),
    glow(0x96dfff, 0.7),
    65,
  );
  parent.add(droplets);
  const dummy = new T.Object3D();
  return (time: number, enabled: boolean) => {
    stream.visible = droplets.visible = enabled;
    if (!enabled) return;
    material.opacity = 0.55 + Math.sin(time * 12) * 0.08;
    for (let i = 0; i < 65; i++) {
      dummy.position.copy(curve.getPoint((i / 65 + time * 0.8) % 1));
      dummy.position.x += Math.sin(i * 3.1) * 0.18;
      dummy.updateMatrix();
      droplets.setMatrixAt(i, dummy.matrix);
    }
    droplets.instanceMatrix.needsUpdate = true;
  };
}
