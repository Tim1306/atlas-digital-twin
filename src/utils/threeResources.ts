import * as THREE from "three";

/** 共享几何、材质和纹理只释放一次；Shader uniform 的纹理也归场景所有。 */
export function disposeThreeScene(scene: THREE.Scene): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const collectTexture = (value: unknown): void => {
    if (value instanceof THREE.Texture) textures.add(value);
    else if (Array.isArray(value)) value.forEach(collectTexture);
  };
  collectTexture(scene.background);
  collectTexture(scene.environment);
  scene.traverse((object) => {
    if (
      object instanceof THREE.Mesh ||
      object instanceof THREE.Points ||
      object instanceof THREE.Line
    ) {
      geometries.add(object.geometry);
      const list = Array.isArray(object.material)
        ? object.material
        : [object.material];
      list.forEach((material) => materials.add(material));
      if (object instanceof THREE.InstancedMesh) object.dispose();
    }
  });
  materials.forEach((material) => {
    Object.values(material).forEach(collectTexture);
    if (material instanceof THREE.ShaderMaterial) {
      Object.values(material.uniforms).forEach((uniform) =>
        collectTexture(uniform.value),
      );
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  textures.forEach((texture) => texture.dispose());
  scene.clear();
  scene.background = null;
  scene.environment = null;
}
