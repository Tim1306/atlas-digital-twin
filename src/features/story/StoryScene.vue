<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from "vue";
import * as T from "three";
import type { ReleasePlan } from "./regional";
import { waterCityReflection } from "./worlds/waterCityReflection";
import { basinViews } from "./worlds/basinTerrain";
import { waterCityViews } from "./worlds/waterCityLayout";
import type { WaterPlan } from "./waterDispatch";
import { districtViews } from "./worlds/districtLayout";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { disposeThreeScene } from "../../utils/threeResources";
import { useI18n } from "vue-i18n";
import { useUiStore } from "../../stores/ui";
import { qualityProfiles, QualitySampler } from "./quality";
import type { Quality } from "./quality";
import type { Domain, Phase } from "./scenarios";
import { basinWorld } from "./worlds/basin";
import { districtFireWorld } from "./worlds/districtFire";
import { floodWorld } from "./worlds/flood";
import { fireWorld } from "./worlds/fire";
import { phmWorld } from "./worlds/phm";
const props = defineProps<{
  domain: Domain;
  phase: Phase;
  started: boolean;
  progress: number;
  value: number;
  severity: number;
  quality: Quality;
  autoQuality: boolean;
  view: string;
  viewRevision: number;
  strategy?: ReleasePlan;
  waterPlan?: WaterPlan;
  waveSpeed?: number;
  cutaway?: boolean;
}>();
const emit = defineEmits<{
  fps: [number];
  quality: [Quality];
  failure: [string];
  inspect: [string];
}>();
const container = ref<HTMLElement | null>(null),
  ready = ref(false),
  labels = ref<
    { id: string; label: string; x: number; y: number; visible: boolean }[]
  >([]);
const ui = useUiStore();
const { locale } = useI18n();
let destroy = () => {};
onMounted(() => {
  if (!container.value) return;
  const host = container.value,
    cleanups: (() => void)[] = [];
  destroy = () => {
    for (const dispose of cleanups.splice(0).reverse()) dispose();
  };
  try {
    const renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    cleanups.push(() => {
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    });
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.prepend(renderer.domElement);
    const basin = props.domain === "basin";
    const district = props.domain === "district-fire";
    const waterCity = props.domain === "flood";
    const large = basin || district || waterCity;
    const scene = new T.Scene();
    scene.background = new T.Color(
      basin ? 0x122932 : district ? 0x101e2b : 0x081426,
    );
    scene.fog = new T.FogExp2(
      basin ? 0x16333b : 0x071323,
      large ? 0.0012 : 0.009,
    );
    cleanups.push(() => disposeThreeScene(scene));
    const camera = new T.PerspectiveCamera(
      large ? 48 : 43,
      1,
      0.1,
      large ? 1100 : 160,
    );
    camera.position.set(29, 25, 32);
    if (basin) camera.position.copy(basinViews.overview.position);
    if (district) camera.position.copy(districtViews.overview.position);
    if (waterCity) camera.position.copy(waterCityViews.overview.position);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 2, 0);
    if (basin) controls.target.copy(basinViews.overview.target);
    if (district) controls.target.copy(districtViews.overview.target);
    if (waterCity) controls.target.copy(waterCityViews.overview.target);
    controls.minDistance = 12;
    controls.maxDistance = large ? 620 : 110;
    controls.maxPolarAngle = Math.PI * 0.47;
    cleanups.push(() => controls.dispose());
    const hemi = new T.HemisphereLight(
      basin || waterCity ? 0xc4dde1 : 0xb7d8ff,
      basin || waterCity ? 0x31463b : 0x121e3c,
      2.1,
    );
    scene.add(hemi);
    const key = new T.DirectionalLight(
      basin || waterCity ? 0xffefd3 : 0xb0d4ff,
      basin || waterCity ? 2.6 : 3.5,
    );
    key.position.set(large ? -100 : 8, large ? 170 : 22, large ? 100 : 12);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = key.shadow.camera.bottom = large ? -180 : -22;
    key.shadow.camera.right = key.shadow.camera.top = large ? 180 : 22;
    if (large) key.shadow.camera.far = 600;
    key.shadow.normalBias = 0.04;
    scene.add(key);
    cleanups.push(() => key.dispose());
    const rim = new T.DirectionalLight(
      basin || waterCity
        ? 0x8ebfc9
        : district
          ? 0xa2bec9
          : props.domain === "fire"
            ? 0xff8b53
            : 0x9179ff,
      basin || waterCity ? 0.7 : district ? 1 : 2.5,
    );
    rim.position.set(-12, 10, -10);
    scene.add(rim);
    const world = {
      flood: floodWorld,
      fire: fireWorld,
      phm: phmWorld,
      basin: basinWorld,
      "district-fire": districtFireWorld,
    }[props.domain]();
    scene.add(world.group);
    const waterReflections = waterCity
      ? waterCityReflection(scene, world.group)
      : null;
    if (waterReflections) cleanups.push(() => waterReflections.dispose());
    const stars = new Float32Array(300 * 3);
    for (let i = 0; i < 300; i++) {
      stars[i * 3] = Math.sin(i * 12.31) * 55;
      stars[i * 3 + 1] = 3 + (i % 31) * 0.8;
      stars[i * 3 + 2] = Math.cos(i * 7.53) * 55;
    }
    const dustGeometry = new T.BufferGeometry();
    dustGeometry.setAttribute("position", new T.BufferAttribute(stars, 3));
    scene.add(
      new T.Points(
        dustGeometry,
        new T.PointsMaterial({
          color: 0x6892b6,
          size: 0.04,
          transparent: true,
          opacity: 0.4,
        }),
      ),
    );
    const composer = new EffectComposer(renderer),
      renderPass = new RenderPass(scene, camera),
      bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.48, 0.65, 1.1),
      output = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloom);
    composer.addPass(output);
    cleanups.push(() => {
      renderPass.dispose();
      bloom.dispose();
      output.dispose();
      composer.dispose();
    });
    let width = 1,
      height = 1,
      ratio = 1,
      profile = "";
    function resize() {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height);
      composer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    cleanups.push(() => observer.disconnect());
    resize();
    const sampler = new QualitySampler();
    let raf = 0,
      previous = performance.now(),
      elapsed = 0,
      sampled = 0,
      frames = 0,
      lastLabel = 0;
    let viewRevision = -1,
      move = 0;
    const startPosition = new T.Vector3(),
      startTarget = new T.Vector3(),
      endPosition = new T.Vector3(),
      endTarget = new T.Vector3();
    const stop = () => {
      move = 1;
    };
    controls.addEventListener("start", stop);
    cleanups.push(() => controls.removeEventListener("start", stop));
    const lost = (event: Event) => {
      event.preventDefault();
      emit("failure", "WebGL context lost. Reload this scene to retry.");
    };
    renderer.domElement.addEventListener("webglcontextlost", lost);
    cleanups.push(() =>
      renderer.domElement.removeEventListener("webglcontextlost", lost),
    );
    const visibility = () => {
      previous = performance.now();
      sampled = 0;
      frames = 0;
    };
    document.addEventListener("visibilitychange", visibility);
    cleanups.push(() =>
      document.removeEventListener("visibilitychange", visibility),
    );
    function loop(now: number) {
      raf = requestAnimationFrame(loop);
      const raw = Math.max(0, (now - previous) / 1000);
      previous = now;
      if (document.hidden) return;
      const delta = Math.min(raw, 0.1);
      elapsed += delta;
      const quality = sampler.update(
        raw,
        props.quality,
        props.autoQuality,
        devicePixelRatio,
        renderer.capabilities.isWebGL2,
      );
      if (quality !== props.quality) emit("quality", quality);
      const q = qualityProfiles[quality];
      if (profile !== quality) {
        profile = quality;
        ratio = Math.min(devicePixelRatio, q.ratio);
        renderer.setPixelRatio(ratio);
        composer.setPixelRatio(ratio);
        renderer.shadowMap.enabled = q.shadows;
        resize();
      }
      hemi.intensity = T.MathUtils.damp(
        hemi.intensity,
        ui.theme === "day" ? 3 : 2.1,
        3,
        delta,
      );
      world.update({
        phase: props.phase,
        started: props.started,
        progress: props.progress,
        value: props.value,
        severity: props.severity,
        time: elapsed,
        delta,
        budget: q.particles,
        strategy: props.strategy,
        waterPlan: props.waterPlan,
        waveSpeed: props.waveSpeed,
        cutaway: props.cutaway,
      });
      if (viewRevision !== props.viewRevision) {
        viewRevision = props.viewRevision;
        startPosition.copy(camera.position);
        startTarget.copy(controls.target);
        move = 0;
        const anchor = world.anchors.find((a) => a.id === props.view);
        endTarget.copy(anchor?.position ?? world.focus);
        if (basin) {
          const pose = basinViews[props.view] ?? basinViews.overview;
          endTarget.copy(pose.target);
          endPosition.copy(pose.position);
        } else if (waterCity) {
          const pose = waterCityViews[props.view] ?? waterCityViews.overview;
          endTarget.copy(pose.target);
          endPosition.copy(pose.position);
        } else if (district) {
          const pose = districtViews[props.view] ?? districtViews.overview;
          endTarget.copy(pose.target);
          endPosition.copy(pose.position);
        } else if (props.view === "top") endPosition.set(0, 46, 0.1);
        else if (anchor)
          endPosition.copy(endTarget).add(new T.Vector3(15, 11, 17));
        else if (props.domain === "phm") endPosition.set(21, 16, 24);
        else if (props.domain === "fire") endPosition.set(26, 22, 28);
        else endPosition.set(25, 25, 28);
      }
      if (move < 1) {
        move = Math.min(1, move + delta / 1.6);
        const k = move * move * (3 - 2 * move);
        camera.position.lerpVectors(startPosition, endPosition, k);
        controls.target.lerpVectors(startTarget, endTarget, k);
      }
      controls.update();
      waterReflections?.render(renderer, camera, quality);
      if (q.bloom) composer.render();
      else renderer.render(scene, camera);
      if (elapsed - lastLabel > 0.08) {
        lastLabel = elapsed;
        labels.value = world.anchors.map((a) => {
          const p = a.position.clone().project(camera);
          return {
            id: a.id,
            label: locale.value === "zh" ? (a.labelZh ?? a.label) : a.label,
            x: (p.x * 0.5 + 0.5) * width,
            y: (-0.5 * p.y + 0.5) * height,
            visible: p.z < 1 && Math.abs(p.x) < 0.94 && Math.abs(p.y) < 0.85,
          };
        });
      }
      ready.value = true;
      sampled += raw;
      frames++;
      if (sampled > 0.7) {
        emit("fps", frames / sampled);
        sampled = 0;
        frames = 0;
      }
    }
    cleanups.push(() => cancelAnimationFrame(raf));
    raf = requestAnimationFrame(loop);
  } catch (error: unknown) {
    destroy();
    emit("failure", error instanceof Error ? error.message : String(error));
  }
});
onBeforeUnmount(() => destroy());
</script>
<template>
  <div ref="container" class="ops-canvas" :data-rendered="ready">
    <button
      v-for="label in labels"
      v-show="label.visible"
      :key="label.id"
      class="ops-anchor"
      :style="{ left: label.x + 'px', top: label.y + 'px' }"
      @click="emit('inspect', label.id)"
    >
      <i></i>{{ label.label }}
    </button>
  </div>
</template>
