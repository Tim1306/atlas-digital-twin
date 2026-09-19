export const campusVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
void main() {
  vUv = uv; vNormal = normalize(normalMatrix * normal); vPosition = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
export const facadeFragment = /* glsl */ `
uniform float uTime;
uniform float uNight;
uniform float uScan;
uniform float uSelected;
uniform vec2 uGrid;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
void main() {
  // 使用楼层网格生成窗框，确定性哈希控制亮灯，避免每帧随机闪烁。
  vec2 cell = fract(vUv * uGrid);
  vec2 id = floor(vUv * uGrid);
  float windowMask = step(.13, cell.x) * step(.16, cell.y) * step(cell.x, .87) * step(cell.y, .82);
  float lamp = step(.48, fract(sin(dot(id, vec2(12.9898,78.233))) * 43758.5453));
  float light = .6 + .4 * abs(dot(normalize(vNormal), normalize(vec3(.4, .8, 1.))));
  vec3 color = mix(vec3(.33,.48,.51), vec3(.035,.12,.17), uNight) * light;
  color += windowMask * mix(vec3(.13,.22,.23), lamp * vec3(.65,.47,.2), uNight);
  // 扫描带沿立面高度循环上移，拾取高亮叠加于相同材质。
  float scan = pow(max(0., 1. - abs(fract(vUv.y - uTime*.09)-.5)*14.), 3.);
  color += uScan * scan * vec3(.1,.65,.65) * .7;
  color = mix(color, vec3(.25,.92,.8), uSelected * .55);
  gl_FragColor = vec4(color, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export const campusFlowFragment = /* glsl */ `
uniform float uTime;
uniform float uFence;
varying vec2 vUv;
void main() {
  // 围栏垂直渐隐；道路沿长度方向重复流动，均不需要图片纹理。
  float pulse = pow(max(0., sin(vUv.x*70.-uTime*3.)), 8.);
  float alpha = mix(.18 + pulse*.8, (.15 + pulse*.4)*pow(1.-vUv.y, 1.4), uFence);
  gl_FragColor = vec4(.15, .85, .76, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
