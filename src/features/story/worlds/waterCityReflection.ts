import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

/** Two independent water levels share a bounded planar-reflection budget. */
export function waterCityReflection(scene: T.Scene, group: T.Group) {
  const waters: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = [];
  group.traverse((object) => {
    if (
      object instanceof T.Mesh &&
      object.material instanceof T.ShaderMaterial &&
      object.material.name.startsWith("water-city")
    )
      waters.push(object);
  });
  const reflectionHidden: T.Object3D[] = [...waters];
  scene.traverse((object) => {
    if (object instanceof T.LineSegments || object instanceof T.Points) reflectionHidden.push(object);
  });
  const materials = [...new Set(waters.map((water) => water.material))].filter(
    (material) => /water-city-(inner|outer)$/.test(material.name),
  );
  const entries = materials.map((material) => {
    const reflector = new Reflector(new T.PlaneGeometry(1, 1), {
      textureWidth: 512,
      textureHeight: 512,
      multisample: 0,
      clipBias: 0.003,
    });
    reflector.rotation.x = -Math.PI / 2;
    material.uniforms.reflectionMap.value = reflector.getRenderTarget().texture;
    return { material, reflector, inverse: new T.Matrix4() };
  });
  let frame = 0;
  return {
    render(
      renderer: T.WebGLRenderer,
      camera: T.PerspectiveCamera,
      quality: string,
    ) {
      if (quality === "low") {
        entries.forEach(({ material }) => {
          material.uniforms.reflectionStrength.value = 0;
        });
        return;
      }
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      const visible = reflectionHidden.map((water) => water.visible);
      reflectionHidden.forEach((water) => {
        water.visible = false;
      });
      try {
        entries.forEach(({ material, reflector, inverse }, index) => {
          if (
            material.uniforms.reflectionStrength.value > 0 &&
            index !== frame % entries.length
          )
            return;
          const size = quality === "high" ? 512 : 256;
          reflector.getRenderTarget().setSize(size, size);
          reflector.position.y = material.uniforms.level.value;
          reflector.updateMatrixWorld();
          if (reflector.material instanceof T.ShaderMaterial) {
            reflector.onBeforeRender(
              renderer,
              scene,
              camera,
              reflector.geometry,
              reflector.material,
              group,
            );
            const projection = reflector.material.uniforms.textureMatrix
              .value as T.Matrix4;
            (material.uniforms.reflectionMatrix.value as T.Matrix4)
              .copy(projection)
              .multiply(inverse.copy(reflector.matrixWorld).invert());
          }
          material.uniforms.reflectionStrength.value = 1;
        });
        frame++;
      } finally {
        reflectionHidden.forEach((water, i) => {
          water.visible = visible[i];
        });
      }
    },
    dispose() {
      entries.forEach(({ material, reflector }) => {
        material.uniforms.reflectionMap.value = null;
        material.uniforms.reflectionStrength.value = 0;
        reflector.dispose();
        reflector.geometry.dispose();
      });
    },
  };
}
