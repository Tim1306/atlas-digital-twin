import * as THREE from "three";
import { seededRandom } from "../../utils/webglHelper";
export function createParticles(
  kind: "rain" | "fire" | "smoke" | "water",
  count = 2400,
) {
  const random = seededRandom();
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < positions.length; i++) positions[i] = random();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: kind === "fire" ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      time: { value: 0 },
      kind: { value: { rain: 0, fire: 1, smoke: 2, water: 3 }[kind] },
    },
    vertexShader: `uniform float time; uniform float kind; varying float age;
 void main(){float t=fract(position.x+time*(kind==0.0?.5:.28));age=t;vec3 p;
 if(kind==0.0){p=vec3((position.y-.5)*32.0,12.0-t*12.0,(position.z-.5)*24.0);}
 else if(kind==1.0){p=vec3(sin(t*9.0+position.y*30.0)*(.2+t),t*5.0,(position.z-.5)*(1.0+t));}
 else if(kind==2.0){p=vec3((position.y-.5)*(1.0+t*5.0)+sin(t*4.0),2.0+t*7.0,(position.z-.5)*(1.0+t*5.0));}
 else{p=vec3(t*7.0,1.0+5.0*t-5.8*t*t+(position.y-.5)*.25,(position.z-.5)*(.2+t));}
 vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=(kind==2.0?90.0:kind==1.0?55.0:12.0)/max(1.0,-mv.z);}`,
    fragmentShader: `uniform float kind;varying float age;void main(){float d=length(gl_PointCoord-.5)*2.0;if(d>1.0)discard;vec3 c=kind==1.0?mix(vec3(1.,.8,.16),vec3(.85,.08,.01),age):kind==2.0?vec3(.37,.4,.42):vec3(.43,.77,1.);float a=(1.-d)*(1.-age)*(kind==2.0?.28:.8);gl_FragColor=vec4(c,a);}`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  return points;
}

type ParticleKind = "rain" | "fire" | "smoke" | "water";

function particleTexture(kind: ParticleKind) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Particle texture context unavailable");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(
    kind === "smoke" ? 0.45 : 0.18,
    "rgba(255,255,255,.55)",
  );
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  if (kind === "rain") {
    context.translate(32, 32);
    context.scale(0.12, 1);
    context.translate(-32, -32);
  }
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 保留原粒子内核，用独立的软粒子层补足体积、余烬与落水溅射。 */
export function createLayeredParticles(kind: ParticleKind) {
  const group = new THREE.Group();
  const core = createParticles(kind);
  group.add(core);
  const texture = particleTexture(kind);
  const random = seededRandom();
  const seeds = Array.from(
    { length: 1200 },
    () => [random(), random(), random()] as const,
  );
  const layers = Array.from({ length: 3 }, (_, layer) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(400 * 3), 3).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(new Float32Array(400 * 3), 3).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    const material = new THREE.PointsMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      size:
        kind === "smoke"
          ? 1.7 + layer * 0.9
          : kind === "fire"
            ? 0.85 - layer * 0.23
            : kind === "water"
              ? 0.12 + layer * 0.05
              : 0.45,
      blending: kind === "fire" ? THREE.AdditiveBlending : THREE.NormalBlending,
      opacity: kind === "smoke" ? 0.17 : 0.7,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    group.add(points);
    return points;
  });
  const color = new THREE.Color();
  const hot = new THREE.Color(2.5, 1.1, 0.16);
  const ember = new THREE.Color(0.65, 0.08, 0.01);
  let opacity = 0;
  let budget = 0;
  const update = (
    time: number,
    delta: number,
    enabled: boolean,
    count: number,
  ) => {
    opacity = THREE.MathUtils.damp(
      opacity,
      enabled ? 1 : 0,
      enabled ? 4 : 1.8,
      delta,
    );
    group.visible = opacity > 0.005;
    core.visible = enabled;
    core.material.uniforms.time.value = time;
    if (!group.visible) return;
    if (budget !== count) {
      budget = count;
      core.geometry.setDrawRange(0, Math.floor(count / 2));
      layers.forEach((p) =>
        p.geometry.setDrawRange(0, Math.min(400, Math.floor(count / 6))),
      );
    }
    layers.forEach((points, layer) => {
      points.material.opacity =
        opacity * (kind === "smoke" ? 0.16 : kind === "rain" ? 0.28 : 0.72);
      const positions = points.geometry.getAttribute(
        "position",
      ) as THREE.BufferAttribute;
      const colors = points.geometry.getAttribute(
        "color",
      ) as THREE.BufferAttribute;
      const amount = Math.min(400, Math.floor(count / 6));
      for (let i = 0; i < amount; i++) {
        const [a, b, c] = seeds[layer * 400 + i]!;
        const age =
          (a +
            time *
              (kind === "rain"
                ? 0.65
                : kind === "fire"
                  ? 0.4
                  : kind === "water"
                    ? 0.65
                    : 0.13)) %
          1;
        let x = 0,
          y = 0,
          z = 0;
        if (kind === "fire") {
          const width = (1 - age) * 1.3;
          x = (b - 0.5) * width + Math.sin(age * 9 + c * 6 + time) * age * 0.5;
          z = (c - 0.5) * width;
          y = age * (3.2 + layer * 0.7);
          color
            .copy(hot)
            .lerp(ember, age)
            .multiplyScalar(Math.sin(age * Math.PI));
        } else if (kind === "smoke") {
          const spread = 1 + age * 5;
          x = (b - 0.5) * spread + age * 2.4;
          z = (c - 0.5) * spread + Math.sin(time * 0.3 + age * 4) * age;
          y = 1.5 + age * 8 + layer * 0.3;
          color.setRGB(0.35 + age * 0.18, 0.39 + age * 0.18, 0.42 + age * 0.18);
        } else if (kind === "water") {
          if (layer < 2) {
            x = age * 7;
            y = 1 + 5 * age - 5.8 * age * age + (b - 0.5) * (0.12 + age * 0.4);
            z = (c - 0.5) * (0.12 + age * 0.7);
          } else {
            const angle = b * Math.PI * 2;
            x = 6.8 + Math.cos(angle) * age * 1.2;
            y = 0.12 + 1.3 * age - 1.2 * age * age;
            z = Math.sin(angle) * age * 1.6;
          }
          color.setRGB(0.55 + b * 0.4, 0.8 + b * 0.2, 1);
        } else {
          x = (b - 0.5) * 34 + age;
          y = 14 - age * 14;
          z = (c - 0.5) * 26;
          color.setRGB(0.65, 0.82, 0.94);
        }
        positions.setXYZ(i, x, y, z);
        colors.setXYZ(i, color.r, color.g, color.b);
      }
      positions.needsUpdate = true;
      colors.needsUpdate = true;
    });
  };
  group.visible = false;
  return { group, update };
}
