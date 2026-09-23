import { onBeforeUnmount, onMounted, shallowRef } from "vue";
import * as THREE from "three";
import { useUiStore } from "../stores/ui";
import { bindThreeTheme } from "./threeTheme";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createCleanupStack } from "../utils/cleanup";
import { disposeThreeScene } from "../utils/threeResources";
import type { SceneMetrics } from "../types";
export interface ThreeContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  width: number;
  height: number;
  addCleanup: (callback: () => void) => void;
  onFrame: (callback: (time: number, delta: number) => void) => void;
  render: (() => void) | null;
}
export function useThree(
  container: { value: HTMLElement | null },
  setup: (context: ThreeContext) => void,
  metrics: (value: SceneMetrics) => void,
  failure: (message: string) => void,
): { context: ReturnType<typeof shallowRef<ThreeContext | null>> } {
  const ui = useUiStore();
  const context = shallowRef<ThreeContext | null>(null);
  const cleanups = createCleanupStack();
  let raf = 0;
  onMounted(() => {
    if (!container.value) return;
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
      cleanups.add(() => {
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.info.autoReset = false;
      container.value.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      cleanups.add(() => disposeThreeScene(scene));
      scene.background = new THREE.Color("#111e22");
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
      camera.position.set(12, 9, 15);
      const controls = new OrbitControls(camera, renderer.domElement);
      cleanups.add(() => controls.dispose());
      controls.enableDamping = true;
      controls.minDistance = 3;
      controls.maxDistance = 55;
      const callbacks: ((time: number, delta: number) => void)[] = [];
      const ctx: ThreeContext = {
        renderer,
        scene,
        camera,
        controls,
        width: 1,
        height: 1,
        addCleanup: (cb) => cleanups.add(cb),
        onFrame: (cb) => callbacks.push(cb),
        render: null,
      };
      context.value = ctx;
      const resize = new ResizeObserver(() => {
        if (!container.value) return;
        ctx.width = Math.max(1, container.value.clientWidth);
        ctx.height = Math.max(1, container.value.clientHeight);
        renderer.setSize(ctx.width, ctx.height);
        camera.aspect = ctx.width / ctx.height;
        camera.updateProjectionMatrix();
      });
      resize.observe(container.value);
      cleanups.add(() => resize.disconnect());
      setup(ctx);
      const updateTheme = bindThreeTheme(ctx, () => ui.theme);
      let previous = performance.now(),
        sample = previous,
        frames = 0,
        elapsed = 0;
      const visibility = (): void => {
        previous = performance.now();
        sample = previous;
        frames = 0;
      };
      document.addEventListener("visibilitychange", visibility);
      cleanups.add(() =>
        document.removeEventListener("visibilitychange", visibility),
      );
      const loop = (now: number): void => {
        const delta = (now - previous) / 1000;
        previous = now;
        if (!document.hidden) {
          elapsed += delta;
          renderer.info.reset();
          callbacks.forEach((cb) => cb(elapsed, delta));
          updateTheme(delta);
          controls.update();
          if (ctx.render) ctx.render();
          else renderer.render(scene, camera);
          frames++;
          if (now - sample > 700) {
            const fps = (frames * 1000) / (now - sample);
            metrics({
              fps,
              frameMs: 1000 / Math.max(fps, 1),
              draws: renderer.info.render.calls,
              triangles: renderer.info.render.triangles,
              drawLabel: "实际提交 · 全 Pass",
            });
            sample = now;
            frames = 0;
          }
        } else {
          sample = now;
          frames = 0;
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      const lost = (event: Event): void => {
        event.preventDefault();
        failure("WebGL 上下文丢失，请切换场景后重试");
      };
      renderer.domElement.addEventListener("webglcontextlost", lost);
      cleanups.add(() =>
        renderer.domElement.removeEventListener("webglcontextlost", lost),
      );
    } catch (error: unknown) {
      dispose();
      failure(error instanceof Error ? error.message : "WebGL 初始化失败");
    }
  });
  function dispose(): void {
    cancelAnimationFrame(raf);
    cleanups.dispose();
    context.value = null;
  }
  onBeforeUnmount(dispose);
  return { context };
}
