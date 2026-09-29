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
    vertexShader: `
uniform float time;
uniform float level;
varying float bed;
varying vec3 world;
void main() {
  bed = position.y;
  vec3 p = position;
  float shore = smoothstep(0., .65, level - bed);
  p.y = level + shore * (sin(p.x * .19 + p.z * .13 + time * 1.6) * .12
    + sin(p.x * -.11 + p.z * .24 - time * 1.3) * .08);
  world = (modelMatrix * vec4(p, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`,
    fragmentShader: `
uniform float time;
uniform float level;
uniform float flow;
uniform vec3 tint;
varying float bed;
varying vec3 world;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
    mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float surface(vec2 p) {
  vec2 drift = vec2(time * .45, -time * (.65 + flow * .2));
  float broad = noise(p * .23 + drift);
  float detail = noise(p * .71 - drift * 1.4 + broad * 1.8);
  return broad * .65 + detail * .25 + noise(p * 1.43 + drift * .7) * .1;
}
void main() {
  float depth = level - bed;
  if (depth < .03) discard;
  vec2 p = world.xz;
  float h = surface(p);
  float dx = surface(p + vec2(.18, 0.)) - h;
  float dz = surface(p + vec2(0., .18)) - h;
  float distanceFade = 1. / (1. + length(cameraPosition - world) * .004);
  float shore = smoothstep(0., .65, depth);
  float waveA = cos(p.x * .19 + p.y * .13 + time * 1.6) * .12;
  float waveB = cos(p.x * -.11 + p.y * .24 - time * 1.3) * .08;
  vec2 slope = vec2(waveA * .19 - waveB * .11, waveA * .13 + waveB * .24) * shore;
  vec3 n = normalize(vec3(-slope.x - dx * 2.6 * distanceFade, 1.,
    -slope.y - dz * 2.6 * distanceFade));
  vec3 eye = normalize(cameraPosition - world);
  float fresnel = .035 + .965 * pow(1. - max(dot(n, eye), 0.), 5.);
  vec3 reflection = reflect(-eye, n);
  float skyHeight = smoothstep(-.15, .8, reflection.y);
  vec3 sky = mix(vec3(.19, .29, .34), vec3(.055, .12, .2), skyHeight);
  float cloud = smoothstep(.38, .8, noise(reflection.xz * 4. + vec2(time * .008)));
  sky += cloud * .055;
  vec3 shallow = tint * 1.35 + vec3(.012, .035, .025);
  vec3 deep = tint * .45 + vec3(.004, .018, .028);
  vec3 color = mix(shallow, deep, 1. - exp(-depth * .48));
  color *= .94 + h * .12;
  color = mix(color, sky, .18 + fresnel * .65);
  vec3 light = normalize(vec3(-.5, 1., .6));
  vec3 halfway = normalize(light + eye);
  float specular = pow(max(dot(n, halfway), 0.), 110.);
  color += vec3(.7, .85, .92) * specular * .24;
  float edge = (1. - smoothstep(.03, .38, depth)) * smoothstep(.48, .72, h);
  color = mix(color, vec3(.37, .53, .53), edge * .24);
  float alpha = mix(.58, .97, 1. - exp(-depth * .85));
  gl_FragColor = vec4(color, clamp(alpha + fresnel * .15, 0., .98));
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
