import * as THREE from "three";
export function box(
  w: number,
  h: number,
  d: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.2 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
export function person(role: "firefighter" | "worker" | "operator") {
  const group = new THREE.Group();
  const color =
    role === "firefighter" ? 0xe99c37 : role === "worker" ? 0x52b7a0 : 0x547aaf;
  group.add(
    box(0.38, 0.55, 0.25, color, 0, 0.75),
    box(0.26, 0.27, 0.26, 0xe5bd94, 0, 1.17),
    box(0.34, 0.12, 0.32, color, 0, 1.36),
  );
  for (const x of [-0.12, 0.12])
    group.add(box(0.13, 0.45, 0.16, 0x29383c, x, 0.24));
  for (const x of [-0.29, 0.29])
    group.add(box(0.12, 0.48, 0.14, color, x, 0.75));
  return group;
}
export function fireEngine() {
  const group = new THREE.Group();
  group.add(
    box(1.5, 0.8, 3.4, 0xb93c32, 0, 0.8),
    box(1.3, 0.65, 0.9, 0xd7493d, 0, 1.5, 1),
    box(1.32, 0.4, 0.08, 0x8abac3, 0, 1.52, 1.48),
    box(0.8, 0.15, 2, 0xc4cfc7, 0, 1.3, -0.4),
  );
  for (const x of [-0.77, 0.77])
    for (const z of [-1, 1]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, 0.18, 12),
        new THREE.MeshStandardMaterial({ color: 0x111a1d }),
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.35, z);
      group.add(wheel);
    }
  return group;
}
export function pump() {
  const group = new THREE.Group();
  group.add(box(1.8, 0.2, 1, 0x4a5d59, 0, 0.1));
  for (const x of [-0.5, 0, 0.5]) {
    const part = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.4, 16),
      new THREE.MeshStandardMaterial({
        color: x === 0 ? 0xd69b49 : 0x588e80,
        metalness: 0.6,
        roughness: 0.3,
      }),
    );
    part.rotation.z = Math.PI / 2;
    part.position.set(x, 0.6, 0);
    group.add(part);
  }
  return group;
}
