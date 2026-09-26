import * as T from "three";
import {
  platform,
  metal,
  glow,
  block,
  mesh,
  ring,
  route,
  particles,
  pipe,
} from "./primitives";
import type { StoryWorld } from "./primitives";
export function fireWorld(): StoryWorld {
  const group = platform(0xff985b),
    frame = metal(0x52637c),
    floors = metal(0x263b55),
    edge = glow(0x68bbd9, 0.65);
  // 朝向主镜头的两面留空，直接展示楼层、货架和喷淋设施。
  for (let floor = 0; floor < 3; floor++) {
    const y = floor * 2.8;
    block(group, 12, 0.24, 9, floors, -2, y + 0.05, -2);
    for (const x of [-8, -2, 4])
      for (const z of [-6.5, 2.5])
        block(group, 0.24, 2.8, 0.24, frame, x, y + 1.4, z);
    for (const z of [-6.4, 2.4])
      block(group, 12, 0.12, 0.12, edge, -2, y + 0.25, z);
    for (const x of [-6, -2, 2])
      for (const z of [-4, 0]) {
        block(group, 2, 0.2, 1.5, metal(0x405473), x, y + 0.3, z);
        for (let j = 0; j < 2; j++)
          block(
            group,
            0.75,
            1.1,
            1.1,
            metal(floor === 1 ? 0x865845 : 0x425c71),
            x - 0.45 + j * 0.9,
            y + 0.95,
            z,
          );
        block(group, 2.1, 0.08, 1.6, frame, x, y + 1.6, z);
      }
    for (const x of [-6, -2, 2]) {
      pipe(
        group,
        [new T.Vector3(x, y + 2.45, -6), new T.Vector3(x, y + 2.45, 2)],
        0.04,
        metal(0x8aa4af),
      );
      mesh(
        group,
        new T.ConeGeometry(0.14, 0.16, 12),
        metal(0xcad6d8),
        x,
        y + 2.3,
        -1,
      );
    }
  }
  const glass = new T.MeshPhysicalMaterial({
    color: 0x4b80ae,
    transparent: true,
    opacity: 0.23,
    metalness: 0.5,
    roughness: 0.1,
    side: T.DoubleSide,
    depthWrite: false,
  });
  block(group, 12, 8.4, 0.06, glass, -2, 4.2, -6.5);
  block(group, 0.06, 8.4, 9, glass, -8, 4.2, -2);
  for (let i = 0; i < 8; i++)
    block(group, 1.4, 0.1, 9, metal(0x60849b), -7 + i * 1.45, 8.5, -2);
  const zone = block(
    group,
    12.3,
    0.025,
    9.3,
    new T.MeshBasicMaterial({
      color: 0xff763e,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    }),
    -2,
    2.98,
    -2,
  );
  const fire = particles(group, "flame", 0xff6b21, 700);
  fire.points.position.set(-1, 3.1, 0);
  const core = particles(group, "flame", 0xffde83, 300);
  core.points.position.set(-1, 3.1, 0);
  core.points.scale.set(0.55, 0.75, 0.55);
  const smoke = particles(group, "smoke", 0x8194ad, 450);
  smoke.points.position.set(-1, 5, 0);
  const flames = new T.Group();
  group.add(flames);
  const flameMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time: { value: 0 }, power: { value: 0 } },
    vertexShader: `uniform float time; varying vec2 v; void main(){v=uv;vec3 p=position;p.x+=sin(uv.y*8.0+time*5.0+position.z*3.0)*uv.y*.22;p.z+=cos(uv.y*11.0-time*4.0)*uv.y*.17;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
    fragmentShader: `uniform float time; uniform float power; varying vec2 v; void main(){float flicker=.65+.25*sin(v.y*20.0-v.x*18.0-time*7.0);float a=(1.0-v.y)*flicker*power;vec3 color=mix(vec3(1.0,.8,.12),vec3(1.0,.12,.01),v.y);gl_FragColor=vec4(color,a);}`,
  });
  for (let i = 0; i < 7; i++) {
    const tongue = mesh(
      flames,
      new T.CylinderGeometry(0.02, 0.4, 2.6, 16, 10, true),
      flameMaterial,
      -1 + Math.sin(i * 2.4) * 0.65,
      4.2,
      Math.cos(i * 2.4) * 0.55,
    );
    tongue.scale.y = 0.7 + (i % 3) * 0.25;
  }
  const firelight = new T.PointLight(0xff661d, 0, 15, 2);
  firelight.position.set(-1, 4.2, 1);
  group.add(firelight);
  const halo = ring(group, 2, glow(0xff6938, 3), -1, 3.05, 0, 0.045);
  block(group, 26, 0.08, 3, metal(0x182c46), 0, 0, 7);
  for (let x = -12; x < 13; x += 2)
    block(group, 0.85, 0.03, 0.045, glow(0x77899d, 0.2), x, 0.08, 7);
  const truck = new T.Group();
  group.add(truck);
  truck.position.set(14, 0, 7);
  block(truck, 3.2, 0.4, 1.4, metal(0x283140), 0, 0.5);
  block(truck, 2, 1.1, 1.35, metal(0xb94134), -0.45, 1.1);
  block(truck, 1, 1.25, 1.35, metal(0xf16b43), 1.05, 1.1);
  block(truck, 0.08, 0.55, 1.2, glass, 1.6, 1.35);
  block(truck, 1.7, 0.07, 1.1, metal(0xb5c3cd), -0.4, 1.7);
  for (const z of [-0.75, 0.75])
    for (const x of [-1, 1]) {
      const wheel = mesh(
        truck,
        new T.CylinderGeometry(0.35, 0.35, 0.2, 18),
        metal(0x121c2a),
        x,
        0.4,
        z,
      );
      wheel.rotation.x = Math.PI / 2;
    }
  const beacons = [
    block(truck, 0.25, 0.15, 0.3, glow(0xff553a, 3), 1, 1.8, -0.35),
    block(truck, 0.25, 0.15, 0.3, glow(0x62abff, 3), 1, 1.8, 0.35),
  ];
  const stream = particles(group, "spray", 0x8adbff, 650);
  stream.points.position.set(4, 3, 3);
  stream.points.rotation.y = Math.PI * 0.8;
  const sprinkler = particles(group, "rain", 0xa5eaff, 400);
  sprinkler.points.position.set(-2, 2.8, -2);
  sprinkler.points.scale.set(0.3, 0.16, 0.22);
  const safe = ring(group, 2.2, glow(0x7dffbe, 1.3), 10, 0.1, -6);
  const evacuation = route(
    group,
    [
      new T.Vector3(4, 0.3, 2),
      new T.Vector3(7, 0.3, 2),
      new T.Vector3(10, 0.3, 0),
      new T.Vector3(10, 0.3, -6),
    ],
    0x72efb4,
    24,
  );
  const dispatch = route(
    group,
    [
      new T.Vector3(13, 0.2, 7),
      new T.Vector3(4, 0.2, 7),
      new T.Vector3(1, 0.2, 5),
    ],
    0xffb36f,
    14,
  );
  const people = new T.Group();
  group.add(people);
  for (let i = 0; i < 6; i++) {
    mesh(
      people,
      new T.CapsuleGeometry(0.14, 0.4, 4, 8),
      metal(0x83bcaa),
      9 + (i % 3) * 0.6,
      0.5,
      -6 + Math.floor(i / 3) * 0.7,
    );
    mesh(
      people,
      new T.SphereGeometry(0.14, 10, 8),
      glow(0xffd998, 0.2),
      9 + (i % 3) * 0.6,
      0.97,
      -6 + Math.floor(i / 3) * 0.7,
    );
  }
  return {
    group,
    focus: new T.Vector3(-1, 3, 0),
    anchors: [
      {
        id: "hotspot",
        label: "F-03 / LEVEL 02",
        position: new T.Vector3(-1, 6, 1),
      },
      {
        id: "response",
        label: "FIRE RESPONSE",
        position: new T.Vector3(4, 2, 7),
      },
      {
        id: "assembly",
        label: "ASSEMBLY / 24",
        position: new T.Vector3(10, 2, -6),
      },
    ],
    update(s) {
      const active = s.phase === "handling",
        incident = s.started && s.phase !== "monitor" && s.phase !== "closed",
        intensity = incident ? s.severity : 0;
      flameMaterial.uniforms.time.value = s.time;
      flameMaterial.uniforms.power.value = intensity;
      flames.visible = intensity > 0.02;
      fire.update(s.time, intensity, s.budget);
      core.update(s.time, intensity, s.budget);
      smoke.update(s.time, intensity, s.budget);
      zone.visible = incident && s.severity > 0.1;
      halo.visible = zone.visible;
      halo.scale.setScalar(1 + Math.sin(s.time * 3) * 0.07);
      firelight.intensity = intensity * (30 + Math.sin(s.time * 17) * 5);
      truck.position.set(
        T.MathUtils.damp(
          truck.position.x,
          active || s.phase === "verify" || s.phase === "closed" ? 3 : 14,
          1.2,
          s.delta,
        ),
        0,
        7,
      );
      beacons.forEach(
        (b, i) =>
          (b.visible = active && Math.sin(s.time * 8 + i * Math.PI) > 0),
      );
      stream.update(s.time, active ? 1 : 0, s.budget);
      sprinkler.update(s.time, active ? 1 : 0, s.budget);
      evacuation(s.time, active);
      dispatch(s.time, active);
      people.visible =
        s.phase === "verify" ||
        s.phase === "closed" ||
        (active && s.progress > 0.65);
      safe.rotation.z = s.time * 0.08;
    },
  };
}
