/** Cesium 版本相关适配仅集中于此文件。
 * pickFromRayMostDetailed、ShadowMap 构造参数未纳入完整公开 TS 声明。
 * 已基于锁文件对应源码核对；升级引擎后必须重新验证本适配。
 */
import {
  Camera,
  Cartesian3,
  Cartesian4,
  ShadowMap,
  ShadowMode,
  PostProcessStage,
  Math as CM,
  Matrix4,
  Transforms,
} from "cesium";
import type { Ray, Scene, Entity, Cesium3DTileFeature } from "cesium";
import { viewshedFragment } from "../shaders/cesium/postprocess";
interface RayHit {
  position: Cartesian3;
  object: Cesium3DTileFeature | Entity;
}
interface RayScene {
  pickFromRayMostDetailed: (
    ray: Ray,
    exclude?: unknown[],
    width?: number,
  ) => Promise<RayHit | undefined>;
}
export async function buildingIntersection(
  scene: Scene,
  ray: Ray,
  exclude: unknown[],
): Promise<RayHit | undefined> {
  const target = scene as unknown as RayScene;
  if (typeof target.pickFromRayMostDetailed !== "function")
    throw new Error("当前 Cesium 版本不支持建筑精细射线检测");
  return target.pickFromRayMostDetailed(ray, exclude, 0.2);
}
interface AnalysisShadow extends ShadowMap {
  _shadowMapTexture: unknown;
  _lightPositionEC: Cartesian4;
  destroy: () => void;
  isDestroyed: () => boolean;
}
interface ShadowOptions {
  context: unknown;
  lightCamera: Camera;
  enabled: boolean;
  isPointLight: boolean;
  pointLightRadius: number;
  cascadesEnabled: boolean;
  size: number;
  fromLightSource: boolean;
  normalOffset: boolean;
}
interface FrameState {
  shadowMaps: ShadowMap[];
}
export interface ViewshedHandle {
  destroy: () => void;
}
export function createViewshed(
  scene: Scene,
  observer: Cartesian3,
  options: {
    radius: number;
    heading: number;
    fov: number;
    verticalFov: number;
    pitch: number;
  },
): ViewshedHandle {
  const internals = scene as unknown as { context: unknown };
  if (!internals.context) throw new Error("当前引擎缺少视域分析上下文");
  const ShadowConstructor = ShadowMap as unknown as new (
    options: ShadowOptions,
  ) => AnalysisShadow;
  const camera = new Camera(scene);
  camera.position = Cartesian3.clone(observer);
  const shadow = new ShadowConstructor({
    context: internals.context,
    lightCamera: camera,
    enabled: true,
    isPointLight: true,
    pointLightRadius: options.radius,
    cascadesEnabled: false,
    size: 1024,
    fromLightSource: false,
    normalOffset: false,
  });
  const old = scene.globe.shadows;
  scene.globe.shadows = ShadowMode.ENABLED;
  const matrix = Transforms.eastNorthUpToFixedFrame(observer);
  const heading = CM.toRadians(options.heading),
    pitch = CM.toRadians(options.pitch);
  const forward = Matrix4.multiplyByPointAsVector(
    matrix,
    new Cartesian3(
      Math.sin(heading) * Math.cos(pitch),
      Math.cos(heading) * Math.cos(pitch),
      Math.sin(pitch),
    ),
    new Cartesian3(),
  );
  const right = Matrix4.multiplyByPointAsVector(
    matrix,
    new Cartesian3(Math.cos(heading), -Math.sin(heading), 0),
    new Cartesian3(),
  );
  const up = Cartesian3.cross(right, forward, new Cartesian3());
  let destroyed = false;
  const primitive = {
    update: (state: FrameState): void => {
      if (!destroyed) state.shadowMaps.push(shadow);
    },
    isDestroyed: (): boolean => destroyed,
    destroy: (): void => {
      destroyed = true;
      if (!shadow.isDestroyed()) shadow.destroy();
    },
  };
  scene.primitives.add(primitive);
  const stage = new PostProcessStage({
    fragmentShader: viewshedFragment,
    uniforms: {
      u_shadowMap: () => shadow._shadowMapTexture,
      u_lightPositionEC: () => shadow._lightPositionEC,
      u_observer: observer,
      u_forward: forward,
      u_right: right,
      u_up: up,
      u_radius: options.radius,
      u_halfFov: CM.toRadians(options.fov / 2),
      u_halfVFov: CM.toRadians(options.verticalFov / 2),
      u_bias: 0.002,
    },
  });
  // 等待第一帧阴影立方体分配完成后才启用采样。
  stage.enabled = false;
  scene.postProcessStages.add(stage);
  const remove = scene.postRender.addEventListener(() => {
    if (shadow._shadowMapTexture) stage.enabled = true;
  });
  return {
    destroy: () => {
      remove();
      scene.postProcessStages.remove(stage);
      scene.primitives.remove(primitive);
      scene.globe.shadows = old;
    },
  };
}
