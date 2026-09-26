import * as T from "three";
import {
  block,
  mesh,
  metal,
  glow,
  building,
  ring,
  route,
  particles,
} from "./primitives";
import type { StoryWorld } from "./primitives";
import { fireDeployment } from "../regional";
function engine() {
  const group = new T.Group();
  block(group, 2.2, 0.55, 0.95, metal(0xb93e3c), 0, 0.55);
  block(group, 0.7, 0.75, 0.95, metal(0xf56546), 0.8, 0.75);
  block(group, 0.04, 0.28, 0.78, metal(0x77a8bf), 1.17, 0.9);
  block(group, 1.4, 0.1, 0.6, metal(0xc8d3d5), -0.3, 0.9);
  for (const x of [-0.7, 0.7])
    for (const z of [-0.5, 0.5]) {
      const wheel = mesh(
        group,
        new T.CylinderGeometry(0.23, 0.23, 0.15, 12),
        metal(0x152232),
        x,
        0.25,
        z,
      );
      wheel.rotation.x = Math.PI / 2;
    }
  block(group, 0.3, 0.1, 0.5, glow(0x58b0ff, 2), 0.8, 1.17);
  return group;
}
export function districtFireWorld(): StoryWorld {
  const group = new T.Group(),
    asphalt = metal(0x203447, 0.9),
    curb = metal(0x667d8e, 0.8);
  block(group, 46, 0.9, 40, metal(0x122a3c), 0, -0.5);
  block(group, 45, 0.12, 39, metal(0x344f57, 0.9), 0, 0.01);
  for (const x of [-10, 10]) {
    block(group, 3, 0.05, 38, asphalt, x, 0.12);
    for (let z = -18; z < 19; z += 2)
      block(group, 0.06, 0.025, 0.8, glow(0x99bac5, 0.1), x, 0.16, z);
  }
  for (const z of [-10, 7]) {
    block(group, 44, 0.05, 3, asphalt, 0, 0.13, z);
    for (let x = -20; x < 21; x += 2)
      block(group, 0.8, 0.025, 0.06, glow(0x99bac5, 0.1), x, 0.17, z);
  }
  for (const [x, z, w, d, h] of [
    [-17, -2, 5, 5, 5],
    [-17, 13, 5, 5, 7],
    [-3, -16, 5, 5, 5],
    [5, -16, 5, 4, 7],
    [16, -14, 5, 5, 4],
    [16, -3, 5, 6, 6],
    [6, 14, 4, 4, 5],
  ])
    building(group, x, z, w, d, h);
  const tower = new T.Group();
  tower.position.set(1, 0, -2);
  group.add(tower);
  const shell = new T.Group();
  tower.add(shell);
  const upperFloors = new T.Group();
  tower.add(upperFloors);
  const frame = metal(0x8aa5b3),
    glass = new T.MeshPhysicalMaterial({
      color: 0x35678c,
      transparent: true,
      opacity: 0.5,
      metalness: 0.5,
      roughness: 0.2,
      depthWrite: false,
    });
  for (let floor = 0; floor < 8; floor++) {
    const y = floor * 1.45;
    const floorGroup = floor > 2 ? upperFloors : tower;
    block(floorGroup, 6.5, 0.12, 6.5, metal(0x536980), 0, y + 0.2, 0);
    for (const x of [-3.2, 3.2])
      for (const z of [-3.2, 3.2])
        block(floorGroup, 0.16, 1.45, 0.16, frame, x, y + 0.9, z);
    for (const z of [-2, 1])
      for (const x of [-1.7, 1.5]) {
        block(floorGroup, 1.5, 0.5, 0.8, metal(0x456578), x, y + 0.5, z);
        block(floorGroup, 0.8, 0.6, 0.1, metal(0x82a1af), x, y + 0.8, z - 0.3);
      }
    for (const z of [-3.25, 3.25]) {
      block(shell, 6.4, 1.3, 0.04, glass, 0, y + 0.9, z);
      block(shell, 6.4, 0.04, 0.06, glow(0x80c6d9, 0.3), 0, y + 1.4, z);
    }
    for (const x of [-3.25, 3.25])
      block(shell, 0.04, 1.3, 6.5, glass, x, y + 0.9, 0);
  }
  block(shell, 6.9, 0.3, 6.9, metal(0x819ca9), 0, 11.9, 0);
  const hazard = block(
    tower,
    6.7,
    0.02,
    6.7,
    new T.MeshBasicMaterial({
      color: 0xff7439,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
    0,
    3.13,
    0,
  );
  const fire = particles(group, "flame", 0xff842f, 600);
  fire.points.position.set(1, 3.3, 0);
  const flameMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time: { value: 0 }, power: { value: 0 } },
    vertexShader: `uniform float time; varying vec2 v; void main(){v=uv;vec3 p=position;p.x+=sin(uv.y*9.0+time*6.0)*uv.y*.18;p.z+=cos(uv.y*7.0-time*4.0)*uv.y*.15;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
    fragmentShader: `uniform float time; uniform float power; varying vec2 v; void main(){float a=(1.0-v.y)*(.7+.2*sin(v.y*18.0-time*7.0))*power;gl_FragColor=vec4(mix(vec3(1.0,.8,.15),vec3(1.0,.12,.015),v.y),a);}`,
  });
  for (let i = 0; i < 5; i++)
    mesh(
      group,
      new T.CylinderGeometry(0.015, 0.3, 1.5, 12, 8, true),
      flameMaterial,
      1 + Math.sin(i * 2.4) * 0.45,
      3.9,
      Math.cos(i * 2.4) * 0.45,
    );
  const smoke = particles(group, "smoke", 0x8d9caf, 400);
  smoke.points.position.set(1, 5.5, 0);
  const firelight = new T.PointLight(0xff8229, 0, 12);
  firelight.position.set(1, 4, 0);
  group.add(firelight);
  const spray = particles(group, "spray", 0x8ce4ff, 450);
  spray.points.position.set(6, 1, 3);
  spray.points.rotation.y = 2.6;
  for (const [x, z] of [
    [-17, -14],
    [17, 13],
  ]) {
    block(group, 6, 0.2, 5, curb, x, 0.15, z);
    block(group, 5, 2.1, 3.5, metal(0x526278), x, 1.2, z);
    block(group, 5.3, 0.18, 3.8, metal(0xb85542), x, 2.3, z);
    for (const dx of [-1.3, 1.3])
      block(group, 1.6, 1.4, 0.05, metal(0x19283c), x + dx, 0.9, z + 1.8);
    block(group, 4, 0.15, 0.1, glow(0xffab7a, 0.8), x, 2, z + 1.86);
  }
  const curves = [
    new T.CatmullRomCurve3([
      new T.Vector3(-17, 0.25, -11),
      new T.Vector3(-10, 0.25, -10),
      new T.Vector3(-10, 0.25, 7),
      new T.Vector3(1, 0.25, 7),
    ]),
    new T.CatmullRomCurve3([
      new T.Vector3(17, 0.25, 11),
      new T.Vector3(10, 0.25, 11),
      new T.Vector3(10, 0.25, 7),
      new T.Vector3(6, 0.25, 7),
    ]),
  ];
  const vehicles = curves.map((curve) => {
    const car = engine();
    car.position.copy(curve.getPoint(0));
    group.add(car);
    return car;
  });
  const tracks = curves.map((c) =>
    route(
      group,
      c.getPoints(35).map((p) => p.clone().add(new T.Vector3(0, 0.02, 0))),
      0xffba7c,
      16,
    ),
  );
  for (const x of [-5, 7]) {
    mesh(
      group,
      new T.CylinderGeometry(0.18, 0.2, 0.65, 12),
      metal(0xd35f42),
      x,
      0.5,
      3,
    );
    ring(group, 0.55, glow(0x63dcff, 0.7), x, 0.2, 3);
  }
  const safe = ring(group, 2.3, glow(0x89f2b9, 1), -4, 0.2, 14);
  block(group, 6, 0.06, 5, metal(0x336251), -4, 0.1, 14);
  const evacuationCurve = new T.CatmullRomCurve3([
    new T.Vector3(1, 0.4, 2),
    new T.Vector3(-4, 0.4, 3),
    new T.Vector3(-5, 0.4, 8),
    new T.Vector3(-4, 0.4, 14),
  ]);
  const people = new T.InstancedMesh(
    new T.CapsuleGeometry(0.07, 0.2, 3, 5),
    glow(0x8befbb, 0.6),
    80,
  );
  group.add(people);
  const person = new T.Object3D();
  const evacRoute = route(group, evacuationCurve.getPoints(20), 0x77ddb1, 18);
  return {
    group,
    focus: new T.Vector3(0, 1, 0),
    anchors: [
      {
        id: "hotspot",
        label: "T-08 / LEVEL 03",
        position: new T.Vector3(1, 4, 0),
      },
      {
        id: "response",
        label: "RESPONSE / WATER POINT",
        position: new T.Vector3(5, 2, 7),
      },
      {
        id: "station-a",
        label: "FIRE STATION A",
        position: new T.Vector3(-17, 3, -14),
      },
      {
        id: "station-b",
        label: "FIRE STATION B",
        position: new T.Vector3(17, 3, 13),
      },
      {
        id: "assembly",
        label: "ASSEMBLY / 80",
        position: new T.Vector3(-4, 1.8, 14),
      },
    ],
    update(s) {
      const deployment = fireDeployment(s.phase, s.progress),
        active = deployment.active,
        engaged =
          s.phase === "handling" ||
          s.phase === "verify" ||
          s.phase === "closed";
      shell.visible = !(s.cutaway ?? false);
      upperFloors.visible = !(s.cutaway ?? false);
      const firePower =
        s.started && ["alert", "confirmed", "handling"].includes(s.phase)
          ? s.severity
          : 0;
      hazard.visible = firePower > 0.1;
      flameMaterial.uniforms.time.value = s.time;
      flameMaterial.uniforms.power.value = firePower;
      fire.update(s.time, firePower, s.budget);
      smoke.update(s.time, firePower, s.budget);
      firelight.intensity = firePower * 15;
      spray.update(s.time, active && s.progress > 0.2 ? 0.7 : 0, s.budget);
      vehicles.forEach((car, i) => {
        const p = !engaged
          ? 0
          : active
            ? Math.min(1, s.progress / (i === 0 ? 0.2 : 0.42))
            : 1;
        car.position.copy(curves[i].getPoint(p));
        const direction = curves[i].getTangent(p);
        car.rotation.y = -Math.atan2(direction.z, direction.x);
        tracks[i](s.time, active);
      });
      people.visible = engaged;
      for (let i = 0; i < 80; i++) {
        const t = !engaged
          ? 0
          : active
            ? Math.max(0, Math.min(1, s.progress * 1.5 - i / 160))
            : 1;
        person.position.copy(evacuationCurve.getPoint(t));
        person.position.x += (i % 8) * 0.18;
        person.position.z += Math.floor(i / 8) * 0.13;
        person.updateMatrix();
        people.setMatrixAt(i, person.matrix);
      }
      people.instanceMatrix.needsUpdate = true;
      evacRoute(s.time, active);
      safe.visible = true;
    },
  };
}
