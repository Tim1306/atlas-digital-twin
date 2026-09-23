import { Color, DirectionalLight, Cartesian3, type Viewer } from "cesium";

export function bindCesiumTheme(viewer: Viewer, theme: () => "day" | "night") {
  const { scene } = viewer;
  const light = new DirectionalLight({
    direction: new Cartesian3(0, 0, -1),
    intensity: 1.8,
  });
  scene.light = light;
  scene.globe.enableLighting = true;
  const dayGround = Color.fromCssColorString("#a4bac6");
  const nightGround = Color.fromCssColorString("#344e60");
  const daySky = Color.fromCssColorString("#c4dce9");
  const nightSky = Color.fromCssColorString("#142434");
  let day = theme() === "day" ? 1 : 0;
  let previous = performance.now();
  return scene.preRender.addEventListener(() => {
    const now = performance.now();
    const factor = 1 - Math.exp(-2.5 * Math.min((now - previous) / 1000, 0.1));
    previous = now;
    day += ((theme() === "day" ? 1 : 0) - day) * factor;
    Cartesian3.clone(viewer.camera.directionWC, light.direction);
    light.intensity = 1.25 + day * 0.75;
    Color.lerp(nightGround, dayGround, day, scene.globe.baseColor);
    Color.lerp(nightSky, daySky, day, scene.backgroundColor);
    if (scene.skyAtmosphere) {
      scene.skyAtmosphere.brightnessShift = -0.25 * (1 - day);
      scene.skyAtmosphere.saturationShift = -0.15 * (1 - day);
    }
    for (let i = 0; i < viewer.imageryLayers.length; i++) {
      const layer = viewer.imageryLayers.get(i);
      layer.brightness = 0.68 + day * 0.32;
      layer.saturation = 0.65 + day * 0.35;
    }
  });
}
