import * as T from "three";
import {
  block,
  mesh,
  metal,
  glow,
  building,
  pipe,
  route,
  ring,
  particles,
} from "./primitives";
import type { StoryWorld } from "./primitives";
import { basinImpact } from "../regional";
export function basinWorld(): StoryWorld {
  const group = new T.Group(),
    ground = new T.PlaneGeometry(48, 42, 100, 90);
  ground.rotateX(-Math.PI / 2);
  const heights = ground.attributes.position,
    colors: number[] = [];
  for (let i = 0; i < heights.count; i++) {
    const x = heights.getX(i),
      z = heights.getZ(i);
    const hills =
      7 * Math.exp(-((x + 19) ** 2 + (z + 12) ** 2) / 42) +
      5 * Math.exp(-((x + 8) ** 2 + (z + 19) ** 2) / 25) +
      4 * Math.exp(-((x - 13) ** 2 + (z + 15) ** 2) / 40);
    const lakeDistance = Math.hypot((x + 11) / 1.05, z + 8);
    const shore = T.MathUtils.smoothstep(lakeDistance, 6, 8);
    const h =
      0.12 +
      hills * shore * (0.85 + 0.15 * Math.sin(x * 1.3) * Math.cos(z * 0.8));
    heights.setY(i, h);
    const c = new T.Color().setHSL(0.47 - h * 0.012, 0.25, 0.15 + h * 0.018);
    colors.push(c.r, c.g, c.b);
  }
  ground.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  mesh(
    group,
    ground,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.08,
    }),
  );
  block(group, 48, 0.85, 42, metal(0x15283a), 0, -0.4);
  for (const z of [-21, 21])
    block(group, 48, 0.025, 0.035, glow(0x56cbd7, 0.8), 0, 0.06, z);
  for (const x of [-24, 24])
    block(group, 0.035, 0.025, 42, glow(0x56cbd7, 0.8), x, 0.06, 0);
  const waterMaterial = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `uniform float time; varying vec3 p; void main(){p=position;vec3 q=position;q.y+=.045*sin(q.x*2.0+time*1.5)+.025*cos(q.z*3.0-time);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);}`,
    fragmentShader: `uniform float time;varying vec3 p;void main(){float streak=pow(max(0.0,sin(p.x*5.0+p.z*3.0-time*2.0)),12.0);gl_FragColor=vec4(vec3(.025,.24,.33)+streak*vec3(.07,.25,.3),.92);}`,
  });
  const lakeGeometry = new T.CircleGeometry(7, 80);
  lakeGeometry.rotateX(-Math.PI / 2);
  const lake = mesh(group, lakeGeometry, waterMaterial, -11, 1, -8);
  lake.scale.set(1.05, 1, 1);
  const riverCurve = new T.CatmullRomCurve3([
    new T.Vector3(-3, 0.22, -7),
    new T.Vector3(1, 0.22, -4),
    new T.Vector3(2, 0.22, 1),
    new T.Vector3(6, 0.22, 6),
    new T.Vector3(9, 0.22, 12),
    new T.Vector3(17, 0.22, 20),
  ]);
  const riverPoints = riverCurve.getPoints(100),
    riverGeometry = new T.BufferGeometry(),
    vertices: number[] = [],
    indices: number[] = [];
  riverPoints.forEach((p, i) => {
    const direction = riverCurve.getTangent(i / 100),
      normal = new T.Vector3(-direction.z, 0, direction.x);
    for (const side of [-1, 1]) {
      const v = p.clone().addScaledVector(normal, side * 1.15);
      vertices.push(v.x, v.y, v.z);
    }
    if (i < 100) {
      const n = i * 2;
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  });
  riverGeometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(vertices, 3),
  );
  riverGeometry.setIndex(indices);
  riverGeometry.computeVertexNormals();
  const river = mesh(group, riverGeometry, waterMaterial);
  const floodFlow = route(
    group,
    riverPoints.map((p) => p.clone().add(new T.Vector3(0, 0.12, 0))),
    0x6bdef0,
    30,
  );
  const concrete = metal(0x708695, 0.65),
    gates: T.Mesh[] = [];
  block(group, 1, 3.5, 12, concrete, -3.7, 1.7, -8);
  block(group, 1.7, 0.25, 12.7, metal(0xa0b4ba), -3.7, 3.6, -8);
  for (const z of [-12, -8, -4]) {
    const gate = block(group, 0.15, 2, 2.1, metal(0x286176), -3.12, 1.5, z);
    gates.push(gate);
    block(group, 0.16, 1.3, 0.16, glow(0x81dce5, 0.65), -3.7, 4.1, z);
  }
  const release = particles(group, "spray", 0x8cebff, 500);
  release.points.position.set(-3, 1.2, -8);
  release.points.rotation.y = -0.2;
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 4; col++) {
      const x = 8 + col * 3.4,
        z = -1 + row * 4;
      building(group, x, z, 2.1, 2.2, 2.1 + ((col + row) % 3) * 0.7);
    }
  for (const z of [-3, 3, 7, 11])
    block(group, 17, 0.06, 0.8, metal(0x2e4257), 13, 0.21, z);
  block(group, 0.85, 0.06, 17, metal(0x2e4257), 14, 0.21, 4);
  block(group, 6, 0.12, 4, metal(0x1e3b50), 4, 0.19, 12);
  block(group, 5, 0.1, 0.9, metal(0x132539), 4, 0.24, 12);
  const inundation = block(
    group,
    12,
    0.09,
    11,
    new T.MeshBasicMaterial({
      color: 0x239fd6,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
    10,
    0.35,
    6,
  );
  const pump = mesh(
    group,
    new T.CylinderGeometry(0.6, 0.6, 1, 24),
    metal(0x4b95a4),
    4,
    0.7,
    11,
  );
  const rotor = ring(group, 0.45, glow(0x60f5dd), 4, 1.3, 11, 0.06);
  pipe(
    group,
    [
      new T.Vector3(4, 0.5, 12),
      new T.Vector3(5, 1.1, 12),
      new T.Vector3(8, 0.4, 13),
    ],
    0.15,
    metal(0x9bb7bf),
  );
  const shelter = block(group, 5, 0.1, 4, metal(0x346557), 18, 0.3, 15);
  ring(group, 1.6, glow(0x81f1b6, 1), 18, 0.4, 15);
  const evacuation = route(
    group,
    [
      new T.Vector3(12, 0.5, 5),
      new T.Vector3(14, 0.5, 7),
      new T.Vector3(17, 0.5, 11),
      new T.Vector3(18, 0.5, 15),
    ],
    0x7ee9ad,
    20,
  );
  const rain = particles(group, "rain", 0x88bbd2, 1000);
  rain.points.scale.set(1.5, 1.4, 1.5);
  const closure = block(group, 3, 0.15, 0.2, glow(0xffa45d, 1.3), 14, 0.6, 7);
  return {
    group,
    focus: new T.Vector3(0, 0, 0),
    anchors: [
      {
        id: "reservoir",
        label: "RESERVOIR / 193.5 m",
        position: new T.Vector3(-11, 4, -8),
      },
      {
        id: "pump",
        label: "TOWN / FLOOD ZONE",
        position: new T.Vector3(11, 4, 5),
      },
      { id: "dam", label: "DAM / RELEASE", position: new T.Vector3(-3, 5, -8) },
      {
        id: "shelter",
        label: "SHELTER / 120",
        position: new T.Vector3(18, 2, 15),
      },
    ],
    update(s) {
      const impact = basinImpact(s.phase, s.progress, s.strategy ?? "staged");
      waterMaterial.uniforms.time.value = s.time;
      lake.position.y = 0.5 + (s.value - 188) * 0.2;
      river.position.y = impact.depth * 0.18;
      const active = s.phase === "handling";
      gates.forEach(
        (g) =>
          (g.position.y = T.MathUtils.damp(
            g.position.y,
            active ? 2.5 : 1.5,
            3,
            s.delta,
          )),
      );
      floodFlow(s.time, s.started);
      release.update(s.time, active ? 0.75 : 0, s.budget);
      inundation.visible = impact.depth > 0.02;
      inundation.position.set(
        5 + Math.min(1, impact.depth) * 5,
        0.25 + impact.depth * 0.25,
        6,
      );
      inundation.scale.x = Math.max(0.01, Math.min(1, impact.depth));
      rotor.rotation.z += active ? s.delta * 5 : 0;
      pump.visible = true;
      shelter.visible = true;
      evacuation(s.time, active);
      closure.visible = impact.depth > 0.1;
      rain.update(
        s.time,
        s.started && s.phase !== "verify" && s.phase !== "closed" ? 0.6 : 0,
        s.budget,
      );
    },
  };
}
