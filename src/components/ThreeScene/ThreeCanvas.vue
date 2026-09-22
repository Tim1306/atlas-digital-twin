<script setup lang="ts">
import { useLabText } from "../../i18n/labText";
const L = useLabText();
import { ref, shallowRef, watch } from "vue";
import * as THREE from "three";
import { setupBloom } from "../../scenes/three/bloom";
import { useThree } from "../../hooks/useThree";
import type {
  SceneId,
  SceneParameters,
  SceneMetrics,
  AnalysisResult,
  ParticleUniforms,
} from "../../types";
import { seededRandom } from "../../utils/webglHelper";
import {
  particleVertex,
  particleFragment,
  explodeVertex,
  explodeFragment,
} from "../../shaders/three";
const props = defineProps<{ id: SceneId; params: SceneParameters }>();
const emit = defineEmits<{
  metrics: [value: SceneMetrics];
  result: [value: AnalysisResult];
}>();
const container = ref<HTMLElement | null>(null);
const selectedName = ref("");
// 引擎对象保持原始引用，避免 Vue 代理破坏隔离时的对象身份比较。
const selected = shallowRef<THREE.Mesh | null>(null);
const isolated = ref(false);
const number = (key: string, fallback = 0): number =>
  Number(props.params[key] ?? fallback);
const { context } = useThree(
  container,
  (ctx) => {
    const { scene, camera, renderer, controls } = ctx;
    const grid = new THREE.GridHelper(40, 40, 0x315556, 0x1b3035);
    grid.position.y = -4;
    scene.add(grid);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.6, 0.015, 8, 128),
      new THREE.MeshBasicMaterial({ color: 0x3c7771 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -3.98;
    scene.add(ring);
    const group = new THREE.Group();
    scene.add(group);
    let points: THREE.Points<
      THREE.BufferGeometry,
      THREE.ShaderMaterial
    > | null = null;
    const uniforms: ParticleUniforms = {
      uTime: { value: 0 },
      uSpeed: { value: 1 },
      uSize: { value: 5 },
      uOpacity: { value: 0.6 },
    };
    function makeParticles(): void {
      if (points) {
        group.remove(points);
        points.geometry.dispose();
        points.material.dispose();
      }
      const count = number("count", 30000);
      const random = seededRandom();
      const positions = new Float32Array(count * 3);
      const seeds = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (random() - 0.5) * 3;
        positions[i * 3 + 1] = (random() - 0.5) * 3;
        positions[i * 3 + 2] = (random() - 0.5) * 3;
        seeds[i] = random();
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3),
      );
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
      const material = new THREE.ShaderMaterial({
        uniforms: { ...uniforms },
        vertexShader: particleVertex,
        fragmentShader: particleFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      points = new THREE.Points(geometry, material);
      points.frustumCulled = false;
      group.add(points);
    }
    if (props.id === "particles" || props.id === "stress") {
      makeParticles();
      ctx.addCleanup(watch(() => props.params.count, makeParticles));
    }
    const parts: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
    if (props.id === "explode") {
      const specs: {
        name: string;
        geometry: THREE.BufferGeometry;
        position: THREE.Vector3;
        direction: THREE.Vector3;
        color: string;
      }[] = [
        {
          name: "01 · 下端盖",
          geometry: new THREE.CylinderGeometry(2.3, 2.3, 0.45, 64),
          position: new THREE.Vector3(0, -2, 0),
          direction: new THREE.Vector3(0, -1, 0),
          color: "#528a83",
        },
        {
          name: "02 · 主轴",
          geometry: new THREE.CylinderGeometry(0.45, 0.45, 4.7, 32),
          position: new THREE.Vector3(),
          direction: new THREE.Vector3(0, 0.15, 0),
          color: "#b8c8c7",
        },
        {
          name: "03 · 转子",
          geometry: new THREE.CylinderGeometry(1.55, 1.55, 2.1, 48),
          position: new THREE.Vector3(),
          direction: new THREE.Vector3(0, 0.6, 0),
          color: "#bb9050",
        },
        {
          name: "04 · 上端盖",
          geometry: new THREE.CylinderGeometry(2.3, 2.3, 0.45, 64),
          position: new THREE.Vector3(0, 2, 0),
          direction: new THREE.Vector3(0, 1.3, 0),
          color: "#528a83",
        },
      ];
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        specs.push({
          name: `${String(i + 5).padStart(2, "0")} · 定子模块`,
          geometry: new THREE.BoxGeometry(0.55, 2.8, 0.85),
          position: new THREE.Vector3(
            Math.cos(angle) * 1.95,
            0,
            Math.sin(angle) * 1.95,
          ),
          direction: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)),
          color: i % 2 ? "#658384" : "#3b6765",
        });
      }
      specs.forEach((spec) => {
        const geometry = spec.geometry;
        geometry.translate(spec.position.x, spec.position.y, spec.position.z);
        const material = new THREE.ShaderMaterial({
          vertexShader: explodeVertex,
          fragmentShader: explodeFragment,
          uniforms: {
            uAmount: { value: 0 },
            uDirection: { value: spec.direction },
            uColor: { value: new THREE.Color(spec.color) },
            uSelected: { value: 0 },
          },
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = spec.name;
        mesh.frustumCulled = false;
        group.add(mesh);
        parts.push(mesh);
      });
      camera.position.set(9, 7, 12);
      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      let down = new THREE.Vector2();
      const pointerDown = (event: PointerEvent): void => {
        down.set(event.clientX, event.clientY);
      };
      const click = (event: PointerEvent): void => {
        if (
          down.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 5
        )
          return;
        const bounds = renderer.domElement.getBoundingClientRect();
        mouse.set(
          ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
          (-(event.clientY - bounds.top) / bounds.height) * 2 + 1,
        );
        raycaster.setFromCamera(mouse, camera);
        // CPU 拾取临时同步 shader 位移；随后还原，避免双重移动。
        parts.forEach((part) => {
          part.position
            .copy(part.material.uniforms.uDirection!.value as THREE.Vector3)
            .multiplyScalar(number("amount") * 3);
          part.updateMatrixWorld(true);
        });
        const hit = raycaster.intersectObjects(
          parts.filter((p) => p.visible),
        )[0];
        parts.forEach((part) => {
          part.position.set(0, 0, 0);
          part.updateMatrixWorld(true);
          part.material.uniforms.uSelected!.value = 0;
        });
        if (hit) {
          selected.value = hit.object as THREE.Mesh;
          selectedName.value = hit.object.name;
          (
            hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
          ).material.uniforms.uSelected!.value = 1;
        }
      };
      renderer.domElement.addEventListener("pointerdown", pointerDown);
      renderer.domElement.addEventListener("pointerup", click);
      ctx.addCleanup(() => {
        renderer.domElement.removeEventListener("pointerdown", pointerDown);
        renderer.domElement.removeEventListener("pointerup", click);
      });
      ctx.addCleanup(
        watch(isolated, (value) => {
          parts.forEach((p) => (p.visible = !value || p === selected.value));
        }),
      );
    }
    if (props.id === "bloom") {
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(2.4, 1),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.05, 1.7, 1.2),
          wireframe: true,
        }),
      );
      group.add(core);
      for (let i = 0; i < 3; i++) {
        const mesh = new THREE.Mesh(
          new THREE.TorusGeometry(3.4 + i * 0.7, 0.025, 8, 160),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(0.1, 0.9 + i * 0.3, 1.3),
          }),
        );
        mesh.rotation.set(0.4 + i * 0.6, 0.3 + i * 0.8, 0);
        group.add(mesh);
      }
    }
    if (props.id === "bloom" || props.id === "stress") {
      setupBloom(ctx, {
        enabled: () => props.id === "bloom" || Boolean(props.params.bloom),
        threshold: () => number("threshold", 0.45),
        radius: () => number("radius", 2),
        strength: () => number("strength", 1.2),
      });
    }

    let testTime = 0,
      testFrames = 0;
    let previousRunning = false;
    if (props.id === "stress") {
      ctx.addCleanup(
        watch(
          () => props.params.resolution,
          () => {
            renderer.setPixelRatio(
              Math.min(window.devicePixelRatio, 1.5) * number("resolution", 1),
            );
            renderer.setSize(ctx.width, ctx.height);
          },
        ),
      );
      const stopHiddenTest = (): void => {
        if (document.hidden && props.params.running) {
          props.params.running = false;
          emit("result", {
            title: "测试已中止",
            detail: "标签页进入后台，请返回前台重新运行，避免混入后台限帧。",
          });
        }
      };
      document.addEventListener("visibilitychange", stopHiddenTest);
      ctx.addCleanup(() =>
        document.removeEventListener("visibilitychange", stopHiddenTest),
      );
      ctx.addCleanup(
        watch(
          () => [
            props.params.count,
            props.params.resolution,
            props.params.bloom,
          ],
          () => {
            if (props.params.running) {
              props.params.running = false;
              emit("result", {
                title: "负载已改变",
                detail: "请重新启动测试以保持同一轮负载一致。",
              });
            }
          },
        ),
      );
    }
    ctx.onFrame((time, delta) => {
      uniforms.uTime.value = time;
      uniforms.uSpeed.value = number("speed", 1);
      uniforms.uSize.value = number("size", 4);
      uniforms.uOpacity.value = number("opacity", 0.5);
      if (props.id === "explode") {
        parts.forEach(
          (part) => (part.material.uniforms.uAmount!.value = number("amount")),
        );
        if (props.params.rotate) group.rotation.y += delta * 0.18;
      }
      if (props.id === "bloom") {
        group.rotation.y += delta * 0.15;
        group.rotation.z = Math.sin(time * 0.15) * 0.1;
      }
      if (props.id === "stress") {
        const running = Boolean(props.params.running);
        if (points) points.visible = running;
        if (running && !previousRunning) {
          testTime = 0;
          testFrames = 0;
          emit("result", {
            title: "性能测试进行中",
            detail: "固定相机路径 · 30 秒 · 请保持标签页前台",
          });
        }
        if (running) {
          testTime += delta;
          testFrames++;
          uniforms.uTime.value = testTime;
          controls.enabled = false;
          camera.position.set(
            Math.cos(testTime * 0.18) * 14,
            7,
            Math.sin(testTime * 0.18) * 14,
          );
          camera.lookAt(0, 0, 0);
          if (testTime >= 30) {
            props.params.running = false;
            emit("result", {
              title: "性能测试完成",
              value: `${(testFrames / testTime).toFixed(1)} FPS`,
              detail: `${number("count").toLocaleString()} 粒子 · 倍率 ${number("resolution", 1)} · 辉光 ${props.params.bloom ? "开启" : "关闭"} · ${renderer.domElement.width}×${renderer.domElement.height} · ${testFrames} 帧`,
            });
          }
        } else controls.enabled = true;
        previousRunning = running;
      }
    });
  },
  (value) => emit("metrics", value),
  (message) => emit("result", { title: "渲染错误", detail: message }),
);
function reset(): void {
  if (!context.value) return;
  context.value.camera.position.set(12, 9, 15);
  context.value.controls.target.set(0, 0, 0);
  isolated.value = false;
  props.params.amount = 0;
  if (selected.value && selected.value.material instanceof THREE.ShaderMaterial)
    selected.value.material.uniforms.uSelected!.value = 0;
  selected.value = null;
  selectedName.value = "";
}
</script>
<template>
  <div ref="container" class="engine-canvas"></div>
  <div v-if="id === 'stress' && !params.running" class="canvas-note">
    <span class="eyebrow">CONTROLLED BENCHMARK</span>
    <h2>{{ L("准备好，探索性能边界。") }}</h2>
    <p>{{ L("设置右侧负载参数后，启动 30 秒压力测试。") }}</p>
  </div>
  <div v-if="id === 'explode'" class="floating-actions">
    <span>{{ L(selectedName || "点击选择零件") }}</span
    ><button v-if="selectedName" @click="isolated = !isolated">
      {{ L(isolated ? "显示全部" : "隔离零件") }}</button
    ><button @click="reset">{{ L("视角复位") }}</button>
  </div>
</template>
