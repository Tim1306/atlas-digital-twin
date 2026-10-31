import { buildPatrolWorld } from "./riverPatrolWorld";
import { patrolPoints, type PatrolId } from "./riverPatrol";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { RiverTour, riverTourPose, type TourStatus } from "./riverTour";
import { buildRiverWorld } from "./riverWorld";
import {
  riverCenter,
  riverBed,
  riverPreset,
  riverWave,
  immersion,
  type RiverView,
  type RiverSettings,
} from "./riverModel";
import { riverVertex, riverFragment, underwaterFragment } from "./riverShaders";
import { disposeThreeScene } from "../../utils/threeResources";
import { createCleanupStack } from "../../utils/cleanup";
export interface RiverFrame {
  moving: boolean;
  view: RiverView;
  reach: "shallows" | "pool" | "channel";
  tour: { status: TourStatus; time: number; stage: number };
  underwater: boolean;
  depth: number;
  fps: number;
  points: { id: PatrolId; x: number; y: number; visible: boolean }[];
  marker: { x: number; y: number; visible: boolean };
}
export function createRiverRenderer(
  host: HTMLElement,
  settings: () => RiverSettings,
  theme: () => string,
  onFrame: (frame: RiverFrame) => void,
  onSelect: (id: PatrolId) => void,
  onError: () => void,
) {
  const cleanup = createCleanupStack();
  const tour = new RiverTour();
  let activeView: RiverView = "overview",
    joiningTour = false;
  let disposed = false,
    frame = 0,
    elapsed = 0,
    last = 0,
    report = 0,
    frames = 0,
    previousReport = 0,
    day = theme() === "day" ? 1 : 0;
  let travel:
    | {
        eye: T.Vector3;
        target: T.Vector3;
        startEye: T.Vector3;
        startTarget: T.Vector3;
        elapsed: number;
      }
    | undefined;
  try {
    const renderer = new T.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    cleanup.add(() => {
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    });
    renderer.debug.onShaderError = () => {
      throw new Error("River shader compilation failed");
    };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    host.appendChild(renderer.domElement);
    const lost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      if (!disposed) onError();
    };
    renderer.domElement.addEventListener("webglcontextlost", lost);
    cleanup.add(() =>
      renderer.domElement.removeEventListener("webglcontextlost", lost),
    );
    const scene = new T.Scene();
    scene.background = new T.Color("#a6c6d2");
    scene.fog = new T.FogExp2("#a6c6d2", 0.0018);
    cleanup.add(() => disposeThreeScene(scene));
    const camera = new T.PerspectiveCamera(51, 1, 0.12, 1800);
    const resetFrameClock = () => {
      last = 0;
    };
    document.addEventListener("visibilitychange", resetFrameClock);
    cleanup.add(() =>
      document.removeEventListener("visibilitychange", resetFrameClock),
    );
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.minDistance = 3;
    controls.maxDistance = 700;
    controls.maxPolarAngle = Math.PI * 0.94;
    controls.enablePan = true;
    controls.addEventListener("start", () => {
      travel = undefined;
      joiningTour = false;
      tour.pause();
    });
    cleanup.add(() => controls.dispose());
    const hemi = new T.HemisphereLight("#d9efff", "#737055", 2.2);
    scene.add(hemi);
    const sun = new T.DirectionalLight("#fff1d2", 3.3);
    sun.position.set(-170, 270, -210);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -240;
    sun.shadow.camera.right = 240;
    sun.shadow.camera.top = 300;
    sun.shadow.camera.bottom = -300;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 850;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.65;
    sun.target.position.set(0, 0, 40);
    scene.add(sun, sun.target);
    cleanup.add(() => sun.shadow.dispose());
    const world = buildRiverWorld(scene);
    const patrol = buildPatrolWorld(scene);
    const surfaceGeometry = new T.PlaneGeometry(1, 1900, 72, 500);
    surfaceGeometry.rotateX(-Math.PI / 2);
    const position = surfaceGeometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const z = position.getZ(i);
      position.setX(i, riverCenter(z) + position.getX(i) * 210);
    }
    surfaceGeometry.computeVertexNormals();
    surfaceGeometry.computeBoundingSphere();
    const rawTarget = () => {
      const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
      target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
      return target;
    };
    const refraction = rawTarget(),
      main = rawTarget();
    cleanup.add(() => {
      refraction.depthTexture?.dispose();
      main.depthTexture?.dispose();
      refraction.dispose();
      main.dispose();
    });
    const reflector = new Reflector(new T.PlaneGeometry(1, 1), {
      textureWidth: 512,
      textureHeight: 512,
      multisample: 0,
      clipBias: 0.004,
    });
    reflector.rotation.x = -Math.PI / 2;
    cleanup.add(() => {
      reflector.dispose();
      reflector.geometry.dispose();
    });
    const uniforms = {
      uTime: { value: 0 },
      uLevel: { value: 0 },
      uWaves: { value: 1 },
      uUneven: { value: 0 },
      uTurbidity: { value: 0.25 },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uUnder: { value: 0 },
      uDay: { value: day },
      uReflection: { value: reflector.getRenderTarget().texture },
      uRefraction: { value: refraction.texture },
      uDepth: { value: refraction.depthTexture },
      uReflectionMatrix: { value: new T.Matrix4() },
      uPiers: { value: world.piers },
      uFogColor: { value: scene.background },
    };
    const water = new T.Mesh(
      surfaceGeometry,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: riverVertex,
        fragmentShader: riverFragment,
        side: T.DoubleSide,
      }),
    );
    water.name = "river-water";
    water.frustumCulled = false;
    water.renderOrder = 2;
    scene.add(water);
    // 目标纹理由各自的 RenderTarget 释放，避免场景遍历重复释放附件。
    cleanup.add(() => {
      scene.remove(water);
      water.geometry.dispose();
      water.material.dispose();
    });
    const postScene = new T.Scene(),
      postCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const postUniforms = {
      tScene: { value: main.texture },
      tDepth: { value: main.depthTexture },
      uUnder: uniforms.uUnder,
      uTurbidity: uniforms.uTurbidity,
      uTime: uniforms.uTime,
      uDay: uniforms.uDay,
      uNear: uniforms.uNear,
      uFar: uniforms.uFar,
      uInverseProjection: { value: camera.projectionMatrixInverse },
      uPool: { value: 0 },
    };
    const post = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: postUniforms,
        vertexShader:
          "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.);}",
        fragmentShader: underwaterFragment,
        depthTest: false,
        depthWrite: false,
      }),
    );
    postScene.add(post);
    cleanup.add(() => {
      post.geometry.dispose();
      post.material.dispose();
      postScene.clear();
    });
    const resize = () => {
      const w = host.clientWidth,
        h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const size = renderer.getDrawingBufferSize(new T.Vector2());
      main.setSize(size.x, size.y);
      refraction.setSize(
        Math.max(1, Math.round(size.x * 0.7)),
        Math.max(1, Math.round(size.y * 0.7)),
      );
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    cleanup.add(() => observer.disconnect());
    resize();
    const setView = (view: RiverView, instant = false) => {
      tour.pause();
      joiningTour = false;
      activeView = view;
      const p = riverPreset(view, settings().level),
        eye = new T.Vector3(...p.eye),
        target = new T.Vector3(...p.target);
      if (view === "overview" && camera.aspect < 1)
        eye.sub(target).multiplyScalar(1.35).add(target);
      if (instant) {
        travel = undefined;
        camera.position.copy(eye);
        controls.target.copy(target);
        controls.update();
      } else
        travel = {
          eye,
          target,
          startEye: camera.position.clone(),
          startTarget: controls.target.clone(),
          elapsed: 0,
        };
    };
    setView("overview", true);
    const tourAction = (action: "play" | "pause" | "restart" | "stop") => {
      if (action === "pause") {
        tour.pause();
        travel = undefined;
        joiningTour = false;
        return;
      }
      if (action === "stop") {
        tour.stop();
        travel = undefined;
        joiningTour = false;
        return;
      }
      if (action === "restart") tour.restart();
      else tour.play();
      const pose = riverTourPose(tour.time, settings().level);
      activeView = pose.view;
      joiningTour = true;
      travel = {
        eye: new T.Vector3(...pose.eye),
        target: new T.Vector3(...pose.target),
        startEye: camera.position.clone(),
        startTarget: controls.target.clone(),
        elapsed: 0,
      };
    };
    const seekTour = (time: number) => {
      tour.seek(time);
      travel = undefined;
      joiningTour = false;
      const pose = riverTourPose(tour.time, settings().level);
      activeView = pose.view;
      camera.position.set(...pose.eye);
      controls.target.set(...pose.target);
      controls.update();
    };

    const ray = new T.Raycaster(),
      pointer = new T.Vector2();
    let down = new T.Vector2();
    const pointerDown = (e: PointerEvent) => {
      down.set(e.clientX, e.clientY);
    };
    const pointerUp = (e: PointerEvent) => {
      if (down.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        (-(e.clientY - r.top) / r.height) * 2 + 1,
      );
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects([
        world.marker,
        ...patrol.markers.filter((m) => m.visible),
      ])[0];
      if (hit)
        onSelect(
          hit.object === world.marker ? "pier" : (hit.object.name as PatrolId),
        );
    };
    renderer.domElement.addEventListener("pointerdown", pointerDown);
    renderer.domElement.addEventListener("pointerup", pointerUp);
    cleanup.add(() => {
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
    });
    const reflectionGroup = new T.Group();
    const projected = new T.Vector3(),
      inverse = new T.Matrix4(),
      daySky = new T.Color("#779db9"),
      nightSky = new T.Color("#1b3449"),
      sky = scene.background as T.Color;
    const render = (now: number) => {
      if (disposed) return;
      frame = requestAnimationFrame(render);
      if (document.hidden) {
        last = now;
        return;
      }
      const visibleDelta = Math.max(0, last ? (now - last) / 1000 : 0);
      const dt = Math.min(0.15, visibleDelta),
        tourDelta = Math.min(1, visibleDelta);
      last = now;
      const s = settings();
      elapsed += dt * s.flow;
      day = T.MathUtils.damp(day, theme() === "day" ? 1 : 0, 2.5, dt);
      sky.copy(nightSky).lerp(daySky, day);
      (scene.fog as T.FogExp2).color.copy(sky);
      hemi.intensity = 1.5 + day * 0.8;
      sun.intensity = 1.4 + day * 1.9;
      renderer.toneMappingExposure = 1.12;
      if (tour.status === "playing" && !joiningTour) {
        tour.advance(tourDelta);
        const pose = riverTourPose(tour.time, s.level);
        activeView = pose.view;
        camera.position.set(...pose.eye);
        controls.target.set(...pose.target);
      }
      controls.enableDamping = tour.status !== "playing";
      if (travel) {
        travel.elapsed += tourDelta;
        const t = Math.min(1, travel.elapsed / 2.6),
          ease = t * t * (3 - 2 * t);
        camera.position.lerpVectors(travel.startEye, travel.eye, ease);
        controls.target.lerpVectors(travel.startTarget, travel.target, ease);
        if (t === 1) {
          travel = undefined;
          joiningTour = false;
        }
      }
      controls.update();
      if (
        Math.abs(camera.position.x) < 445 &&
        Math.abs(camera.position.z) < 995
      )
        camera.position.y = Math.max(
          camera.position.y,
          riverBed(camera.position.x, camera.position.z) + 0.65,
        );
      const height =
          s.level +
          riverWave(
            camera.position.x,
            camera.position.z,
            elapsed,
            s.waves,
            s.uneven,
          ),
        under = immersion(camera.position.y, height);
      uniforms.uTime.value = elapsed;
      uniforms.uLevel.value = s.level;
      uniforms.uWaves.value = s.waves;
      uniforms.uUneven.value = Number(s.uneven);
      uniforms.uTurbidity.value = s.turbidity;
      uniforms.uUnder.value = under;
      uniforms.uDay.value = day;
      postUniforms.uPool.value = Math.exp(
        -(((camera.position.z + 120) / 85) ** 2),
      );
      world.update(elapsed, s.level);
      patrol.update(elapsed, s.level);
      world.marker.visible = true;
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      try {
        water.visible = false;
        world.marker.visible = false;
        world.ring.visible = false;
        if (under < 0.5 && reflector.material instanceof T.ShaderMaterial) {
          reflector.position.y = s.level;
          reflector.updateMatrixWorld();
          reflector.onBeforeRender(
            renderer,
            scene,
            camera,
            reflector.geometry,
            reflector.material,
            reflectionGroup,
          );
          if (reflector.material instanceof T.ShaderMaterial) {
            const matrix = reflector.material.uniforms.textureMatrix
              .value as T.Matrix4;
            uniforms.uReflectionMatrix.value
              .copy(matrix)
              .multiply(inverse.copy(reflector.matrixWorld).invert());
          }
        }
        renderer.setRenderTarget(refraction);
        renderer.render(scene, camera);
        water.visible = true;
        world.marker.visible = true;
        world.ring.visible = true;
        renderer.setRenderTarget(main);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCamera);
      } catch {
        cancelAnimationFrame(frame);
        onError();
        return;
      }
      frames++;
      report += dt;
      if (report > 0.2) {
        projected.copy(world.marker.position).project(camera);
        onFrame({
          moving: Boolean(travel),
          view: activeView,
          reach:
            controls.target.z > 145
              ? "shallows"
              : controls.target.z < -40
                ? "pool"
                : "channel",
          tour: {
            status: tour.status,
            time: tour.time,
            stage: riverTourPose(tour.time, s.level).index,
          },
          underwater: under > 0.5,
          depth: Math.max(0, height - camera.position.y),
          fps: Math.round(
            frames / Math.max(0.001, (now - previousReport) / 1000),
          ),
          points: patrol.markers.map((m, i) => {
            const p = m.position.clone().project(camera);
            return {
              id: patrolPoints[i].id,
              x: (p.x * 0.5 + 0.5) * host.clientWidth,
              y: (-0.5 * p.y + 0.5) * host.clientHeight,
              visible:
                m.visible &&
                p.z > -1 &&
                p.z < 1 &&
                Math.abs(p.x) < 0.92 &&
                Math.abs(p.y) < 0.75,
            };
          }),
          marker: {
            x: (projected.x * 0.5 + 0.5) * host.clientWidth,
            y: (-0.5 * projected.y + 0.5) * host.clientHeight,
            visible:
              projected.z > -1 &&
              projected.z < 1 &&
              Math.abs(projected.x) < 0.96 &&
              Math.abs(projected.y) < 0.9,
          },
        });
        previousReport = now;
        frames = 0;
        report = 0;
      }
    };
    frame = requestAnimationFrame(render);
    cleanup.add(() => cancelAnimationFrame(frame));
    return {
      setView,
      setResolved: (states: Partial<Record<PatrolId, boolean>>) => {
        patrol.setResolved(states);
        renderer.shadowMap.needsUpdate = true;
      },
      tourAction,
      seekTour,
      dispose: () => {
        disposed = true;
        cleanup.dispose();
      },
    };
  } catch (error) {
    cleanup.dispose();
    throw error;
  }
}
