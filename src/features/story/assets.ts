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
function sphere(radius: number, color: number, x: number, y: number, z = 0) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 16, 12),
    new THREE.MeshStandardMaterial({ color, roughness: 0.65 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}
function cylinder(
  radius: number,
  length: number,
  color: number,
  x: number,
  y: number,
  z = 0,
) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 12),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.3 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}
export function person(role: "firefighter" | "worker" | "operator") {
  const group = new THREE.Group();
  const color =
    role === "firefighter" ? 0xc68635 : role === "worker" ? 0x317f80 : 0x4a6d99;
  const torso = sphere(0.26, color, 0, 0.8);
  torso.scale.set(1, 1.3, 0.65);
  const helmet = sphere(
    0.185,
    role === "firefighter" ? 0xf2be49 : 0xe7e5c9,
    0,
    1.3,
  );
  helmet.scale.y = 0.65;
  group.add(
    torso,
    sphere(0.155, 0xdbb28f, 0, 1.16),
    helmet,
    cylinder(0.21, 0.035, 0xe9c55e, 0, 1.27),
    box(0.32, 0.07, 0.34, 0xd8eeae, 0, 0.73),
    box(0.065, 0.36, 0.02, 0xd8eeae, -0.13, 0.91, 0.17),
    box(0.065, 0.36, 0.02, 0xd8eeae, 0.13, 0.91, 0.17),
  );
  for (const x of [-0.115, 0.115]) {
    group.add(
      cylinder(0.09, 0.45, color, x, 0.32),
      box(0.17, 0.13, 0.29, 0x25333c, x, 0.08, 0.045),
      cylinder(0.095, 0.055, 0xd8eeae, x, 0.22),
    );
    const arm = cylinder(0.075, 0.43, color, x * 2.5, 0.83);
    arm.rotation.z = x > 0 ? 0.22 : -0.22;
    group.add(arm, sphere(0.078, 0x28393d, x * 2.7, 0.61));
  }
  if (role === "firefighter") {
    group.add(
      cylinder(0.105, 0.43, 0xd1d7c9, 0, 0.87, -0.23),
      box(0.29, 0.11, 0.1, 0x385668, 0, 1.18, 0.14),
    );
  }
  return group;
}
export function fireEngine() {
  const group = new THREE.Group();
  group.add(
    box(1.55, 0.28, 3.7, 0x283a42, 0, 0.42),
    box(1.5, 0.85, 2.2, 0xb93432, 0, 0.94, -0.62),
    box(1.5, 1.15, 1.15, 0xd04b43, 0, 1.08, 1.05),
    box(1.36, 0.46, 0.04, 0x254858, 0, 1.37, 1.64),
    box(1.62, 0.17, 0.18, 0xced8dc, 0, 0.48, 1.76),
    box(1.35, 0.24, 0.05, 0x42535d, 0, 0.78, 1.66),
  );
  for (const x of [-0.77, 0.77]) {
    group.add(
      box(0.03, 0.38, 0.83, 0x315c70, x, 1.35, 1.02),
      box(0.035, 0.12, 3.25, 0xeee6cb, x, 0.92),
      box(0.12, 0.18, 0.22, 0x213a45, x * 1.13, 1.32, 1.4),
    );
    for (const z of [-1.1, 1.1]) {
      const wheel = cylinder(0.32, 0.19, 0x1b2831, x, 0.35, z);
      wheel.rotation.z = Math.PI / 2;
      const hub = cylinder(0.16, 0.21, 0x94a6b3, x, 0.35, z);
      hub.rotation.z = Math.PI / 2;
      group.add(wheel, hub);
    }
    for (let i = 0; i < 3; i++) {
      group.add(box(0.025, 0.48, 0.53, 0xa2adb0, x, 1.16, -1.38 + i * 0.64));
      for (let j = 0; j < 4; j++)
        group.add(
          box(0.032, 0.017, 0.48, 0x637681, x, 1.0 + j * 0.1, -1.38 + i * 0.64),
        );
    }
  }
  for (const x of [-0.4, 0.4]) {
    group.add(box(0.06, 0.08, 2.55, 0xced9dc, x, 1.56, -0.35));
    const headlight = box(0.26, 0.16, 0.05, 0xffecbb, x, 0.98, 1.68);
    headlight.material.emissive.set(0xffd989);
    headlight.material.emissiveIntensity = 2;
    group.add(headlight);
    const beacon = box(
      0.3,
      0.12,
      0.3,
      x < 0 ? 0xf04f3e : 0x438fc6,
      x,
      1.72,
      1.08,
    );
    beacon.material.emissive.copy(beacon.material.color);
    beacon.material.emissiveIntensity = 2;
    group.add(beacon);
  }
  for (let i = 0; i < 11; i++)
    group.add(box(0.8, 0.06, 0.06, 0xb8c6cc, 0, 1.57, -1.5 + i * 0.23));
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

/** 静态园区按材质合批，细部数量不直接转化为逐对象绘制开销。 */
export function campusEnvironment() {
  const group = new THREE.Group();
  group.add(
    box(36, 0.65, 28, 0x697e83, 0, -0.42),
    box(35.5, 0.06, 27.5, 0x85968e, 0, -0.06),
  );
  group.add(box(34, 0.045, 3.2, 0x394e5a, 0, 0, 0));
  for (const z of [-10, 10]) group.add(box(33, 0.04, 2.1, 0x435763, 0, 0, z));
  for (const x of [-15, 15]) group.add(box(2.1, 0.04, 21, 0x435763, x, 0));
  for (let x = -15; x <= 15; x += 2)
    group.add(box(0.8, 0.012, 0.065, 0xe4d9b6, x, 0.04));
  for (const z of [-1.85, 1.85])
    group.add(box(32, 0.13, 0.28, 0xb9c4bc, 0, 0.05, z));
  for (let i = 0; i < 6; i++) {
    const x = ((i % 3) - 1) * 9,
      z = i < 3 ? -5 : 5,
      h = 3 + (i % 3);
    group.add(
      box(6.4, 0.16, 5.6, 0xb3bdb7, x, 0.04, z),
      box(5, h, 4, i % 2 ? 0x81999f : 0xa4b4b3, x, h / 2 + 0.1, z),
    );
    for (const side of [-1, 1]) {
      for (let floor = 0; floor < h; floor++) {
        for (let col = 0; col < 5; col++) {
          const glass = box(
            0.82,
            0.62,
            0.035,
            0x365e75,
            x - 1.84 + col * 0.92,
            floor + 0.65,
            z + side * 2.025,
          );
          if ((floor * 3 + col + i) % 5 < 3) {
            glass.material.emissive.set(0xd8b476);
            glass.material.userData.window = true;
          }
          group.add(glass);
        }
        group.add(
          box(5.15, 0.1, 0.17, 0xc5cfcd, x, floor + 1.06, z + side * 2.04),
        );
      }
      for (let col = 0; col < 6; col++)
        group.add(
          box(
            0.055,
            h,
            0.08,
            0x8ba5ae,
            x - 2.3 + col * 0.92,
            h / 2 + 0.12,
            z + side * 2.08,
          ),
        );
      for (let floor = 0; floor < h; floor++)
        group.add(
          box(0.04, 0.62, 3.4, 0x497287, x + side * 2.52, floor + 0.65, z),
        );
      group.add(box(0.14, 0.36, 4.2, 0xb5c0bf, x + side * 2.55, h + 0.22, z));
    }
    group.add(
      box(5.3, 0.17, 4.3, 0xd1d7d0, x, h + 0.12, z),
      box(1.6, 0.1, 0.9, 0xb5c9cc, x, 1.15, z + 2.3),
      box(0.9, 0.95, 0.08, 0x284959, x, 0.6, z + 2.04),
    );
    for (const dx of [-1.3, 1.1]) {
      group.add(box(1, 0.46, 0.85, 0xa3b3b6, x + dx, h + 0.42, z - 0.6));
      const fan = cylinder(0.28, 0.04, 0x4f656b, x + dx, h + 0.68, z - 0.6);
      group.add(fan);
      for (let l = 0; l < 4; l++)
        group.add(
          box(
            0.85,
            0.035,
            0.035,
            0x64797e,
            x + dx,
            h + 0.35 + l * 0.08,
            z - 0.15,
          ),
        );
    }
    const solar = box(2.5, 0.05, 0.8, 0x305a79, x, h + 0.38, z + 0.8);
    solar.rotation.x = -0.25;
    group.add(solar);
    for (let l = 0; l < 5; l++)
      group.add(
        box(
          0.018,
          0.025,
          0.78,
          0x8bb0c0,
          x - 1.1 + l * 0.55,
          h + 0.43,
          z + 0.8,
        ),
      );
  }
  for (const x of [-12.5, -5.4, 5.4, 12.5]) {
    for (const z of [-7.5, -3, 3, 7.5]) {
      group.add(
        box(1.8, 0.2, 1.4, 0xb6bfb3, x, 0.1, z),
        box(1.65, 0.08, 1.25, 0x527d64, x, 0.23, z),
        cylinder(0.1, 1.3, 0x786450, x, 0.8, z),
      );
      for (let k = 0; k < 3; k++) {
        const crown = sphere(
          0.65 - k * 0.1,
          k % 2 ? 0x6c9975 : 0x49795e,
          x + (k - 1) * 0.24,
          1.65 + k * 0.28,
          z,
        );
        crown.scale.y = 1.2;
        group.add(crown);
      }
    }
  }
  for (const z of [-12.2, 12.2]) {
    group.add(
      box(33, 0.035, 0.035, 0x708e98, 0, 0.6, z),
      box(33, 0.05, 0.05, 0x8cabb3, 0, 1.15, z),
    );
    for (let x = -16; x <= 16; x++)
      group.add(box(0.045, 1.2, 0.045, 0x809da5, x, 0.55, z));
  }
  for (const x of [-13, -4.5, 4.5, 13])
    for (const z of [-2, 2]) {
      group.add(cylinder(0.045, 2.1, 0x415865, x, 1.05, z));
      const lamp = box(0.42, 0.09, 0.22, 0xf2dcac, x, 2.14, z);
      lamp.material.emissive.set(0xfbd39c);
      lamp.material.userData.window = true;
      group.add(lamp);
    }
  return group;
}
