export const waterMaterial = /* glsl */ `
uniform float u_time;
uniform float u_speed;
uniform float u_wave;
uniform float u_opacity;
czm_material czm_getMaterial(czm_materialInput materialInput) {
  czm_material m = czm_getDefaultMaterial(materialInput);
  vec2 p = materialInput.st * 42.0;
  float t = u_time * u_speed;
  // 多频波的导数近似法线，避免在线贴图失败使场景空白。
  vec2 wave = vec2(cos(p.x+t)+0.5*cos(p.y*1.8-t), sin(p.y+t*0.7)+0.4*cos(p.x*2.2+t));
  vec3 n = normalize(vec3(wave * 0.15 * u_wave,1.0));
  vec3 v = normalize(materialInput.positionToEyeEC);
  float fresnel = pow(1.0-clamp(dot(n,vec3(0.0,0.0,1.0)),0.0,1.0),3.0);
  vec3 halfDir = normalize(vec3(0.4,0.4,1.0)+v);
  float highlight = pow(max(dot(n,halfDir),0.0),90.0);
  m.diffuse = mix(vec3(0.02,0.24,0.27),vec3(0.35,0.64,0.67),fresnel);
  m.normal = n;
  m.emission = vec3(0.8,0.95,1.0)*highlight*0.8;
  m.alpha = u_opacity;
  return m;
}`;
export const elevationMaterial = /* glsl */ `
uniform float u_low;
uniform float u_high;
uniform float u_blend;
czm_material czm_getMaterial(czm_materialInput materialInput) {
  czm_material m=czm_getDefaultMaterial(materialInput);
  // 地形顶点传入的真实 height，不以颜色或屏幕位置代替高程。
  float h=clamp((materialInput.height-u_low)/max(u_high-u_low,1.0),0.0,1.0);
  vec3 color=mix(vec3(0.08,0.3,0.21),vec3(0.6,0.46,0.24),smoothstep(0.0,0.6,h));
  color=mix(color,vec3(0.95,0.97,0.94),smoothstep(0.65,1.0,h));
  m.diffuse=color; m.alpha=u_blend;
  return m;
}`;
export const flowMaterial = /* glsl */ `
uniform float u_time;
uniform float u_speed;
uniform float u_opacity;
czm_material czm_getMaterial(czm_materialInput materialInput) {
  czm_material m=czm_getDefaultMaterial(materialInput);
  float phase=fract(materialInput.st.s*5.0-u_time*u_speed*0.4);
  float band=pow(phase,5.0);
  m.diffuse=vec3(0.1,0.85,0.65);m.emission=m.diffuse*(0.4+band);
  m.alpha=(0.15+band)*u_opacity;
  return m;
}`;
export const fenceMaterial = /* glsl */ `
uniform float u_time;
uniform float u_speed;
uniform float u_opacity;
czm_material czm_getMaterial(czm_materialInput materialInput) {
  czm_material m=czm_getDefaultMaterial(materialInput);
  float band=pow(fract(materialInput.st.t*3.0-u_time*u_speed*0.3),7.0);
  m.diffuse=vec3(0.18,0.9,0.69);m.emission=m.diffuse*0.5;
  // 上缘衰减，横向条带上行。
  m.alpha=(1.0-materialInput.st.t)*(0.25+band)*u_opacity;
  return m;
}`;
export const floodMaterial = /* glsl */ `
uniform sampler2D u_heights;
uniform float u_level;
uniform float u_min;
uniform float u_range;
czm_material czm_getMaterial(czm_materialInput materialInput) {
  czm_material m=czm_getDefaultMaterial(materialInput);
  // RG 两通道编码高程，B 为多边形掩膜，像素中心与采样单元一致。
  vec4 sampleValue=texture(u_heights,materialInput.st);
  float height=u_min+(sampleValue.r*255.0*256.0+sampleValue.g*255.0)/65535.0*u_range;
  float wet=step(height,u_level)*step(0.5,sampleValue.b);
  float depth=max(u_level-height,0.0);
  m.diffuse=mix(vec3(0.12,0.74,0.85),vec3(0.02,0.2,0.52),clamp(depth/80.0,0.0,1.0));
  m.emission=m.diffuse*0.15;m.alpha=wet*0.72;
  return m;
}`;
export const heatMaterial = /* glsl */ `
uniform sampler2D u_field;
uniform float u_gain;
uniform float u_opacity;
czm_material czm_getMaterial(czm_materialInput materialInput) {
  czm_material m=czm_getDefaultMaterial(materialInput);
  float v=clamp(texture(u_field,materialInput.st).r*u_gain,0.0,1.0);
  // 同一归一化热力场同时供颜色与三维顶点高度使用。
  vec3 c=mix(vec3(0.04,0.23,0.6),vec3(0.08,0.8,0.64),smoothstep(0.0,0.45,v));
  c=mix(c,vec3(1.0,0.77,0.2),smoothstep(0.4,0.7,v));
  c=mix(c,vec3(0.95,0.2,0.12),smoothstep(0.7,1.0,v));
  m.diffuse=c;m.emission=c*0.3;m.alpha=u_opacity;
  return m;
}`;
export const foamVertex = /* glsl */ `
in vec3 position3DHigh;in vec3 position3DLow;in float batchId;
out float vAlpha;
void main(){
 vec4 p=czm_computePosition();
 float phase=fract(czm_frameNumber*0.004+fract(position3DLow.x*0.127));
 gl_Position=czm_modelViewProjectionRelativeToEye*p;
 gl_PointSize=3.0+sin(phase*3.14159)*5.0;vAlpha=sin(phase*3.14159)*0.5;
}`;
export const foamFragment = /* glsl */ `
in float vAlpha;
void main(){float d=length(gl_PointCoord-0.5)*2.0;if(d>1.0)discard;out_FragColor=vec4(0.7,0.95,1.0,(1.0-d)*vAlpha);}`;
