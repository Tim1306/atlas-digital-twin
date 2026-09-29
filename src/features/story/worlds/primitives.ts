import * as T from "three";
import type { WaterPlan } from "../waterDispatch";
import type { ReleasePlan } from "../regional";
import type { Phase } from "../scenarios";
export interface WorldState {
  phase: Phase;
  started: boolean;
  progress: number;
  value: number;
  severity: number;
  time: number;
  delta: number;
  budget: number;
  strategy?: ReleasePlan;
  waterPlan?: WaterPlan;
  waveSpeed?: number;
  cutaway?: boolean;
}
export interface SiteAnchor {
  id: string;
  label: string;
  labelZh?: string;
  position: T.Vector3;
}
export interface StoryWorld {
  group: T.Group;
  anchors: SiteAnchor[];
  focus: T.Vector3;
  update(state: WorldState): void;
}
export const metal = (color = 0x243c58, roughness = 0.35) =>
  new T.MeshStandardMaterial({ color, metalness: 0.65, roughness });
export const glow = (color: T.ColorRepresentation, intensity = 2) =>
  new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    metalness: 0.3,
    roughness: 0.3,
  });
export function mesh(
  group: T.Group,
  geometry: T.BufferGeometry,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const item = new T.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.castShadow = true;
  item.receiveShadow = true;
  group.add(item);
  return item;
}
export function block(
  group: T.Group,
  w: number,
  h: number,
  d: number,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  return mesh(group, new T.BoxGeometry(w, h, d), material, x, y, z);
}
export function ring(
  group: T.Group,
  radius: number,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
  tube = 0.035,
) {
  const item = mesh(
    group,
    new T.TorusGeometry(radius, tube, 8, 80),
    material,
    x,
    y,
    z,
  );
  item.rotation.x = Math.PI / 2;
  return item;
}
export function pipe(
  group: T.Group,
  points: T.Vector3[],
  radius: number,
  material: T.Material,
) {
  const curve = new T.CatmullRomCurve3(points);
  mesh(group, new T.TubeGeometry(curve, 48, radius, 8, false), material);
  return curve;
}
export function route(
  group: T.Group,
  points: T.Vector3[],
  color: T.ColorRepresentation,
  count = 14,
) {
  const material = glow(color, 2.3),
    curve = pipe(group, points, 0.035, material);
  const beads = new T.InstancedMesh(
    new T.SphereGeometry(0.095, 8, 6),
    material,
    count,
  );
  group.add(beads);
  const dummy = new T.Object3D();
  return (time: number, enabled = true) => {
    beads.visible = enabled;
    for (let i = 0; i < count; i++) {
      dummy.position.copy(
        curve.getPoint(T.MathUtils.euclideanModulo(i / count + time * 0.16, 1)),
      );
      dummy.updateMatrix();
      beads.setMatrixAt(i, dummy.matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
  };
}
export function platform(accent: T.ColorRepresentation) {
  const group = new T.Group();
  mesh(
    group,
    new T.CylinderGeometry(17.5, 18, 1, 96),
    metal(0x111d32),
    0,
    -0.8,
  );
  mesh(
    group,
    new T.CylinderGeometry(17.2, 17.2, 0.12, 96),
    metal(0x192a42, 0.65),
    0,
    -0.23,
  );
  for (const r of [17.3, 17.8])
    ring(group, r, glow(accent, 1.6), 0, -0.32, 0, 0.025);
  const grid = new T.GridHelper(30, 30, 0x315878, 0x243b55);
  grid.position.y = -0.14;
  group.add(grid);
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const mark = block(
      group,
      0.07,
      0.025,
      i % 4 === 0 ? 0.55 : 0.24,
      glow(accent, 0.65),
      Math.sin(angle) * 16.8,
      -0.12,
      Math.cos(angle) * 16.8,
    );
    mark.rotation.y = angle;
  }
  return group;
}
export function building(
  group: T.Group,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
) {
  const body = metal(0x1f3a56),
    glass = new T.MeshPhysicalMaterial({
      color: 0x275779,
      metalness: 0.7,
      roughness: 0.16,
      transparent: true,
      opacity: 0.7,
    });
  block(group, w, h, d, glass, x, h / 2, z);
  for (let y = 0.1; y < h; y += 1.1)
    block(group, w + 0.14, 0.1, d + 0.14, body, x, y, z);
  for (const dx of [-w / 2, w / 2])
    for (const dz of [-d / 2, d / 2])
      block(group, 0.12, h, 0.12, metal(0x7695a9), x + dx, h / 2, z + dz);
  block(group, w + 0.4, 0.2, d + 0.4, metal(0x526c83), x, h, z);
  block(group, w * 0.55, 0.4, d * 0.5, body, x, h + 0.3, z);
  for (let y = 0.55; y < h; y += 1.1)
    block(
      group,
      w * 0.75,
      0.035,
      0.03,
      glow(0x6bc6e0, 0.65),
      x,
      y,
      z + d / 2 + 0.03,
    );
}
export function particles(
  group: T.Group,
  kind: "rain" | "flame" | "smoke" | "spray",
  color: T.ColorRepresentation,
  count = 700,
) {
  const positions = new Float32Array(count * 3),
    geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: kind === "smoke" ? T.NormalBlending : T.AdditiveBlending,
    uniforms: {
      tint: { value: new T.Color(color) },
      size: {
        value:
          kind === "smoke"
            ? 65
            : kind === "flame"
              ? 48
              : kind === "rain"
                ? 5
                : 10,
      },
      opacity: { value: 1 },
    },
    vertexShader: `uniform float size; varying float height; void main(){ vec4 p=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*p; gl_PointSize=clamp(size*24.0/-p.z,2.0,90.0); height=position.y; }`,
    fragmentShader: `uniform vec3 tint; uniform float opacity; varying float height; void main(){float d=length(gl_PointCoord-.5)*2.0; if(d>1.0)discard; float a=pow(1.0-d,2.0)*opacity; gl_FragColor=vec4(tint,a);}`,
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  group.add(points);
  return {
    points,
    update(time: number, strength: number, budget: number) {
      points.visible = strength > 0.015;
      material.uniforms.opacity.value =
        Math.min(1, strength) *
        (kind === "smoke" ? 0.06 : kind === "flame" ? 0.1 : 0.5);
      geometry.setDrawRange(0, Math.min(count, budget));
      for (let i = 0; i < count; i++) {
        const seed = ((i * 127.1) % 997) / 997,
          a = i * 2.39996;
        const life = (time * (kind === "rain" ? 0.9 : 0.35) + seed) % 1;
        if (kind === "rain") {
          positions[i * 3] = Math.sin(a) * 15;
          positions[i * 3 + 1] = (1 - life) * 16;
          positions[i * 3 + 2] = Math.cos(a) * 13;
        } else if (kind === "spray") {
          positions[i * 3] = life * 6;
          positions[i * 3 + 1] =
            Math.sin(life * Math.PI) * 3 + (seed - 0.5) * 0.5;
          positions[i * 3 + 2] = Math.sin(a) * 0.25;
        } else {
          const spread = kind === "smoke" ? 1 + life * 2.5 : 1 - life * 0.8;
          positions[i * 3] =
            Math.cos(a) * spread * (0.2 + seed) + Math.sin(time + i) * 0.15;
          positions[i * 3 + 1] = life * (kind === "smoke" ? 8 : 4);
          positions[i * 3 + 2] = Math.sin(a) * spread;
        }
      }
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
