import { watch } from "vue";
import * as C from "cesium";
import type { CesiumContext } from "../../hooks/useCesium";
import type { SceneId, SceneParameters } from "../../types";
import { seededRandom } from "../../utils/webglHelper";
import {
  waterMaterial,
  elevationMaterial,
  flowMaterial,
  fenceMaterial,
  foamVertex,
  foamFragment,
} from "../../shaders/cesium/materials";
import {
  weatherFragment,
  outlineFragment,
  radarFragment,
} from "../../shaders/cesium/postprocess";

export function setupEffects(
  ctx: CesiumContext,
  id: SceneId,
  params: () => SceneParameters,
  site: { longitude: number; latitude: number },
  elapsed: () => number,
): void {
  const { viewer } = ctx;
  const number = (key: string, fallback = 0): number =>
    Number(params()[key] ?? fallback);
  let animatedMaterial: C.Material | null = null;
  const materials: C.Material[] = [];
  ctx.addCleanup(() => {
    viewer.scene.globe.material = undefined;
    materials.forEach((m) => {
      if (!m.isDestroyed()) m.destroy();
    });
  });
  function material(
    source: string,
    uniforms: Record<string, unknown>,
  ): C.Material {
    const m = new C.Material({
      fabric: { source, uniforms },
      translucent: true,
    });
    materials.push(m);
    return m;
  }
  function rectangle(
    bounds: C.Rectangle,
    height: number,
    m: C.Material,
  ): C.Primitive {
    return viewer.scene.primitives.add(
      new C.Primitive({
        geometryInstances: new C.GeometryInstance({
          geometry: new C.RectangleGeometry({
            rectangle: bounds,
            height,
            vertexFormat:
              C.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat,
          }),
        }),
        appearance: new C.MaterialAppearance({
          material: m,
          faceForward: true,
          closed: false,
          translucent: true,
          renderState: {
            depthTest: { enabled: true },
            depthMask: false,
            blending: C.BlendingState.ALPHA_BLEND,
          },
        }),
        asynchronous: false,
      }),
    );
  }
  if (id === "water") {
    const m = material(waterMaterial, {
      u_time: 0,
      u_speed: 1,
      u_wave: 1.5,
      u_opacity: 0.75,
    });
    animatedMaterial = m;
    rectangle(
      C.Rectangle.fromDegrees(-120.057, 38.932, -120.016, 38.965),
      1900,
      m,
    );
    const random = seededRandom();
    const positions: number[] = [];
    for (let i = 0; i < 600; i++) {
      const p = C.Cartesian3.fromDegrees(
        -120.057 + random() * 0.041,
        38.932 + random() * 0.033,
        1900.8,
      );
      positions.push(p.x, p.y, p.z);
    }
    const foamMat = material(
      `czm_material czm_getMaterial(czm_materialInput i){return czm_getDefaultMaterial(i);}`,
      {},
    );
    const foam = viewer.scene.primitives.add(
      new C.Primitive({
        geometryInstances: new C.GeometryInstance({
          geometry: new C.Geometry({
            attributes: Object.assign(new C.GeometryAttributes(), {
              position: new C.GeometryAttribute({
                componentDatatype: C.ComponentDatatype.DOUBLE,
                componentsPerAttribute: 3,
                values: new Float64Array(positions),
              }),
            }),
            primitiveType: C.PrimitiveType.POINTS,
            boundingSphere: C.BoundingSphere.fromVertices(positions),
          }),
        }),
        appearance: new C.MaterialAppearance({
          material: foamMat,
          vertexShaderSource: foamVertex,
          fragmentShaderSource: foamFragment,
          translucent: true,
          renderState: {
            depthTest: { enabled: true },
            depthMask: false,
            blending: C.BlendingState.ALPHA_BLEND,
          },
        }),
        asynchronous: false,
      }),
    );
    ctx.addCleanup(
      watch(
        () => params().foam,
        (v) => (foam.show = Boolean(v)),
        { immediate: true },
      ),
    );
  }
  if (id === "elevation") {
    const m = material(elevationMaterial, {
      u_low: 1800,
      u_high: 3000,
      u_blend: 0.85,
    });
    viewer.scene.globe.material = m;
    animatedMaterial = m;
  }
  if (id === "weather") {
    const stage = viewer.scene.postProcessStages.add(
      new C.PostProcessStage({
        fragmentShader: weatherFragment,
        uniforms: {
          u_time: () => elapsed(),
          u_rain: () => (params().rain ? 1 : 0),
          u_fog: () => (params().fog ? 1 : 0),
          u_density: () => number("density"),
          u_speed: () => number("speed"),
          u_fogDensity: () => number("fogDensity"),
        },
      }),
    );
    ctx.addCleanup(() => viewer.scene.postProcessStages.remove(stage));
  }
  if (id === "outline") {
    const stage = viewer.scene.postProcessStages.add(
      new C.PostProcessStage({
        fragmentShader: outlineFragment,
        uniforms: {
          u_width: () => number("width"),
          u_strength: () => number("strength"),
        },
      }),
    );
    ctx.addCleanup(() => viewer.scene.postProcessStages.remove(stage));
  }
  if (id === "radar") {
    const center = C.Cartesian3.fromDegrees(site.longitude, site.latitude, 0);
    const stage = viewer.scene.postProcessStages.add(
      new C.PostProcessStage({
        fragmentShader: radarFragment,
        uniforms: {
          u_center: center,
          u_normal: C.Ellipsoid.WGS84.geodeticSurfaceNormal(center),
          u_radius: () => number("radius"),
          u_time: () => elapsed(),
          u_speed: () => number("speed"),
          u_rings: () => number("rings"),
        },
      }),
    );
    ctx.addCleanup(() => viewer.scene.postProcessStages.remove(stage));
  }
  if (id === "flow") {
    const coords = [
      -122.414, 37.789, -122.407, 37.789, -122.401, 37.794, -122.407, 37.798,
      -122.414, 37.789,
    ];
    const positions = C.Cartesian3.fromDegreesArray(coords);
    const fence = material(fenceMaterial, {
      u_time: 0,
      u_speed: 1,
      u_opacity: 0.75,
    });
    const line = material(flowMaterial, {
      u_time: 0,
      u_speed: 1,
      u_opacity: 0.9,
    });
    let wall: C.Primitive | null = null;
    const rebuild = (): void => {
      if (wall) viewer.scene.primitives.remove(wall);
      wall = viewer.scene.primitives.add(
        new C.Primitive({
          geometryInstances: new C.GeometryInstance({
            geometry: new C.WallGeometry({
              positions,
              minimumHeights: positions.map(() => 20),
              maximumHeights: positions.map(() => number("height")),
              vertexFormat:
                C.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat,
            }),
          }),
          appearance: new C.MaterialAppearance({
            material: fence,
            translucent: true,
            faceForward: true,
          }),
          asynchronous: false,
        }),
      );
    };
    rebuild();
    ctx.addCleanup(watch(() => params().height, rebuild));
    viewer.scene.primitives.add(
      new C.Primitive({
        geometryInstances: new C.GeometryInstance({
          geometry: new C.PolylineGeometry({
            positions: C.Cartesian3.fromDegreesArrayHeights([
              -122.417, 37.789, 80, -122.411, 37.791, 120, -122.404, 37.796,
              160, -122.398, 37.799, 120,
            ]),
            width: 9,
            vertexFormat: C.PolylineMaterialAppearance.VERTEX_FORMAT,
          }),
        }),
        appearance: new C.PolylineMaterialAppearance({ material: line }),
        asynchronous: false,
      }),
    );
    ctx.addCleanup(
      viewer.scene.preRender.addEventListener(() => {
        [fence, line].forEach((m) => {
          m.uniforms.u_time = elapsed();
          m.uniforms.u_speed = number("speed");
          m.uniforms.u_opacity = number("opacity");
        });
      }),
    );
  }

  if (animatedMaterial)
    ctx.addCleanup(
      viewer.scene.preRender.addEventListener(() => {
        if (!animatedMaterial) return;
        const u = animatedMaterial.uniforms;
        if (id === "water") {
          u.u_time = elapsed();
          u.u_speed = number("speed");
          u.u_wave = number("wave");
          u.u_opacity = number("opacity");
        } else if (id === "elevation") {
          u.u_low = number("low");
          u.u_high = number("high");
          u.u_blend = number("blend");
        }
      }),
    );
}
