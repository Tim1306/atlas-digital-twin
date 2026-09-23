import { useUiStore } from "../stores/ui";
import { bindCesiumTheme } from "./cesiumTheme";
import { onBeforeUnmount, onMounted, shallowRef } from "vue";
import {
  Viewer,
  Ion,
  createWorldTerrainAsync,
  createOsmBuildingsAsync,
  EllipsoidTerrainProvider,
  Color,
  Cartesian3,
  Math as CM,
  UrlTemplateImageryProvider,
  ShadowMode,
  createWorldImageryAsync,
  Cesium3DTileStyle,
  HeadingPitchRange,
  Matrix4,
} from "cesium";
import type { Cesium3DTileset } from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";
import type { SceneMetrics, SceneStatus } from "../types";
import { createCleanupStack } from "../utils/cleanup";
import { withTimeout } from "../utils/async";
import { CITY, LAKE } from "../config/scenes";
export interface CesiumContext {
  viewer: Viewer;
  buildings: Cesium3DTileset | null;
  alive: () => boolean;
  addCleanup: (callback: () => void) => void;
  status: SceneStatus;
  publish: () => void;
}
export function useCesium(
  container: { value: HTMLElement | null },
  lake: boolean,
  setup: (context: CesiumContext) => void,
  emitStatus: (value: SceneStatus) => void,
  emitMetrics: (value: SceneMetrics) => void,
): { context: ReturnType<typeof shallowRef<CesiumContext | null>> } {
  const ui = useUiStore();
  const context = shallowRef<CesiumContext | null>(null);
  let disposed = false;
  const cleanups = createCleanupStack();
  onMounted(() => {
    if (!container.value) return;
    const token = import.meta.env.VITE_CESIUM_ION_TOKEN as string | undefined;
    if (token) Ion.defaultAccessToken = token;
    try {
      const viewer = new Viewer(container.value, {
        animation: false,
        timeline: false,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        fullscreenButton: false,
        infoBox: false,
        selectionIndicator: false,
        baseLayer: false,
        terrainProvider: new EllipsoidTerrainProvider(),
        shadows: false,
        requestRenderMode: false,
        contextOptions: {
          webgl: {
            alpha: false,
            antialias: true,
            powerPreference: "high-performance",
          },
        },
      });
      cleanups.add(() => {
        if (!viewer.isDestroyed()) viewer.destroy();
      });
      viewer.scene.globe.baseColor = Color.fromCssColorString("#263b3e");
      viewer.scene.backgroundColor = Color.fromCssColorString("#0c161c");
      viewer.useBrowserRecommendedResolution = false;
      viewer.scene.globe.depthTestAgainstTerrain = true;
      viewer.scene.globe.enableLighting = false;
      viewer.resolutionScale =
        Math.min(window.devicePixelRatio, 1.5) / window.devicePixelRatio;
      viewer.scene.fog.enabled = true;
      viewer.scene.screenSpaceCameraController.minimumZoomDistance = 15;
      const status: SceneStatus = {
        terrain: token && !lake ? "loading" : "fallback",
        buildings: token && !lake ? "loading" : "fallback",
        message: token
          ? "正在加载真实空间数据…"
          : "未配置 Token · 椭球基础演示，真实分析不可用",
      };
      const ctx: CesiumContext = {
        viewer,
        buildings: null,
        alive: () => !disposed && !viewer.isDestroyed(),
        addCleanup: (cb) => cleanups.add(cb),
        status,
        publish: () => {
          if (disposed) return;
          if (status.terrain === "error")
            status.message = "地形不可用 · 真实分析已禁用，请重试";
          else if (status.buildings === "error")
            status.message = "部分建筑不可用 · 含建筑遮挡分析已禁用";
          else if (status.terrain === "loading")
            status.message = "正在连接真实地形…";
          emitStatus({ ...status });
        },
      };
      context.value = ctx;
      ctx.publish();
      const site = lake ? LAKE : CITY;
      viewer.camera.lookAt(
        Cartesian3.fromDegrees(site.longitude, site.latitude, lake ? 1900 : 30),
        new HeadingPitchRange(
          CM.toRadians(8),
          CM.toRadians(-48),
          lake ? 8500 : 2200,
        ),
      );
      viewer.camera.lookAtTransform(Matrix4.IDENTITY);
      const imagery = import.meta.env.VITE_IMAGERY_URL as string | undefined;
      if (imagery)
        viewer.imageryLayers.addImageryProvider(
          new UrlTemplateImageryProvider({
            url: imagery,
            credit: "自定义影像 · 请配置数据署名",
          }),
        );
      setup(ctx);
      cleanups.add(bindCesiumTheme(viewer, () => ui.theme));
      if (token) {
        if (!imagery)
          void createWorldImageryAsync()
            .then((provider) => {
              if (ctx.alive()) {
                viewer.imageryLayers.addImageryProvider(provider);
              }
            })
            .catch(() => {
              if (ctx.alive()) {
                status.message = "影像底图不可用 · 使用基础地形底色";
                ctx.publish();
              }
            });
        // 迟到的异步结果必须检查组件生命周期，避免向已销毁 Viewer 添加资源。
        void withTimeout(
          createWorldTerrainAsync({ requestVertexNormals: true }),
        )
          .then((terrain) => {
            if (!ctx.alive()) return;
            viewer.terrainProvider = terrain;
            status.terrain = "ready";
            status.message = "真实地形已连接";
            ctx.publish();
          })
          .catch(() => {
            if (!ctx.alive()) return;
            status.terrain = "error";
            status.message = "在线地形加载失败 · 已降级至椭球，真实分析不可用";
            ctx.publish();
          });
        if (!lake) {
          let abandoned = false;
          const pending = createOsmBuildingsAsync().then((tiles) => {
            if (abandoned || !ctx.alive()) {
              tiles.destroy();
              throw new Error("建筑加载任务已取消");
            }
            return tiles;
          });
          void withTimeout(pending)
            .then((tiles) => {
              if (!ctx.alive()) {
                tiles.destroy();
                return;
              }
              tiles.style = new Cesium3DTileStyle({
                color: "color('#a3b7ae')",
              });
              tiles.maximumScreenSpaceError = 10;
              tiles.shadows = ShadowMode.ENABLED;
              viewer.scene.primitives.add(tiles);
              ctx.buildings = tiles;
              let failed = false;
              const publish = (): void => {
                if (!ctx.alive() || failed) return;
                status.buildings = tiles.tilesLoaded ? "ready" : "loading";
                status.message = tiles.tilesLoaded
                  ? "当前视野建筑已加载 · 分析受 LOD 影响"
                  : "正在加载当前视野建筑…";
                ctx.publish();
              };
              const removeFailure = tiles.tileFailed.addEventListener(() => {
                if (ctx.alive()) {
                  failed = true;
                  status.buildings = "error";
                  status.message = "部分建筑瓦片加载失败，请重试数据";
                  ctx.publish();
                }
              });
              ctx.addCleanup(removeFailure);
              const remove = tiles.tileLoad.addEventListener(publish);
              const removeProgress =
                tiles.loadProgress.addEventListener(publish);
              ctx.addCleanup(remove);
              ctx.addCleanup(removeProgress);
              publish();
            })
            .catch(() => {
              if (!ctx.alive()) return;
              abandoned = true;
              status.buildings = "error";
              status.message = "建筑资源不可用 · 含建筑遮挡分析已禁用";
              ctx.publish();
            });
        }
      }
      cleanups.add(
        viewer.scene.renderError.addEventListener(() => {
          status.terrain = "error";
          status.message = "渲染异常，请重试数据或切换场景";
          emitStatus({ ...status });
        }),
      );
      let frames = 0,
        last = performance.now();
      const remove = viewer.scene.postRender.addEventListener(() => {
        if (document.hidden) {
          last = performance.now();
          frames = 0;
          return;
        }
        frames++;
        const now = performance.now();
        if (now - last > 750) {
          const fps = (frames * 1000) / (now - last);
          emitMetrics({
            fps,
            frameMs: 1000 / Math.max(fps, 1),
            draws: null,
            triangles: null,
            drawLabel: "Cesium 未提供稳定公开计数",
          });
          frames = 0;
          last = now;
        }
      });
      cleanups.add(remove);
      const resize = new ResizeObserver(() => {
        if (ctx.alive()) viewer.resize();
      });
      resize.observe(container.value);
      cleanups.add(() => resize.disconnect());
      const lost = (e: Event): void => {
        e.preventDefault();
        status.message = "WebGL 上下文丢失，请切换场景重试";
        status.terrain = "error";
        ctx.publish();
      };
      viewer.canvas.addEventListener("webglcontextlost", lost);
      cleanups.add(() =>
        viewer.canvas.removeEventListener("webglcontextlost", lost),
      );
    } catch (error: unknown) {
      dispose();
      emitStatus({
        terrain: "error",
        buildings: "error",
        message: error instanceof Error ? error.message : "Cesium 初始化失败",
      });
    }
  });
  function dispose(): void {
    disposed = true;
    cleanups.dispose();
    context.value = null;
  }
  onBeforeUnmount(dispose);
  return { context };
}
