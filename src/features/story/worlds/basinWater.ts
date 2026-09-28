import * as T from "three";
import {
  riverX,
  riverWidth,
  riverHeight,
  terrainHeight,
  tributaryX,
  tributaryHeight,
} from "./basinTerrain";
export function basinWaterMaterial(flood = false) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: !flood,
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      rise: { value: 0 },
      front: { value: -180 },
      level: { value: 3 },
      extent: { value: 0 },
      flood: { value: flood ? 1 : 0 },
    },
    vertexShader: `uniform float time;uniform float rise;uniform float front;uniform float level;uniform float flood;varying vec3 world;varying vec2 tex;varying float land;void main(){tex=uv;land=position.y;vec3 p=position;if(flood>.5)p.y=level;else p.y+=rise*(1.0-smoothstep(front-16.0,front+16.0,p.z));p.y+=sin(p.x*1.4+time)*.045+cos(p.z*1.8-time*1.4)*.035;world=(modelMatrix*vec4(p,1.0)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.0);}`,
    fragmentShader: `uniform float time;uniform float flood;uniform float level;uniform float extent;varying vec3 world;varying vec2 tex;varying float land;void main(){if(flood>.5&&(land>level||tex.x>extent))discard;vec3 normal=normalize(vec3(sin(world.x*.45+world.z*.17+time)*.13,1.0,cos(world.z*.6-time*1.1)*.17));vec3 eye=normalize(cameraPosition-world);float fresnel=pow(1.0-max(dot(normal,eye),0.0),3.0);float sun=pow(max(dot(reflect(-normalize(vec3(-.5,1.0,.6)),normal),eye),0.0),90.0);float ripples=pow(max(sin(world.z*2.5+world.x*.3-time*2.0),0.0),22.0);vec3 color=mix(vec3(.025,.17,.19),vec3(.28,.52,.57),fresnel)+sun*.65+ripples*.045;float edge=pow(abs(tex.x*2.0-1.0),16.0);if(flood<.5)color+=edge*.1;else color=mix(color,vec3(.16,.46,.53),.32);gl_FragColor=vec4(color,flood>.5?.69:.97);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
}
export function riverGeometry() {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  // 每个台阶独立生成，坝后高差不由曲面插值跨越。
  for (const [start, end] of [
    [-230, -86.01],
    [-85.99, -16.01],
    [-15.99, 230],
  ]) {
    const rows = Math.ceil(end - start),
      offset = positions.length / 3;
    for (let i = 0; i <= rows; i++) {
      const z = start + ((end - start) * i) / rows;
      for (let j = 0; j <= 8; j++) {
        positions.push(
          riverX(z) + (j / 4 - 1) * riverWidth(z),
          riverHeight(z),
          z,
        );
        uv.push(j / 8, i / rows);
        if (i < rows && j < 8) {
          const n = offset + i * 9 + j;
          indices.push(n, n + 9, n + 1, n + 1, n + 9, n + 10);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
export function floodGeometry(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  reverse = false,
) {
  const geometry = new T.PlaneGeometry(x1 - x0, z1 - z0, 60, 60);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = geometry.attributes.position,
    uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    p.setY(i, terrainHeight(p.getX(i), p.getZ(i)));
    uv.setX(i, reverse ? 1 - uv.getX(i) : uv.getX(i));
  }
  return geometry;
}

export function tributaryGeometry() {
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 126; i++) {
    const z = -35 + i * 0.5;
    for (let side = 0; side < 2; side++) {
      vertices.push(
        tributaryX(z) + (side * 2 - 1) * 2.7,
        tributaryHeight(z),
        z,
      );
      uv.push(side, i / 126);
    }
    if (i < 126) {
      const n = i * 2;
      indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
