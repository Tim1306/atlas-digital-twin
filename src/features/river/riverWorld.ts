import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  riverBed,
  riverCenter,
  riverWidth,
  groundNoise,
  bridgeZ,
  pierX,
} from "./riverModel";
import { riverNoise } from "./riverShaders";
export function buildRiverWorld(scene: T.Scene) {
  const time = { value: 0 },
    level = { value: 0 };
  const decorate = (material: T.MeshStandardMaterial, grain = false) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRiverTime = time;
      shader.uniforms.uRiverLevel = level;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vRiverPosition;",
        )
        .replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nvec4 riverLocal=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nriverLocal=instanceMatrix*riverLocal;\n#endif\nvRiverPosition=(modelMatrix*riverLocal).xyz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec3 vRiverPosition;uniform float uRiverTime,uRiverLevel;\n${riverNoise}`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        ${
          grain
            ? `float grain=noise21(vRiverPosition.xz*3.3)*.35+noise21(vRiverPosition.xy*3.3)*.15+noise21(vRiverPosition.xz*17.)*.22+noise21(vRiverPosition.xz*.21)*.28;
        diffuseColor.rgb*=.42+grain*.9;
        float strata=noise21(vRiverPosition.xy*.55+noise21(vRiverPosition.xz*.12));diffuseColor.rgb*=.84+strata*.3;
        `
            : ""
        }
        float wet=1.-smoothstep(uRiverLevel-.3,uRiverLevel+.9,vRiverPosition.y);
        diffuseColor.rgb*=1.-wet*.23;
        vec2 cp=vRiverPosition.xz*.64+vec2(uRiverTime*.11,-uRiverTime*.17);
        cp+=vec2(sin(cp.y*.8+uRiverTime*.2),cos(cp.x*.9-uRiverTime*.18))*1.2;
        float caustic=pow(1.-abs(sin(cp.x+sin(cp.y*1.7))*.65+cos(cp.y+sin(cp.x*1.3))*.35),14.);
        float submerged=1.-smoothstep(uRiverLevel-.4,uRiverLevel,vRiverPosition.y);
        float pool=exp(-pow((vRiverPosition.z+120.)/85.,2.));
        diffuseColor.rgb+=vec3(.24,.34,.18)*caustic*submerged*exp(-max(0.,uRiverLevel-vRiverPosition.y)*.11)*(1.-pool*.45);
        `,
        );
      if (grain)
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
        float pixelFootprint=max(length(dFdx(vRiverPosition)),length(dFdy(vRiverPosition)));
        float detailWeight=1.-smoothstep(.12,.75,pixelFootprint);
        float bump=(noise21(vRiverPosition.xz*2.5)*.025+noise21(vRiverPosition.xy*5.)*.01)*detailWeight;
        vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
        vec3 rx=cross(sy,normal),ry=cross(normal,sx);float determinant=dot(sx,rx);
        vec3 gradient=sign(determinant)*(dFdx(bump)*rx+dFdy(bump)*ry);
        normal=normalize(abs(determinant)*normal-gradient);
      `,
        );
    };
    return material;
  };
  const terrain = new T.PlaneGeometry(900, 2000, 220, 440);
  terrain.rotateX(-Math.PI / 2);
  const pos = terrain.attributes.position,
    colors: number[] = [];
  for (let i = 0; i < pos.count; i++)
    pos.setY(i, riverBed(pos.getX(i), pos.getZ(i)));
  terrain.computeVertexNormals();
  const soil = new T.Color("#887d62"),
    grass = new T.Color("#526748"),
    stone = new T.Color("#747a78"),
    bed = new T.Color("#b9aa81");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i),
      d = Math.abs(x - riverCenter(z));
    const steep =
      1 - T.MathUtils.smoothstep(terrain.attributes.normal.getY(i), 0.55, 0.9);
    const vegetation = groundNoise(x * 0.027, z * 0.021),
      c = soil.clone();
    if (y < 0)
      c.copy(bed).lerp(stone, Math.exp(-(((z + 120) / 85) ** 2)) * 0.65);
    else {
      c.lerp(grass, vegetation * 0.88).lerp(
        stone,
        Math.min(1, steep * 0.95 + Math.max(0, y - 60) / 150),
      );
      if (Math.abs(d - riverWidth(z) - 18) < 2 && y < 18) c.lerp(bed, 0.4);
    }
    colors.push(c.r, c.g, c.b);
  }
  terrain.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const ground = new T.Mesh(
    terrain,
    decorate(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 }),
      true,
    ),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  let seed = 73019;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const dummy = new T.Object3D();
  const rockGeo = new T.IcosahedronGeometry(1, 2);
  const rockPositions = rockGeo.attributes.position;
  for (let i = 0; i < rockPositions.count; i++) {
    const x = rockPositions.getX(i),
      y = rockPositions.getY(i),
      z = rockPositions.getZ(i);
    const gain = 0.88 + 0.2 * Math.sin(x * 9 + y * 4 + z * 7);
    rockPositions.setXYZ(i, x * gain, y * gain, z * gain);
  }
  const rockNormals = rockGeo.attributes.normal;
  for (let i = 0; i < rockPositions.count; i++) {
    const n = new T.Vector3().fromBufferAttribute(rockPositions, i).normalize();
    rockNormals.setXYZ(i, n.x, n.y, n.z);
  }
  const rocks = new T.InstancedMesh(
    rockGeo,
    decorate(
      new T.MeshStandardMaterial({ color: "#8c9082", roughness: 0.95 }),
      true,
    ),
    850,
  );
  for (let i = 0; i < 850; i++) {
    const shallow = i < 330;
    const z = shallow ? 155 + random() * 135 : (random() - 0.5) * 990;
    const x =
      riverCenter(z) +
      (random() - 0.5) *
        (shallow ? riverWidth(z) * 2.2 : i < 500 ? riverWidth(z) * 2.6 : 310);
    const y = riverBed(x, z),
      s = shallow ? 0.15 + random() * 0.7 : 0.65 + random() * 3.5;
    dummy.position.set(x, y + s * 0.25, z);
    dummy.rotation.set(random(), random() * 6, random() * 0.6);
    dummy.scale.set(s * (1 + random()), s * 0.65, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(
      i,
      new T.Color().setHSL(0.12, 0.05 + random() * 0.07, 0.34 + random() * 0.2),
    );
  }
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  scene.add(rocks);
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.12, 0.3, 2.5, 5),
    new T.MeshStandardMaterial({ color: "#635a44", roughness: 1 }),
    480,
  );
  const foliage = new T.InstancedMesh(
    new T.IcosahedronGeometry(2.5, 1),
    new T.MeshStandardMaterial({ color: "#4e6548", roughness: 1 }),
    960,
  );
  for (let i = 0; i < 480; i++) {
    let z = (random() - 0.5) * 1000;
    if (Math.abs(z - bridgeZ) < 14) z += 45;
    const side = random() > 0.5 ? 1 : -1,
      x = riverCenter(z) + side * (riverWidth(z) + 28 + random() * 180),
      y = riverBed(x, z),
      s = 0.35 + random() * 0.65;
    dummy.rotation.set(0, random() * 6, 0);
    dummy.scale.set(s, s, s);
    dummy.position.set(x, y + 1.25 * s, z);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    for (let j = 0; j < 2; j++) {
      dummy.position.set(x, y + (2.8 + j * 1.2) * s, z);
      dummy.scale.set(
        s * (1.25 - j * 0.18),
        s * (0.8 + j * 0.25),
        s * (1 - j * 0.18),
      );
      dummy.updateMatrix();
      foliage.setMatrixAt(i * 2 + j, dummy.matrix);
      foliage.setColorAt(
        i * 2 + j,
        new T.Color().setHSL(
          0.25 + random() * 0.06,
          0.16 + random() * 0.22,
          0.18 + random() * 0.12,
        ),
      );
    }
  }
  trunks.castShadow = true;
  foliage.castShadow = true;
  foliage.receiveShadow = true;
  scene.add(trunks, foliage);
  const reeds = new T.InstancedMesh(
    new T.ConeGeometry(0.07, 1.5, 3),
    new T.MeshStandardMaterial({ color: "#7c8956", roughness: 1 }),
    750,
  );
  reeds.name = "river-bank-reeds";
  for (let i = 0; i < 750; i++) {
    const z = 80 + random() * 280,
      side = random() > 0.5 ? 1 : -1,
      x = riverCenter(z) + side * (riverWidth(z) + 4 + random() * 15),
      y = riverBed(x, z);
    const h = 0.5 + random() * 1.4;
    dummy.position.set(x, y + h * 0.65, z);
    dummy.rotation.set(
      (random() - 0.5) * 0.3,
      random() * 6,
      (random() - 0.5) * 0.4,
    );
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    reeds.setMatrixAt(i, dummy.matrix);
  }
  scene.add(reeds);

  const bridge = new T.Group();
  bridge.name = "river-inspection-bridge";
  scene.add(bridge);
  const concrete = decorate(
    new T.MeshStandardMaterial({ color: "#b0b2a6", roughness: 0.86 }),
    true,
  );
  const steel = new T.MeshStandardMaterial({
    color: "#687d7c",
    roughness: 0.45,
    metalness: 0.55,
  });
  const road = new T.MeshStandardMaterial({
    color: "#535a59",
    roughness: 0.95,
  });
  const amber = new T.MeshStandardMaterial({
    color: "#e4ce8d",
    roughness: 0.7,
  });
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: T.MeshStandardMaterial,
  ) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    bridge.add(m);
    return m;
  }
  const center = riverCenter(bridgeZ);
  box(center, 11, bridgeZ, 166, 1.7, 11, concrete);
  box(center, 12, bridgeZ, 166, 0.24, 8.5, road);
  for (const z of [bridgeZ - 5.2, bridgeZ + 5.2]) {
    box(center, 12.2, z, 166, 0.5, 0.7, concrete);
    box(center, 13.5, z, 166, 0.16, 0.16, steel);
    for (let x = -80; x <= 80; x += 4)
      box(center + x, 12.95, z, 0.12, 1.2, 0.12, steel);
  }
  for (let x = -78; x <= 78; x += 6)
    box(center + x, 12.15, bridgeZ, 3, 0.025, 0.14, amber);
  for (const x of [center - 28, pierX, center + 46]) {
    const bottom = riverBed(x, bridgeZ) - 1;
    const pier = new T.Mesh(
      new T.CylinderGeometry(1.45, 2.1, 11 - bottom, 14),
      concrete,
    );
    pier.position.set(x, (11 + bottom) / 2, bridgeZ);
    pier.castShadow = true;
    pier.receiveShadow = true;
    bridge.add(pier);
    box(x, 9.8, bridgeZ, 6, 1.2, 8, concrete);
    box(x, bottom + 0.5, bridgeZ, 6, 1, 7, concrete);
  }
  for (const x of [center - 78, center + 78])
    box(x, 7, bridgeZ, 10, 8, 15, concrete);
  const batches = new Map<T.MeshStandardMaterial, T.BufferGeometry[]>();
  for (const object of [...bridge.children]) {
    if (
      !(object instanceof T.Mesh) ||
      !(object.material instanceof T.MeshStandardMaterial)
    )
      continue;
    object.updateMatrix();
    const geometry = object.geometry.clone().applyMatrix4(object.matrix);
    const list = batches.get(object.material) ?? [];
    list.push(geometry);
    batches.set(object.material, list);
    object.geometry.dispose();
    bridge.remove(object);
  }
  batches.forEach((geometries, material) => {
    const geometry = mergeGeometries(geometries);
    geometries.forEach((g) => g.dispose());
    if (geometry) {
      const mesh = new T.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      bridge.add(mesh);
    }
  });
  const marker = new T.Mesh(
    new T.OctahedronGeometry(0.85),
    new T.MeshBasicMaterial({ color: "#ffc17c", depthTest: false }),
  );
  marker.position.set(pierX + 4, -5.8, bridgeZ + 2);
  marker.renderOrder = 20;
  marker.name = "river-scour-marker";
  scene.add(marker);
  const ring = new T.Mesh(
    new T.TorusGeometry(5, 0.08, 5, 64),
    new T.MeshBasicMaterial({
      color: "#ffc17c",
      transparent: true,
      opacity: 0.8,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pierX, -7.7, bridgeZ);
  scene.add(ring);
  return {
    marker,
    ring,
    piers: [
      new T.Vector2(center - 28, bridgeZ),
      new T.Vector2(pierX, bridgeZ),
      new T.Vector2(center + 46, bridgeZ),
    ],
    update: (t: number, l: number) => {
      time.value = t;
      level.value = l;
      marker.rotation.y = t * 0.3;
      ring.position.y = riverBed(pierX, bridgeZ) + 0.3;
    },
  };
}
