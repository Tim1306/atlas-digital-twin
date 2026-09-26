import * as T from "three";
import {
  platform,
  metal,
  glow,
  block,
  mesh,
  ring,
  pipe,
  route,
  building,
  particles,
} from "./primitives";
import type { StoryWorld } from "./primitives";
export function floodWorld(): StoryWorld {
  const group = platform(0x39d5ee),
    concrete = metal(0x3b5872, 0.65),
    dark = metal(0x132a41);
  // 调蓄池以独立池底和边墙构成，水面不会覆盖外围设施。
  block(group, 14, 0.3, 13, dark, -4, -0.05, -1);
  for (const x of [-11, 3]) block(group, 0.55, 2, 13.5, concrete, x, 0.8, -1);
  block(group, 14.5, 2, 0.55, concrete, -4, 0.8, -7.6);
  for (let i = 0; i < 5; i++) {
    block(
      group,
      14.2,
      0.08,
      0.12,
      glow(0x458fae, 0.3),
      -4,
      0.4 + i * 0.35,
      -7.25,
    );
  }
  const waterGeometry = new T.PlaneGeometry(13.4, 12.5, 70, 60);
  waterGeometry.rotateX(-Math.PI / 2);
  const waterMaterial = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    uniforms: { time: { value: 0 }, color: { value: new T.Color(0x14768d) } },
    vertexShader: `uniform float time; varying vec3 point; varying float wave; void main(){vec3 p=position;wave=sin(p.x*1.8+time*1.3)*.07+sin(p.z*2.3-time)*.06;p.y+=wave;point=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
    fragmentShader: `uniform float time; uniform vec3 color; varying vec3 point; varying float wave; void main(){float lines=pow(max(0.0,sin(point.x*7.0+point.z*4.0+time*2.0)),16.0);float foam=smoothstep(.06,.13,wave);vec3 c=color+vec3(.18,.6,.7)*lines*.4+vec3(.04,.16,.18)*foam;gl_FragColor=vec4(c,.86);}`,
  });
  const water = mesh(group, waterGeometry, waterMaterial, -4, 0.5, -1);
  block(group, 8, 0.14, 13, metal(0x174c63), 8, -0.04, 0);
  for (const x of [4, 12]) block(group, 0.4, 0.45, 13, concrete, x, 0.12, 0);
  const gates: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const z = -4 + i * 3;
    block(group, 0.5, 3.4, 0.4, concrete, 3, 1.6, z - 1.3);
    block(group, 0.5, 3.4, 0.4, concrete, 3, 1.6, z + 1.3);
    block(group, 0.7, 0.35, 3, metal(0x9baab0), 3, 3.3, z);
    const gate = block(group, 0.22, 1.8, 2.1, metal(0x82a0af), 3, 0.8, z);
    gates.push(gate);
    for (let y = 0.2; y < 1.6; y += 0.4)
      block(group, 0.24, 0.08, 2.1, metal(0x416174), 3, y, z);
    block(group, 0.18, 1.5, 0.18, glow(0x65dce5, 0.6), 3, 3.5, z);
  }
  const rotors: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const z = -4 + i * 3;
    block(group, 2.2, 0.4, 2.2, concrete, 6, 0.25, z);
    const body = mesh(
      group,
      new T.CylinderGeometry(0.75, 0.75, 1.5, 32),
      metal(0x245879),
      6,
      1.15,
      z,
    );
    body.rotation.z = Math.PI / 2;
    const fan = ring(group, 0.62, glow(0x61e9ec, 1.2), 6.8, 1.15, z, 0.07);
    fan.rotation.set(0, Math.PI / 2, 0);
    rotors.push(fan);
    pipe(
      group,
      [
        new T.Vector3(1, 0.3, z),
        new T.Vector3(4, 1, z),
        new T.Vector3(6, 1.15, z),
        new T.Vector3(9, 0.3, z),
      ],
      0.18,
      metal(0x91b9c6),
    );
    for (let k = 0; k < 6; k++) {
      const fin = block(group, 0.09, 0.4, 0.12, metal(0x83cbce), 0, 0, 0);
      fan.add(fin);
      fin.position.set(
        Math.sin((k * Math.PI) / 3) * 0.35,
        Math.cos((k * Math.PI) / 3) * 0.35,
        0,
      );
      fin.rotation.z = (-k * Math.PI) / 3;
    }
  }
  const flow = route(
    group,
    [
      new T.Vector3(4, 0.5, 6),
      new T.Vector3(8, 0.5, 6),
      new T.Vector3(11, 0.5, 4),
      new T.Vector3(11, 0.5, -6),
    ],
    0x61ffff,
    22,
  );
  const spray = particles(group, "spray", 0x9bfaff, 400);
  spray.points.position.set(4, 0.4, 1.7);
  const rain = particles(group, "rain", 0x7bbbd6, 1000);
  building(group, -7, 10, 4, 3, 4.4);
  building(group, -1, 10, 3, 3, 6);
  block(group, 5, 0.08, 3, metal(0x386786), 7, 0.1, 9);
  ring(group, 1.4, glow(0x58e5f1), 7, 0.2, 9);
  const alertRing = ring(group, 6.3, glow(0xffaf55, 2), -4, 0.7, -1, 0.045);
  const gauge = block(group, 0.16, 3.5, 0.16, metal(0xccdce3), -10, 1.6, 5);
  for (let i = 0; i < 10; i++)
    block(
      group,
      0.5,
      0.035,
      0.16,
      glow(i > 6 ? 0xffb059 : 0x9bd5e3, 0.6),
      -10,
      i * 0.3,
      5,
    );
  return {
    group,
    focus: new T.Vector3(-1, -1, 0),
    anchors: [
      {
        id: "reservoir",
        label: "R-01 / RESERVOIR",
        position: new T.Vector3(-5, 2.9, -4),
      },
      {
        id: "pump",
        label: "P-01—03 / PUMPS",
        position: new T.Vector3(6, 2.8, 0),
      },
      { id: "gate", label: "G-01 / GATES", position: new T.Vector3(3, 4, -4) },
    ],
    update(s) {
      waterMaterial.uniforms.time.value = s.time;
      water.position.y = 0.1 + s.value * 0.3;
      const active = s.phase === "handling";
      gates.forEach(
        (g) =>
          (g.position.y = T.MathUtils.damp(
            g.position.y,
            active ? 2.1 : 0.8,
            3,
            s.delta,
          )),
      );
      rotors.forEach((r) => {
        if (active) r.rotation.z += s.delta * 6;
      });
      flow(s.time, active);
      rain.update(
        s.time,
        s.started && s.phase !== "verify" && s.phase !== "closed" ? 0.75 : 0,
        s.budget,
      );
      spray.update(s.time, active ? 1 : 0, s.budget);
      alertRing.visible = s.severity > 0.55;
      alertRing.scale.setScalar(1 + Math.sin(s.time * 2) * 0.025);
      alertRing.position.y = water.position.y + 0.06;
      gauge.visible = true;
    },
  };
}
