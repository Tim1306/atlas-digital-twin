<script setup lang="ts">
import { ref } from "vue";
import * as THREE from "three";
import { useThree } from "../../hooks/useThree";
import { setupBloom } from "../../scenes/three/bloom";
import { explodeVertex, explodeFragment } from "../../shaders/three";
import { box, person, fireEngine, pump, campusEnvironment } from "./assets";
import { batchEnvironment } from "./staticGeometry";
import { createFloodSite } from "./floodSite";
import { createFloodWater } from "./water";
import { createLayeredParticles } from "./particles";
import { qualityProfiles, QualitySampler } from "./quality";
import { useUiStore } from "../../stores/ui";
import type { CameraCommand } from "../../types/domain";
import type { Domain } from "./scripts";
const props = defineProps<{
  domain: Domain;
  parameters: Record<string, number>;
  particles: Record<string, boolean>;
  camera: CameraCommand | null;
}>();
const emit = defineEmits<{ fps: [number]; failure: [string] }>();
const container = ref<HTMLElement | null>(null);
const ui = useUiStore();
const sampler = new QualitySampler();
useThree(
  container,
  (ctx) => {
    const { scene, camera, controls, renderer } = ctx;
    scene.background = new THREE.Color("#101e21");
    scene.fog = new THREE.FogExp2("#182d3e", 0.008);
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    camera.position.set(28, 25, 32);
    controls.target.set(0, 1, 0);
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 8;
    controls.maxDistance = 65;
    scene.add(new THREE.HemisphereLight(0xcde7ef, 0x263d2c, 2));
    const sun = new THREE.DirectionalLight(0xffedcb, 3);
    sun.position.set(12, 25, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -23;
    sun.shadow.camera.right = sun.shadow.camera.top = 23;
    sun.shadow.camera.far = 80;
    sun.shadow.normalBias = 0.045;
    sun.shadow.bias = -0.0003;
    scene.add(sun);
    ctx.addCleanup(() => sun.dispose());
    scene.add(batchEnvironment(campusEnvironment()));
    const floodWater = createFloodWater();
    const water = floodWater.group;
    water.position.y = -0.4;
    water.visible = props.domain === "flood";
    scene.add(water);
    const floodSite = props.domain === "flood" ? createFloodSite() : null;
    if (floodSite) {
      scene.add(floodSite.group);
      ctx.addCleanup(() => floodSite.dispose());
      water.scale.set(4.4 / 29, 1, 6.8 / 21);
      water.position.set(11, 0.1, 0);
    }
    const channel = box(2.8, 0.08, 24, 0x49899d, 16, -0.02);
    channel.material.transparent = true;
    channel.material.opacity = 0.65;
    scene.add(channel);
    for (const z of [-1.9, 1.9])
      scene.add(
        box(
          0.55,
          props.domain === "flood" ? 1.4 : 2.7,
          0.5,
          0xa7b5b6,
          14,
          props.domain === "flood" ? 0.7 : 1.35,
          z,
        ),
      );
    scene.add(
      box(0.65, 0.2, 4.4, 0xc2ccca, 14, props.domain === "flood" ? 1.4 : 2.7),
    );
    const gate = box(
      0.25,
      props.domain === "flood" ? 0.7 : 1.8,
      3,
      0xc2a467,
      14,
      0.9,
      0,
    );
    scene.add(gate);
    const machinery = pump();
    machinery.position.set(
      props.domain === "flood" ? 11 : 4,
      0.3,
      props.domain === "flood" ? -1.3 : 1,
    );
    machinery.scale.setScalar(props.domain === "flood" ? 0.85 : 2);
    scene.add(machinery);
    const crew = person(props.domain === "fire" ? "firefighter" : "worker");
    crew.position.set(
      props.domain === "phm" ? 2.6 : -6.5,
      0.1,
      props.domain === "phm" ? 0.2 : -1.8,
    );
    scene.add(crew);
    const operator = person("operator");
    operator.position.set(6, 0.1, 2);
    scene.add(operator);
    const truck = fireEngine();
    truck.position.set(15, 0.1, 0);
    truck.rotation.y = -Math.PI / 2;
    scene.add(truck);
    const particles = {
      rain: createLayeredParticles("rain"),
      fire: createLayeredParticles("fire"),
      smoke: createLayeredParticles("smoke"),
      water: createLayeredParticles("water"),
    };
    particles.fire.group.position.set(-9, 2.7, -3.8);
    particles.smoke.group.position.copy(particles.fire.group.position);
    particles.water.group.position.set(
      props.domain === "flood" ? 14.2 : -11,
      props.domain === "flood" ? -0.1 : 1,
      props.domain === "flood" ? 0 : -4,
    );
    if (props.domain === "flood") particles.water.group.scale.x = 0.43;
    Object.values(particles).forEach((p) => scene.add(p.group));
    const firelight = new THREE.PointLight(0xff8637, 0, 14, 2);
    firelight.position.set(-9, 4, -3);
    scene.add(firelight);
    const hot = box(5.1, 3.1, 4.1, 0xeb572a, -9, 1.5, -5);
    const hotMaterial = hot.material;
    hotMaterial.transparent = true;
    hotMaterial.opacity = 0.08;
    hotMaterial.depthWrite = false;
    hotMaterial.emissive.set(0xe66427);
    hotMaterial.emissiveIntensity = 0.3;
    scene.add(hot);
    const explodeParts: THREE.ShaderMaterial[] = [];
    if (props.domain === "phm") {
      machinery.children.forEach((part, i) => {
        if (!(part instanceof THREE.Mesh)) return;
        part.material.dispose();
        // 位移转入零件局部空间，旋转圆柱仍沿装配轴展开。
        const direction = new THREE.Vector3(
          i === 0 ? 0 : (i - 2) * 0.25,
          0,
          0,
        ).applyQuaternion(part.quaternion.clone().invert());
        const mat = new THREE.ShaderMaterial({
          vertexShader: explodeVertex,
          fragmentShader: explodeFragment,
          uniforms: {
            uAmount: { value: 0 },
            uDirection: {
              value: direction,
            },
            uColor: { value: new THREE.Color(i === 1 ? 0xe4b765 : 0x75b6a2) },
            uSelected: { value: 0 },
          },
        });
        part.material = mat;
        explodeParts.push(mat);
      });
    }
    setupBloom(ctx, {
      enabled: () => qualityProfiles[ui.quality].bloom,
      threshold: () => 1.1,
      radius: () => 1.5,
      strength: () => (ui.theme === "day" ? 0.12 : 0.26),
    });
    let profile = "";
    let view: CameraCommand | null = null;
    let cameraElapsed = 0;
    let cameraMoving = false;
    const cameraStart = new THREE.Vector3();
    const targetStart = new THREE.Vector3();
    const cameraEnd = new THREE.Vector3(28, 25, 32);
    const targetEnd = new THREE.Vector3(0, 1, 0);
    const stopCamera = () => {
      cameraMoving = false;
    };
    controls.addEventListener("start", stopCamera);
    ctx.addCleanup(() => controls.removeEventListener("start", stopCamera));
    ctx.onFrame((time, delta) => {
      ui.quality = sampler.update(
        delta,
        ui.quality,
        ui.autoQuality,
        window.devicePixelRatio,
        renderer.capabilities.isWebGL2,
      );
      const q = qualityProfiles[ui.quality];
      if (profile !== ui.quality) {
        profile = ui.quality;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.ratio));
        renderer.setSize(ctx.width, ctx.height);
        renderer.shadowMap.enabled = q.shadows;
      }
      if (water.visible) floodWater.update(time);
      floodSite?.update(
        time,
        props.parameters.waterLevel ?? 2.8,
        props.particles.water ?? false,
      );
      firelight.intensity = THREE.MathUtils.damp(
        firelight.intensity,
        props.particles.fire ? 24 + Math.sin(time * 13) * 5 : 0,
        3,
        delta,
      );
      water.position.y = THREE.MathUtils.damp(
        water.position.y,
        props.domain === "flood"
          ? (props.parameters.waterLevel ?? 2.8) * 0.22
          : (props.parameters.water ?? 0) * 0.35 - 0.5,
        2,
        delta,
      );
      gate.position.y = THREE.MathUtils.damp(
        gate.position.y,
        (props.domain === "flood" ? 0.4 : 0.9) +
          (props.parameters.gate ?? 0) * (props.domain === "flood" ? 0.7 : 2),
        2,
        delta,
      );
      hot.visible = Boolean(props.parameters.heat);
      truck.visible = props.domain === "fire";
      truck.position.x = THREE.MathUtils.damp(
        truck.position.x,
        props.parameters.vehicle ? 0 : 15,
        1,
        delta,
      );
      crew.visible = Boolean(props.parameters.crew);
      explodeParts.forEach((m) => {
        m.uniforms.uAmount.value = THREE.MathUtils.damp(
          Number(m.uniforms.uAmount.value),
          props.parameters.explode ?? 0,
          2,
          delta,
        );
      });
      for (const [key, p] of Object.entries(particles)) {
        p.update(time, delta, props.particles[key] ?? false, q.particles);
      }
      if (props.camera !== view) {
        view = props.camera;
        cameraStart.copy(camera.position);
        targetStart.copy(controls.target);
        cameraEnd.set(...(view?.position ?? [28, 25, 32]));
        targetEnd.set(...(view?.target ?? [0, 1, 0]));
        cameraElapsed = 0;
        cameraMoving = true;
      }
      if (cameraMoving) {
        cameraElapsed = Math.min(1, cameraElapsed + delta / 2.8);
        const ease = cameraElapsed * cameraElapsed * (3 - 2 * cameraElapsed);
        camera.position.lerpVectors(cameraStart, cameraEnd, ease);
        controls.target.lerpVectors(targetStart, targetEnd, ease);
        if (cameraElapsed === 1) cameraMoving = false;
      }
    });
  },
  (m) => emit("fps", m.fps),
  (message) => emit("failure", message),
);
</script>
<template><div ref="container" class="story-canvas" /></template>
