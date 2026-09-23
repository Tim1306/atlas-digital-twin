import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function batchEnvironment(source: THREE.Group) {
  source.updateMatrixWorld(true);
  const batches = new Map<
    string,
    { material: THREE.MeshStandardMaterial; geometries: THREE.BufferGeometry[] }
  >();
  const output = new THREE.Group();
  source.traverse((object) => {
    if (
      !(object instanceof THREE.Mesh) ||
      !(object.material instanceof THREE.MeshStandardMaterial)
    )
      return;
    const material = object.material;
    const key = [
      material.color.getHex(),
      material.emissive.getHex(),
      material.roughness,
      material.metalness,
      Boolean(material.userData.window),
    ].join(":");
    let batch = batches.get(key);
    if (!batch) {
      batch = { material, geometries: [] };
      batches.set(key, batch);
    } else material.dispose();
    const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
    geometry.deleteAttribute("uv");
    batch.geometries.push(geometry);
    object.geometry.dispose();
  });
  for (const { material, geometries } of batches.values()) {
    const geometry = mergeGeometries(geometries);
    geometries.forEach((item) => item.dispose());
    if (!geometry) {
      material.dispose();
      continue;
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    output.add(mesh);
  }
  source.clear();
  return output;
}
