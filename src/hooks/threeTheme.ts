import * as THREE from "three";
import type { ThreeContext } from "./useThree";

/** 仅调整呈现参数；不触碰场景材质算法、分析状态和渲染负载设置。 */
export function bindThreeTheme(
  ctx: ThreeContext,
  theme: () => "day" | "night",
) {
  const lights: { light: THREE.Light; intensity: number }[] = [];
  const windows = new Set<THREE.MeshStandardMaterial>();
  const facades = new Set<THREE.ShaderMaterial>();
  ctx.scene.traverse((object) => {
    if (
      object instanceof THREE.HemisphereLight ||
      object instanceof THREE.DirectionalLight ||
      object instanceof THREE.AmbientLight
    )
      lights.push({ light: object, intensity: object.intensity });
    if (object instanceof THREE.Mesh) {
      const materials: THREE.Material[] = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) {
        if (
          material instanceof THREE.MeshStandardMaterial &&
          material.userData.window
        )
          windows.add(material);
        if (
          material instanceof THREE.ShaderMaterial &&
          material.uniforms.uNight
        )
          facades.add(material);
      }
    }
  });
  let day = theme() === "day" ? 1 : 0;
  const nightSky = new THREE.Color("#182d3e");
  const daySky = new THREE.Color("#cadfe9");
  const sky = new THREE.Color();
  const warm = new THREE.Color("#fff1dc");
  const cool = new THREE.Color("#b6d8fb");
  const lightColor = new THREE.Color();
  return (delta: number) => {
    day = THREE.MathUtils.damp(
      day,
      theme() === "day" ? 1 : 0,
      2.5,
      Math.min(delta, 0.1),
    );
    sky.copy(nightSky).lerp(daySky, day);
    if (ctx.scene.background instanceof THREE.Color)
      ctx.scene.background.copy(sky);
    if (ctx.scene.fog) ctx.scene.fog.color.copy(sky);
    lightColor.copy(cool).lerp(warm, day);
    for (const { light, intensity } of lights) {
      light.intensity = intensity * THREE.MathUtils.lerp(0.65, 1.15, day);
      light.color.copy(lightColor);
    }
    for (const material of windows)
      material.emissiveIntensity = THREE.MathUtils.lerp(1.2, 0.08, day);
    for (const material of facades) material.uniforms.uNight!.value = 1 - day;
  };
}
