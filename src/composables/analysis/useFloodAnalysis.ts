import { watch } from "vue";
import * as C from "cesium";
import type { CesiumContext } from "../../hooks/useCesium";
import { polygonArea } from "../../utils/cesiumHelper";
import { insidePolygon } from "../../utils/kriging";
import { withTimeout } from "../../utils/async";
import { errorMessage } from "../../utils/webglHelper";
import { floodMaterial } from "../../shaders/cesium/materials";
import type { AnalysisSession } from "./useAnalysisSession";

export function useFloodAnalysis(
  session: AnalysisSession,
  getPolygon: () => C.Cartesian3[],
  setPolygon: (points: C.Cartesian3[]) => void,
) {
  const { context, busy, number, emit, props, ready } = session;
  let floodSamples: {
    x: number;
    y: number;
    height: number;
    inside: boolean;
  }[] = [];
  let floodCellArea = 0;
  let floodTexture: HTMLCanvasElement | null = null;
  let floodBounds = C.Rectangle.fromDegrees(-120.055, 38.925, -120.025, 38.948);
  let surface: C.Primitive | null = null;
  let currentMaterial: C.Material | null = null;
  function setup(ctx: CesiumContext): void {
    ctx.addCleanup(
      watch(
        () => props.params.level,
        () => {
          renderFlood();
          updateFloodResult();
        },
      ),
    );
    ctx.addCleanup(clear);
  }
  function tick(delta: number): void {
    if (props.params.playing && floodSamples.length) {
      props.params.level = Math.min(
        2050,
        number("level") + delta * number("speed"),
      );
      if (number("level") >= 2050) props.params.playing = false;
    }
  }
  function clear(): void {
    floodSamples = [];
    floodTexture = null;
    if (surface) {
      context.value?.viewer.scene.primitives.remove(surface);
      surface = null;
    }
    if (currentMaterial && !currentMaterial.isDestroyed())
      currentMaterial.destroy();
    currentMaterial = null;
  }
  function resetPolygon(): void {
    if (!floodSamples.length) return;
    props.params.playing = false;
    clear();
  }
  async function calculateFlood(): Promise<void> {
    const ctx = context.value;
    if (!ctx || !ready()) return;
    const generation = ++session.generation;
    busy.value = true;
    try {
      let selectedPolygon = getPolygon();
      if (!selectedPolygon.length) {
        selectedPolygon = C.Cartesian3.fromDegreesArray([
          -120.055, 38.925, -120.025, 38.925, -120.025, 38.948, -120.055,
          38.948,
        ]);
      }
      setPolygon(selectedPolygon);
      const vertices = selectedPolygon.map((p) =>
        C.Cartographic.fromCartesian(p),
      );
      floodBounds = C.Rectangle.fromCartographicArray(vertices);
      const polygon = vertices.map((p) => ({ x: p.longitude, y: p.latitude }));
      const size = 48;
      const locations: C.Cartographic[] = [];
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++)
          locations.push(
            new C.Cartographic(
              floodBounds.west + ((x + 0.5) / size) * floodBounds.width,
              floodBounds.south + ((y + 0.5) / size) * floodBounds.height,
            ),
          );
      const result = await withTimeout(
        C.sampleTerrainMostDetailed(ctx.viewer.terrainProvider, locations),
        60000,
      );
      if (!ctx.alive() || generation !== session.generation) return;
      if (result.some((p) => !Number.isFinite(p.height)))
        throw new Error("部分地形高程不可用，请缩小分析区域后重试");
      floodSamples = result.map((p) => ({
        x: p.longitude,
        y: p.latitude,
        height: p.height,
        inside: insidePolygon(p.longitude, p.latitude, polygon),
      }));
      const boundsCorners = C.Cartesian3.fromRadiansArray([
        floodBounds.west,
        floodBounds.south,
        floodBounds.east,
        floodBounds.south,
        floodBounds.east,
        floodBounds.north,
        floodBounds.west,
        floodBounds.north,
      ]);
      floodCellArea = polygonArea(boundsCorners) / (size * size);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const drawing = canvas.getContext("2d");
      if (!drawing) throw new Error("无法创建高程纹理");
      const image = drawing.createImageData(size, size);
      const minimum = Math.min(...result.map((p) => p.height));
      const range = Math.max(
        1,
        Math.max(...result.map((p) => p.height)) - minimum,
      );
      floodSamples.forEach((sample, i) => {
        const value = Math.round(((sample.height - minimum) / range) * 65535);
        const pixel =
          ((size - 1 - Math.floor(i / size)) * size + (i % size)) * 4;
        image.data[pixel] = value >> 8;
        image.data[pixel + 1] = value & 255;
        image.data[pixel + 2] = sample.inside ? 255 : 0;
        image.data[pixel + 3] = 255;
      });
      drawing.putImageData(image, 0, 0);
      floodTexture = canvas;
      if (surface) {
        ctx.viewer.scene.primitives.remove(surface);
        surface = null;
      }
      if (currentMaterial && !currentMaterial.isDestroyed())
        currentMaterial.destroy();
      currentMaterial = new C.Material({
        fabric: {
          source: floodMaterial,
          uniforms: {
            u_heights: floodTexture,
            u_level: number("level"),
            u_min: minimum,
            u_range: range,
          },
        },
        minificationFilter: C.TextureMinificationFilter.NEAREST,
        magnificationFilter: C.TextureMagnificationFilter.NEAREST,
        translucent: true,
      });
      renderFlood();
      updateFloodResult();
    } catch (error: unknown) {
      if (ctx.alive() && generation === session.generation)
        emit("result", { title: "淹没分析失败", detail: errorMessage(error) });
    } finally {
      if (generation === session.generation) busy.value = false;
    }
  }
  let lastFloodLevel = -Infinity;
  function renderFlood(): void {
    const ctx = context.value;
    if (!ctx || !floodTexture || !currentMaterial || !floodSamples.length)
      return;
    currentMaterial.uniforms.u_level = number("level");
    // 水位动画按 0.5m 重建几何，避免逐帧生成大量 buffer。
    const level = Math.round(number("level") * 2) / 2;
    if (surface && level === lastFloodLevel) return;
    lastFloodLevel = level;
    if (surface) ctx.viewer.scene.primitives.remove(surface);
    surface = ctx.viewer.scene.primitives.add(
      new C.Primitive({
        geometryInstances: new C.GeometryInstance({
          geometry: new C.RectangleGeometry({
            rectangle: floodBounds,
            height: level,
            vertexFormat:
              C.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat,
          }),
        }),
        appearance: new C.MaterialAppearance({
          material: currentMaterial,
          translucent: true,
          faceForward: true,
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
  function updateFloodResult(): void {
    if (!floodSamples.length) return;
    const wet = floodSamples.filter(
      (p) => p.inside && p.height <= number("level"),
    ).length;
    emit("result", {
      title: "等水位淹没估算",
      value: `${((wet * floodCellArea) / 1e6).toFixed(3)} km²`,
      detail: `水位 ${number("level").toFixed(1)}m · 48×48 高程网格\n单元约 ${Math.sqrt(floodCellArea).toFixed(0)}m · 不含水动力与连通性`,
    });
  }

  return { setup, tick, clear, resetPolygon, calculateFlood };
}
