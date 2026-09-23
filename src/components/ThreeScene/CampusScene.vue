<script setup lang="ts">
import { useLabText } from "../../i18n/labText";
const L = useLabText();
import { ref } from "vue";
import * as THREE from "three";
import { useIncident } from "../../hooks/useIncident";
import { useThree } from "../../hooks/useThree";
import {
  campusVertex,
  facadeFragment,
  campusFlowFragment,
} from "../../shaders/three/campus";
import type {
  SceneParameters,
  SceneMetrics,
  AnalysisResult,
} from "../../types";
interface Building {
  name: string;
  use: string;
  floors: number;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}
interface FacadeUniforms {
  [key: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uNight: THREE.IUniform<number>;
  uScan: THREE.IUniform<number>;
  uSelected: THREE.IUniform<number>;
  uGrid: THREE.IUniform<THREE.Vector2>;
}
const props = defineProps<{ params: SceneParameters }>();
const emit = defineEmits<{
  metrics: [value: SceneMetrics];
  result: [value: AnalysisResult];
}>();
const container = ref<HTMLElement | null>(null);
const selected = ref<Building | null>(null);
const error = ref("");
const buildings: Building[] = [
  {
    name: "A1 · 创新中心",
    use: "研发办公",
    floors: 24,
    x: -8,
    z: -7,
    w: 4.5,
    d: 4.5,
    h: 13,
  },
  {
    name: "A2 · 数字研发",
    use: "联合实验室",
    floors: 18,
    x: -2,
    z: -8,
    w: 3.8,
    d: 4,
    h: 10,
  },
  {
    name: "B1 · 企业总部",
    use: "总部办公",
    floors: 16,
    x: 7,
    z: -7,
    w: 6,
    d: 4,
    h: 8,
  },
  {
    name: "B2 · 孵化基地",
    use: "企业孵化",
    floors: 10,
    x: 8,
    z: 2,
    w: 5,
    d: 4,
    h: 5.5,
  },
  {
    name: "C1 · 人才公寓",
    use: "人才服务",
    floors: 14,
    x: -9,
    z: 5,
    w: 3.4,
    d: 5,
    h: 7.5,
  },
  {
    name: "C2 · 人才公寓",
    use: "人才服务",
    floors: 14,
    x: -4,
    z: 6,
    w: 3.4,
    d: 5,
    h: 7.5,
  },
  {
    name: "D1 · 展览中心",
    use: "公共展厅",
    floors: 3,
    x: 6,
    z: 9,
    w: 6,
    d: 3,
    h: 2,
  },
];
let choose: (index: number, focus: boolean) => void = () => {};
let resetCamera: () => void = () => {};
const {
  incidentStage,
  autoDemo,
  active: incidentActive,
  alarm,
  resetAlarm,
  advanceIncident,
  toggleDemo,
} = useIncident(
  (result) => emit("result", result),
  () => choose(3, true),
);
useThree(
  container,
  (ctx) => {
    const { scene, camera, controls, renderer } = ctx;
    camera.far = 250;
    camera.updateProjectionMatrix();
    controls.maxDistance = 85;
    controls.maxPolarAngle = Math.PI * 0.48;
    resetCamera = () => {
      camera.position.set(33, 30, 36);
      controls.target.set(0, 3, 0);
    };
    resetCamera();
    scene.fog = new THREE.FogExp2("#111e22", 0.006);
    const hemi = new THREE.HemisphereLight("#c1e8f2", "#344338", 2);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight("#ffe4bd", 3);
    sun.position.set(15, 30, 10);
    scene.add(sun);
    const mat = (color: string, metalness = 0): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness });
    const concrete = mat("#788c91"),
      road = mat("#202e33"),
      grass = mat("#294c40"),
      trunk = mat("#5b4b36"),
      leaves = mat("#47705b");
    function box(
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      m: THREE.Material,
    ): THREE.Mesh {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      return mesh;
    }
    box(33, 0.8, 30, 0, -0.5, 0, mat("#22383d"));
    box(32, 0.15, 29, 0, 0, 0, concrete);
    box(31, 0.05, 2.2, 0, 0.12, -1, road);
    box(2.2, 0.05, 28, 1.5, 0.12, 0, road);
    box(31, 0.05, 1.7, 0, 0.12, -12.8, road);
    box(31, 0.05, 1.7, 0, 0.12, 12.8, road);
    // 行道线与停车位以真实几何生成；不会依赖在线贴图。
    const paint = mat("#b2beb0");
    for (let x = -14; x < 15; x += 2) box(0.7, 0.025, 0.06, x, 0.16, -1, paint);
    for (let z = -11; z < 12; z += 2)
      box(0.06, 0.025, 0.7, 1.5, 0.16, z, paint);
    const facadeMaterials: THREE.ShaderMaterial[] = [];
    const pickMeshes: THREE.Mesh[] = [];
    buildings.forEach((b, i) => {
      box(b.w + 0.6, 0.45, b.d + 0.6, b.x, 0.3, b.z, concrete);
      const uniforms: FacadeUniforms = {
        uTime: { value: 0 },
        uNight: { value: 1 },
        uScan: { value: 1 },
        uSelected: { value: 0 },
        uGrid: { value: new THREE.Vector2(Math.round(b.w * 2), b.floors) },
      };
      const material = new THREE.ShaderMaterial({
        vertexShader: campusVertex,
        fragmentShader: facadeFragment,
        uniforms,
      });
      facadeMaterials.push(material);
      const mesh = box(b.w, b.h, b.d, b.x, b.h / 2 + 0.5, b.z, material);
      mesh.userData.index = i;
      pickMeshes.push(mesh);
      box(b.w + 0.15, 0.18, b.d + 0.15, b.x, b.h + 0.6, b.z, concrete);
      box(b.w * 0.45, 0.55, b.d * 0.45, b.x, b.h + 0.9, b.z, mat("#4f656b"));
      // 水平金属楼层带与竖向结构柱，使轮廓不只是一整块盒体。
      for (let y = 1; y < b.h; y += 1.6)
        box(b.w + 0.08, 0.07, b.d + 0.08, b.x, y + 0.5, b.z, concrete);
      for (const dx of [-1, 1])
        for (const dz of [-1, 1])
          box(
            0.1,
            b.h,
            0.1,
            b.x + (dx * b.w) / 2,
            b.h / 2 + 0.5,
            b.z + (dz * b.d) / 2,
            concrete,
          );
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry),
        new THREE.LineBasicMaterial({
          color: "#70b4bc",
          transparent: true,
          opacity: 0.35,
        }),
      );
      edges.position.copy(mesh.position);
      scene.add(edges);
    });
    box(5, 0.08, 5, 7, 0.15, 5.8, grass);
    for (let i = 0; i < 34; i++) {
      const x = i < 17 ? -14.4 : 14.4,
        z = -11.5 + (i % 17) * 1.4;
      box(0.12, 0.7, 0.12, x, 0.5, z, trunk);
      const crown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.55, 1),
        leaves,
      );
      crown.position.set(x, 1.1, z);
      scene.add(crown);
    }
    // 中央景观水池与环形步道。
    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.12, 48),
      mat("#285c66", 0.5),
    );
    pool.position.set(-4, 0.19, 0.9);
    scene.add(pool);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.12, 8, 64),
      concrete,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.copy(pool.position);
    scene.add(rim);
    const flowMat = new THREE.ShaderMaterial({
      vertexShader: campusVertex,
      fragmentShader: campusFlowFragment,
      uniforms: { uTime: { value: 0 }, uFence: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fenceMat = flowMat.clone();
    fenceMat.uniforms.uFence!.value = 1;
    const paths = new THREE.Group(),
      fences = new THREE.Group();
    scene.add(paths, fences);
    for (const z of [-1.6, -0.4]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(30, 0.09), flowMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(0, 0.18, z);
      paths.add(p);
    }
    for (const [x, z, w, angle] of [
      [0, -14, 31, 0],
      [0, 14, 31, 0],
      [-15.5, 0, 28, Math.PI / 2],
      [15.5, 0, 28, Math.PI / 2],
    ]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w!, 2), fenceMat);
      p.position.set(x!, 1, z!);
      p.rotation.y = angle!;
      fences.add(p);
    }
    const marker = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.2, 4),
      new THREE.MeshBasicMaterial({ color: "#ff9c61" }),
    );
    marker.position.set(8, 7.4, 2);
    scene.add(marker);
    choose = (index, focus) => {
      const b = buildings[index];
      if (!b) return;
      selected.value = b;
      facadeMaterials.forEach((m, i) => {
        m.uniforms.uSelected!.value = Number(i === index);
      });
      if (focus) {
        controls.target.set(b.x, b.h * 0.5, b.z);
        camera.position.set(b.x + 15, b.h + 12, b.z + 18);
      }
      emit("result", {
        title: b.name,
        detail: `${b.use} · ${b.floors} 层 · 模拟建筑属性${index === 3 ? (incidentStage.value === "resolved" ? " · 火警已处置" : " · 烟感火警演示") : ""}`,
        value: `${Math.round(b.w * b.d * b.floors * 100)} m²`,
      });
    };
    const ray = new THREE.Raycaster(),
      pointer = new THREE.Vector2();
    let startX = 0,
      startY = 0;
    const down = (e: PointerEvent): void => {
      startX = e.clientX;
      startY = e.clientY;
    };
    const click = (e: PointerEvent): void => {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        (-(e.clientY - r.top) / r.height) * 2 + 1,
      );
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(pickMeshes)[0];
      if (hit) choose(Number(hit.object.userData.index), false);
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointerup", click);
    ctx.addCleanup(() => {
      renderer.domElement.removeEventListener("pointerdown", down);
      renderer.domElement.removeEventListener("pointerup", click);
    });
    let animation = 0;
    ctx.onFrame((_time, delta) => {
      animation += delta * Number(props.params.speed);
      const night = Boolean(props.params.night);
      (scene.background as THREE.Color).set(night ? "#111e22" : "#435b64");
      if (scene.fog instanceof THREE.FogExp2)
        scene.fog.color.copy(scene.background as THREE.Color);
      hemi.intensity = night ? 1 : 2.4;
      sun.intensity = night ? 1.4 : 3;
      facadeMaterials.forEach((m) => {
        m.uniforms.uTime!.value = animation;
        m.uniforms.uNight!.value = Number(night);
        m.uniforms.uScan!.value = Number(props.params.scan);
      });
      flowMat.uniforms.uTime!.value = animation;
      fenceMat.uniforms.uTime!.value = animation;
      paths.visible = Boolean(props.params.flow);
      fences.visible = Boolean(props.params.fence);
      marker.visible = incidentActive.value;
      marker.rotation.y = animation;
      marker.position.y = 7.4 + Math.sin(animation * 2) * 0.25;
    });
  },
  (m) => emit("metrics", m),
  (message) => {
    error.value = message;
  },
);
</script>
<template>
  <div ref="container" class="engine-canvas"></div>
  <div class="campus-info">
    <span>{{ L("杭州科创园区风格 · 模拟场景") }}</span
    ><strong>{{ L("云栖 · 智慧园区") }}</strong>
    <p>{{ L("07 栋建筑　/　研发 · 办公 · 人才服务") }}</p>
  </div>
  <div class="campus-selection">
    <span :class="{ resolved: incidentStage === 'resolved' }">{{
      L(
        incidentStage === "idle"
          ? "● 当前无活动警情"
          : incidentStage === "resolved"
            ? "● 火警已处置完成"
            : "● 1 条烟感火警",
      )
    }}</span>
    <p>
      {{
        L(
          selected
            ? selected.name + " · " + selected.use
            : "点击楼宇查看属性 · 拖动旋转 · 滚轮缩放",
        )
      }}
    </p>
    <p v-if="error">{{ L(error) }}</p>
  </div>
  <div class="incident-card">
    <div class="incident-head">
      <span>{{ L("火警处置演示") }}</span
      ><strong>{{
        L(
          incidentStage === "idle"
            ? "待开始"
            : incidentStage === "resolved"
              ? "已完成"
              : "处理中",
        )
      }}</strong>
    </div>
    <div class="incident-location">{{ L("B2 栋 2 楼 · 烟感报警") }}</div>
    <div class="incident-steps">
      <span :class="{ active: incidentStage !== 'idle' }">{{ L("发现") }}</span>
      <span
        :class="{
          active: ['confirmed', 'dispatched', 'arrived', 'resolved'].includes(
            incidentStage,
          ),
        }"
        >{{ L("确认") }}</span
      >
      <span
        :class="{
          active: ['dispatched', 'arrived', 'resolved'].includes(incidentStage),
        }"
        >{{ L("通报") }}</span
      >
      <span
        :class="{ active: ['arrived', 'resolved'].includes(incidentStage) }"
        >{{ L("到场") }}</span
      >
      <span :class="{ active: incidentStage === 'resolved' }">{{
        L("完成")
      }}</span>
    </div>
    <div class="incident-metrics">
      <span
        >{{ L("确认") }}<b>{{ L("45 秒") }}</b></span
      ><span
        >{{ L("到场") }}<b>{{ L("3分20秒") }}</b></span
      ><span>{{ L("设施在线") }}<b>98.6%</b></span>
    </div>
    <div class="campus-actions">
      <button @click="resetCamera">{{ L("全园视角") }}</button
      ><label class="demo-toggle"
        ><input
          v-model="autoDemo"
          type="checkbox"
          @change="toggleDemo"
        /><span>{{ L("自动演示") }}</span></label
      ><button @click="alarm">{{ L("模拟烟感报警") }}</button
      ><button
        v-if="incidentStage !== 'idle' && incidentStage !== 'resolved'"
        @click="advanceIncident"
      >
        {{
          L(
            incidentStage === "alarm"
              ? "确认火警"
              : incidentStage === "confirmed"
                ? "通知并派单"
                : incidentStage === "dispatched"
                  ? "确认到场"
                  : "解除警情",
          )
        }}</button
      ><button v-else-if="incidentStage === 'resolved'" @click="resetAlarm">
        {{ L("重置演示") }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.campus-info {
  position: absolute;
  left: 32px;
  top: 112px;
  pointer-events: none;
  color: var(--text);
}
.incident-card {
  position: absolute;
  right: 28px;
  top: 112px;
  width: 260px;
  padding: 14px;
  color: var(--text);
  background: var(--glass);
  border: 1px solid var(--line);
  border-radius: 7px;
  backdrop-filter: blur(12px);
}
.demo-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text);
  font-size: 10px;
  cursor: pointer;
}
.demo-toggle input {
  accent-color: var(--accent);
}
.incident-head,
.incident-metrics {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}
.incident-head {
  font-size: 12px;
}
.incident-head strong {
  color: var(--warning);
  font-size: 11px;
}
.incident-location {
  margin: 10px 0 12px;
  color: var(--warning);
  font-size: 12px;
}
.incident-steps {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--muted);
}
.incident-steps span.active {
  color: var(--text);
}
.incident-metrics {
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 9px;
}
.incident-metrics b {
  display: block;
  margin-top: 3px;
  color: var(--text);
  font-size: 11px;
  font-weight: 500;
}
.campus-info span {
  font-size: 10px;
  letter-spacing: 2px;
  color: var(--text);
}
.campus-info strong {
  display: block;
  font-size: 25px;
  margin: 9px 0;
  font-weight: 500;
}
.campus-info p {
  font-size: 11px;
  color: var(--muted);
}
.campus-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
.campus-actions button {
  border: 1px solid var(--line);
  background: var(--glass);
  color: var(--text);
  border-radius: 6px;
  padding: 10px 14px;
  cursor: pointer;
  font-size: 11px;
}
.campus-actions button:hover {
  background: var(--panel);
}
.campus-selection {
  position: absolute;
  right: 22px;
  bottom: 92px;
  text-align: right;
  color: var(--muted);
  font-size: 11px;
  pointer-events: none;
}
.campus-selection span {
  color: var(--warning);
}
.campus-selection span.resolved {
  color: var(--text);
}
@media (max-width: 650px) {
  .campus-info {
    left: 16px;
  }
  .campus-info strong {
    font-size: 19px;
  }
  .incident-card {
    top: 212px;
    right: 12px;
    width: min(260px, calc(100% - 24px));
  }
  .campus-selection {
    bottom: 88px;
    max-width: 210px;
  }
}
</style>
