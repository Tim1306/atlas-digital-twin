import * as T from "three";
import { mesh } from "./primitives";
// Shared displacement keeps surface lighting aligned with the visible waves.
const cityWaveShader = `
float regionHash(vec2 p, float epoch) {
  return fract(sin(dot(p, vec2(127.1, 311.7)) + epoch * 74.7) * 43758.5453);
}
float regionField(vec2 p, float epoch) {
  vec2 cell = floor(p / 22.), f = fract(p / 22.);
  f = f * f * (3. - 2. * f);
  return mix(mix(regionHash(cell, epoch), regionHash(cell + vec2(1., 0.), epoch), f.x),
    mix(regionHash(cell + vec2(0., 1.), epoch), regionHash(cell + vec2(1.), epoch), f.x), f.y);
}
float waveHeight(vec2 p, float t) {
  // At the default 2x speed, each region cycle lasts three seconds.
  float cycle = t / 6.;
  float epoch = floor(cycle), blend = smoothstep(0., 1., fract(cycle));
  float region = mix(regionField(p, epoch), regionField(p, epoch + 1.), blend);
  float gain = mix(.35, .75, smoothstep(.3, .65, region));
  return gain * (sin(dot(p, vec2(.19, .13)) + t * 1.6 + .7 * sin(p.y * .07 + t * .31)) * .12
    + sin(dot(p, vec2(-.11, .24)) - t * 1.3 + .6 * sin(p.x * .09 - t * .27)) * .08);
}
float wetWave(vec2 p, float t, float depth) {
  float wave = waveHeight(p, t) * smoothstep(0., .65, depth);
  return max(wave, -max(0., depth - .04));
}
`;
export function cityWaterMaterial(color: T.ColorRepresentation) {
  return new T.ShaderMaterial({
    name: "water-city",
    transparent: true,
    depthWrite: true,
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      level: { value: 1.2 },
      tint: { value: new T.Color(color) },
      flow: { value: 0 },
      reflectionMap: { value: null },
      reflectionMatrix: { value: new T.Matrix4() },
      reflectionStrength: { value: 0 },
    },
    vertexShader: `
uniform float time;
uniform float level;
varying float bed;
varying vec3 world;
${cityWaveShader}
void main() {
  bed = position.y;
  vec3 p = position;
  p.y = level + wetWave(p.xz, time, level - bed);
  world = (modelMatrix * vec4(p, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`,
    fragmentShader: `
uniform float time;
uniform float level;
uniform float flow;
uniform vec3 tint;
uniform sampler2D reflectionMap;
uniform mat4 reflectionMatrix;
uniform float reflectionStrength;
varying float bed;
varying vec3 world;
${cityWaveShader}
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
  float wave = wetWave(p, time, depth);
  vec2 slope = vec2(wetWave(p + vec2(.18, 0.), time, depth) - wave,
    wetWave(p + vec2(0., .18), time, depth) - wave) / .18;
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
  if (reflectionStrength > .5) {
    vec4 projected = reflectionMatrix * vec4(world.x, level, world.z, 1.);
    vec2 uv = projected.xy / projected.w + n.xz * .012;
    if (projected.w > 0. && all(greaterThan(uv, vec2(.005))) && all(lessThan(uv, vec2(.995)))) {
      vec3 reflected = texture2D(reflectionMap, uv).rgb;
      color = mix(color, reflected, .38 + fresnel * .42);
    }
  }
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
export function waterDisturbance(
  parent: T.Group,
  x: number,
  z: number,
  radius: number,
) {
  const material = new T.ShaderMaterial({
    name: "water-city-disturbance",
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() {
      vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
    fragmentShader: `uniform float time; varying vec2 vUv;
    void main() {
      vec2 p = (vUv - .5) * 2.;
      float r = length(p);
      if (r > 1.) discard;
      float angle = atan(p.y, p.x);
      float ripple = pow(max(0., sin(r * 38. - time * 4. + sin(angle * 5.) * .35)), 12.);
      float broken = .45 + .55 * sin(angle * 13. + r * 23. + time * 1.7);
      float foam = (1. - smoothstep(.08, .4, r)) * (.45 + .25 * sin(p.x * 57. + sin(p.y * 46.) + time * 6.));
      float alpha = (ripple * max(.15, broken) * .3 + foam) * (1. - smoothstep(.55, 1., r));
      gl_FragColor = vec4(.65, .86, .88, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const patch = mesh(
    parent,
    new T.PlaneGeometry(radius * 2, radius * 2),
    material,
    x,
    0,
    z,
  );
  patch.rotation.x = -Math.PI / 2;
  patch.castShadow = patch.receiveShadow = false;
  patch.renderOrder = 2;
  return (time: number, active: boolean, level: number) => {
    patch.visible = active;
    patch.position.y = level + 0.14;
    material.uniforms.time.value = time;
  };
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
  const disturbance = waterDisturbance(parent, x + 12, z, 7);
  return (time: number, on: boolean, outerLevel: number) => {
    disturbance(time, on, outerLevel);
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
