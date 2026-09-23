import * as THREE from "three";

/** 两层实体网格波纹与沿岸细纹，保留建筑的深度遮挡。 */
export function createFloodWater() {
  const group = new THREE.Group();
  const layers = [0, 1].map((index) => {
    const geometry = new THREE.PlaneGeometry(29, 21, 64, 48);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({
      color: index ? 0x8cc5ce : 0x327e99,
      transparent: true,
      opacity: index ? 0.16 : 0.38,
      roughness: 0.23,
      metalness: 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = index * 0.025;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  });
  const rippleGeometry = new THREE.BufferGeometry();
  const coordinates = new Float32Array(48 * 48 * 2 * 3);
  rippleGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(coordinates, 3).setUsage(THREE.DynamicDrawUsage),
  );
  const ripples = new THREE.LineSegments(
    rippleGeometry,
    new THREE.LineBasicMaterial({
      color: 0xc4edf2,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  group.add(ripples);
  const update = (time: number) => {
    layers.forEach((layer, index) => {
      const positions = layer.geometry.getAttribute(
        "position",
      ) as THREE.BufferAttribute;
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i),
          z = positions.getZ(i);
        positions.setY(
          i,
          Math.sin(x * 2.2 + time * 1.8 + index) * 0.025 +
            Math.cos(z * 2.7 - time * 1.2) * 0.018,
        );
      }
      positions.needsUpdate = true;
      layer.geometry.computeVertexNormals();
    });
    const position = rippleGeometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    for (let row = 0; row < 48; row++)
      for (let col = 0; col < 48; col++) {
        const index = (row * 48 + col) * 2;
        const x = -14.3 + col * 0.6,
          z = -10.3 + row * 0.43;
        const offset = Math.sin(time + row * 1.7 + col) * 0.1;
        const y = 0.06 + Math.sin(x * 2.2 + time * 1.8) * 0.025;
        position.setXYZ(index, x, y, z + offset);
        position.setXYZ(index + 1, x + 0.18, y, z + offset + 0.04);
      }
    position.needsUpdate = true;
  };
  return { group, update };
}
