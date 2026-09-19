import * as THREE from "three";
import type { ThreeContext } from "../../hooks/useThree";
import {
  quadVertex,
  extractFragment,
  blurFragment,
  compositeFragment,
} from "../../shaders/three";

export function setupBloom(
  ctx: ThreeContext,
  options: {
    enabled: () => boolean;
    threshold: () => number;
    radius: () => number;
    strength: () => number;
  },
): void {
  const { renderer, scene, camera } = ctx;
  const targetOptions = { type: THREE.HalfFloatType, depthBuffer: true };
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, targetOptions);
  const bright = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });
  const horizontal = bright.clone();
  const vertical = bright.clone();
  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new THREE.PlaneGeometry(2, 2);
  const extract = new THREE.ShaderMaterial({
    vertexShader: quadVertex,
    fragmentShader: extractFragment,
    uniforms: {
      uTexture: { value: sceneTarget.texture },
      uThreshold: { value: 0.65 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const blur = new THREE.ShaderMaterial({
    vertexShader: quadVertex,
    fragmentShader: blurFragment,
    uniforms: {
      uTexture: { value: bright.texture },
      uDirection: { value: new THREE.Vector2() },
    },
    depthTest: false,
    depthWrite: false,
  });
  const composite = new THREE.ShaderMaterial({
    vertexShader: quadVertex,
    fragmentShader: compositeFragment,
    uniforms: {
      uScene: { value: sceneTarget.texture },
      uBloom: { value: vertical.texture },
      uStrength: { value: 1.2 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(geometry, extract);
  quadScene.add(quad);
  const size = new THREE.Vector2();
  let width = 0,
    height = 0;
  ctx.render = () => {
    if (!options.enabled()) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    renderer.getDrawingBufferSize(size);
    if (size.x !== width || size.y !== height) {
      width = size.x;
      height = size.y;
      sceneTarget.setSize(width, height);
      [bright, horizontal, vertical].forEach((t) =>
        t.setSize(
          Math.max(1, Math.floor(width / 2)),
          Math.max(1, Math.floor(height / 2)),
        ),
      );
    }
    renderer.setRenderTarget(sceneTarget);
    renderer.render(scene, camera);
    extract.uniforms.uThreshold!.value = options.threshold();
    quad.material = extract;
    renderer.setRenderTarget(bright);
    renderer.render(quadScene, quadCamera);
    const radius = options.radius();
    quad.material = blur;
    blur.uniforms.uTexture!.value = bright.texture;
    (blur.uniforms.uDirection!.value as THREE.Vector2).set(
      radius / bright.width,
      0,
    );
    renderer.setRenderTarget(horizontal);
    renderer.render(quadScene, quadCamera);
    blur.uniforms.uTexture!.value = horizontal.texture;
    (blur.uniforms.uDirection!.value as THREE.Vector2).set(
      0,
      radius / bright.height,
    );
    renderer.setRenderTarget(vertical);
    renderer.render(quadScene, quadCamera);
    quad.material = composite;
    composite.uniforms.uStrength!.value = options.strength();
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCamera);
  };
  ctx.addCleanup(() => {
    [sceneTarget, bright, horizontal, vertical].forEach((t) => t.dispose());
    [extract, blur, composite].forEach((m) => m.dispose());
    geometry.dispose();
  });
}
