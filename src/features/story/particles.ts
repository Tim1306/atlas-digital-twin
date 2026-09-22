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
