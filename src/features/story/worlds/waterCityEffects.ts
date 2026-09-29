import * as T from "three";
import { mesh } from "./primitives";
export function cityWaterMaterial(color: T.ColorRepresentation) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      level: { value: 1.2 },
      tint: { value: new T.Color(color) },
      flow: { value: 0 },
    },
    vertexShader: `uniform float time;uniform float level;varying float bed;varying vec3 world;void main(){bed=position.y;vec3 p=position;p.y=level+sin(p.x*.6+time)*.035+cos(p.z*.7-time)*.025;world=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `uniform float time;uniform float level;uniform float flow;uniform vec3 tint;varying float bed;varying vec3 world;void main(){if(bed>level-.03)discard;vec3 n=normalize(vec3(sin(world.x*.21+world.z*.17+time)*.09,1.,cos(world.z*.27+world.x*.19-time)*.1));vec3 eye=normalize(cameraPosition-world);float f=pow(1.-max(dot(n,eye),0.),3.);float glint=pow(max(dot(reflect(-normalize(vec3(-.5,1.,.6)),n),eye),0.),80.);float streak=pow(max(sin(world.x*1.8+world.z*.5-time*(1.+flow*4.)),0.),22.);vec3 c=mix(tint,vec3(.2,.44,.5),f)+glint*.18+streak*.025;gl_FragColor=vec4(c,.95);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
}
export function dischargeJet(parent: T.Group, x: number, z: number) {
  const curve = new T.QuadraticBezierCurve3(
    new T.Vector3(x, 6.1, z),
    new T.Vector3(x + 8, 7, z),
    new T.Vector3(x + 12, 2.5, z),
  );
  const g = new T.TubeGeometry(curve, 36, 0.45, 8, false);
  const material = new T.MeshBasicMaterial({
    color: 0xc3f4ff,
    transparent: true,
    opacity: 0.65,
  });
  const stream = mesh(parent, g, material);
  const foam = new T.InstancedMesh(
    new T.SphereGeometry(0.35, 6, 5),
    new T.MeshBasicMaterial({
      color: 0xd5fbff,
      transparent: true,
      opacity: 0.6,
    }),
    48,
  );
  parent.add(foam);
  foam.frustumCulled = false;
  const dummy = new T.Object3D();
  return (time: number, on: boolean, outerLevel: number) => {
    stream.visible = foam.visible = on;
    if (!on) return;
    stream.scale.y = (6.1 - outerLevel) / 3.6;
    stream.position.y = 6.1 * (1 - stream.scale.y);
    for (let i = 0; i < 48; i++) {
      const a = i * 2.399;
      const r = 1 + (i % 7) * 0.3;
      dummy.position.set(
        x + 12 + Math.cos(a) * r,
        outerLevel + 0.1 + Math.abs(Math.sin(time * 4 + i)) * 0.35,
        z + Math.sin(a) * r * 0.65,
      );
      dummy.updateMatrix();
      foam.setMatrixAt(i, dummy.matrix);
    }
    foam.instanceMatrix.needsUpdate = true;
  };
}
export function cityRain(parent: T.Group) {
  const count = 1600;
  const positions = new Float32Array(count * 6);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  const rain = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({
      color: 0x9ecbdb,
      transparent: true,
      opacity: 0.28,
    }),
  );
  rain.frustumCulled = false;
  parent.add(rain);
  return (time: number, strength: number, budget: number) => {
    rain.visible = strength > 0;
    geometry.setDrawRange(0, Math.min(count, budget) * 2);
    for (let i = 0; i < count; i++) {
      const x = -130 + ((i * 71) % 260),
        z = -110 + ((i * 113) % 220),
        y = 7 + ((((i * 0.71 - time * 35) % 60) + 60) % 60);
      positions.set([x, y, z, x + 0.6, y + 2.4, z + 0.2], i * 6);
    }
    geometry.attributes.position.needsUpdate = true;
  };
}
