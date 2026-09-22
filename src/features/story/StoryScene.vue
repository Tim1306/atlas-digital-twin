<script setup lang="ts">
import { ref } from "vue";
import * as THREE from "three";
import { useThree } from "../../hooks/useThree";
import { setupBloom } from "../../scenes/three/bloom";
import { explodeVertex, explodeFragment } from "../../shaders/three";
import { box, person, fireEngine, pump } from "./assets";
import { createParticles } from "./particles";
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
    camera.position.set(24, 21, 28);
    controls.target.set(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xcde7ef, 0x263d2c, 2));
    const sun = new THREE.DirectionalLight(0xffedcb, 3);
    sun.position.set(12, 25, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);
    scene.add(
      box(34, 0.3, 26, 0x263b36, 0, -0.2),
      new THREE.GridHelper(34, 34, 0x39574b, 0x2c443b),
    );
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 9;
      const z = i < 3 ? -5 : 5;
      const h = 3 + (i % 3);
      scene.add(box(5, h, 4, 0x456369, x, h / 2, z));
      for (let floor = 0; floor < h; floor++)
        for (let col = 0; col < 4; col++)
          scene.add(
            box(
              0.7,
              0.55,
              0.03,
              0x82b9b3,
              x - 1.7 + col * 1.1,
              floor + 0.6,
              z + 2.02,
            ),
          );
      scene.add(box(5.2, 0.18, 4.2, 0x8b9e94, x, h + 0.1, z));
    }
    scene.add(box(32, 0.03, 2.3, 0x344146, 0, 0.02, 0));
    const water = new THREE.Mesh(
      new THREE.BoxGeometry(29, 1, 21),
      new THREE.MeshStandardMaterial({
        color: 0x348aa1,
        transparent: true,
        opacity: 0.4,
        roughness: 0.15,
      }),
    );
    water.position.y = -1;
    water.visible = props.domain === "flood";
    scene.add(water);
    const gate = box(0.25, 1.8, 3, 0xc2a467, 14, 0.9, 0);
    scene.add(gate);
    const machinery = pump();
    machinery.position.set(4, 0.3, 1);
    machinery.scale.setScalar(2);
    scene.add(machinery);
    const crew = person(props.domain === "fire" ? "firefighter" : "worker");
    crew.position.set(-4, 0.1, 1.5);
    scene.add(crew);
    const operator = person("operator");
    operator.position.set(6, 0.1, 2);
    scene.add(operator);
    const truck = fireEngine();
    truck.position.set(15, 0.1, 0);
    scene.add(truck);
    const particles = {
      rain: createParticles("rain"),
      fire: createParticles("fire"),
      smoke: createParticles("smoke"),
      water: createParticles("water"),
    };
    particles.fire.position.set(-9, 3, -5);
    particles.smoke.position.copy(particles.fire.position);
    particles.water.position.set(
      props.domain === "flood" ? 12 : -11,
      1,
      props.domain === "flood" ? 0 : -4,
    );
    if (props.domain === "flood") particles.water.rotation.y = Math.PI;
    Object.values(particles).forEach((p) => scene.add(p));
    const hot = box(5.1, 3.1, 4.1, 0xeb572a, -9, 1.5, -5);
    const hotMaterial = hot.material;
    hotMaterial.transparent = true;
    hotMaterial.opacity = 0.25;
    scene.add(hot);
    const explodeParts: THREE.ShaderMaterial[] = [];
    if (props.domain === "phm") {
      machinery.children.forEach((part, i) => {
        if (!(part instanceof THREE.Mesh)) return;
        part.material.dispose();
        const mat = new THREE.ShaderMaterial({
          vertexShader: explodeVertex,
          fragmentShader: explodeFragment,
          uniforms: {
            uAmount: { value: 0 },
            uDirection: { value: new THREE.Vector3(i - 1.5, 0, 0) },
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
      threshold: () => 0.9,
      radius: () => 1.5,
      strength: () => 0.35,
    });
    let profile = "";
    let view: CameraCommand | null = null;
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
        Object.values(particles).forEach((p) =>
          p.geometry.setDrawRange(0, q.particles),
        );
      }
      water.position.y = THREE.MathUtils.damp(
        water.position.y,
        (props.parameters.water ?? 0) * 0.35 - 0.5,
        2,
        delta,
      );
      gate.position.y = THREE.MathUtils.damp(
        gate.position.y,
        0.9 + (props.parameters.gate ?? 0) * 2,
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
        p.visible = props.particles[key] ?? false;
        p.material.uniforms.time.value = time;
      }
      if (props.camera !== view) {
        view = props.camera;
      }
      if (view) {
        camera.position.lerp(
          new THREE.Vector3(...view.position),
          Math.min(1, delta * 1.5),
        );
        controls.target.lerp(
          new THREE.Vector3(...view.target),
          Math.min(1, delta * 1.5),
        );
      }
    });
  },
  (m) => emit("fps", m.fps),
  (message) => emit("failure", message),
);
</script>
<template><div ref="container" class="story-canvas" /></template>
