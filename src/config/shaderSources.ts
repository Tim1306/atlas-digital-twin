import type { SceneId, ShaderSource } from "../types";
import * as materials from "../shaders/cesium/materials";
import * as post from "../shaders/cesium/postprocess";
import * as campus from "../shaders/three/campus";
import * as three from "../shaders/three";
const fragment = (name: string, source: string): ShaderSource => ({
  name,
  source,
  stage: "FRAGMENT",
});
const vertex = (name: string, source: string): ShaderSource => ({
  name,
  source,
  stage: "VERTEX",
});
export function shaderSources(id: SceneId): ShaderSource[] {
  switch (id) {
    case "campus":
      return [
        vertex("campus.vert", campus.campusVertex),
        fragment("facade.frag", campus.facadeFragment),
        fragment("flow.frag", campus.campusFlowFragment),
      ];
    case "water":
      return [
        fragment("water.glsl", materials.waterMaterial),
        vertex("foam.vert", materials.foamVertex),
        fragment("foam.frag", materials.foamFragment),
      ];
    case "flood":
      return [fragment("flood.glsl", materials.floodMaterial)];
    case "weather":
      return [fragment("weather.glsl", post.weatherFragment)];
    case "outline":
      return [fragment("outline.glsl", post.outlineFragment)];
    case "elevation":
      return [fragment("elevation.glsl", materials.elevationMaterial)];
    case "flow":
      return [
        fragment("flow.glsl", materials.flowMaterial),
        fragment("fence.glsl", materials.fenceMaterial),
      ];
    case "heatmap":
      return [fragment("heatmap.glsl", materials.heatMaterial)];
    case "visibility":
      return [fragment("viewshed.glsl", post.viewshedFragment)];
    case "radar":
      return [fragment("radar.glsl", post.radarFragment)];
    case "particles":
      return [
        vertex("particles.vert", three.particleVertex),
        fragment("particles.frag", three.particleFragment),
      ];
    case "bloom":
      return [
        vertex("fullscreen.vert", three.quadVertex),
        fragment("extract.frag", three.extractFragment),
        fragment("gaussian.frag", three.blurFragment),
        fragment("composite.frag", three.compositeFragment),
      ];
    case "explode":
      return [
        vertex("explode.vert", three.explodeVertex),
        fragment("explode.frag", three.explodeFragment),
      ];
    case "stress":
      return [...shaderSources("particles"), ...shaderSources("bloom")];
    default:
      return [];
  }
}
