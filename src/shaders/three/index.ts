export const particleVertex = /* glsl */ `
uniform float uTime;uniform float uSpeed;uniform float uSize;
attribute float aSeed;
varying float vLife;
void main(){
 float t=uTime*uSpeed*0.18;
 float life=fract(aSeed+t*0.12);
 float angle=aSeed*140.0+t+life*5.0;
 float radius=(1.0-life)*3.5+0.3;
 // 顶点种子恒定，位置完全由 GPU 更新。
 vec3 p=vec3(cos(angle)*radius,life*8.0-3.5,sin(angle)*radius)+position*0.35;
 vec4 mv=modelViewMatrix*vec4(p,1.0);
 gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp(uSize*80.0/max(-mv.z,0.1),1.0,80.0);
 vLife=sin(life*3.1415926);
}`;
export const particleFragment = /* glsl */ `
uniform float uOpacity;varying float vLife;
void main(){
 float radius=length(gl_PointCoord-0.5)*2.0;
 if(radius>1.0)discard;
 float feather=pow(1.0-radius,2.0);
 vec3 color=mix(vec3(0.08,0.45,0.8),vec3(0.4,1.0,0.7),vLife);
 gl_FragColor=vec4(color,feather*vLife*uOpacity);
}`;
export const quadVertex = /* glsl */ `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;
export const extractFragment = /* glsl */ `
uniform sampler2D uTexture;uniform float uThreshold;varying vec2 vUv;
void main(){vec3 c=texture2D(uTexture,vUv).rgb;float l=dot(c,vec3(0.2126,0.7152,0.0722));gl_FragColor=vec4(c*smoothstep(uThreshold,uThreshold+0.3,l),1.0);}`;
export const blurFragment = /* glsl */ `
uniform sampler2D uTexture;uniform vec2 uDirection;varying vec2 vUv;
void main(){
 // 可分离高斯模糊：横纵两遍替代二维卷积。
 vec3 c=texture2D(uTexture,vUv).rgb*0.227027;
 c+=texture2D(uTexture,vUv+uDirection*1.384615).rgb*0.316216;
 c+=texture2D(uTexture,vUv-uDirection*1.384615).rgb*0.316216;
 c+=texture2D(uTexture,vUv+uDirection*3.230769).rgb*0.070270;
 c+=texture2D(uTexture,vUv-uDirection*3.230769).rgb*0.070270;
 gl_FragColor=vec4(c,1.0);
}`;
export const compositeFragment = /* glsl */ `
uniform sampler2D uScene;uniform sampler2D uBloom;uniform float uStrength;varying vec2 vUv;
void main(){
 vec3 c=texture2D(uScene,vUv).rgb+texture2D(uBloom,vUv).rgb*uStrength;
 // 线性 HDR 合成后做 Reinhard 色调映射和 sRGB 编码。
 c=c/(1.0+c);c=mix(c*12.92,1.055*pow(c,vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));
 gl_FragColor=vec4(c,1.0);
}`;
export const explodeVertex = /* glsl */ `
uniform float uAmount;uniform vec3 uDirection;varying vec3 vNormal;varying vec3 vPosition;
void main(){
 // 同一零件共享位移，保持装配件刚性，不沿各顶点法线膨胀。
 vec3 p=position+uDirection*uAmount*3.0;
 vNormal=normalize(normalMatrix*normal);vPosition=(modelViewMatrix*vec4(p,1.0)).xyz;
 gl_Position=projectionMatrix*vec4(vPosition,1.0);
}`;
export const explodeFragment = /* glsl */ `
uniform vec3 uColor;uniform float uSelected;varying vec3 vNormal;varying vec3 vPosition;
void main(){
 vec3 n=normalize(vNormal);vec3 l=normalize(vec3(0.6,1.0,0.8));
 float diffuse=max(dot(n,l),0.0);float spec=pow(max(dot(n,normalize(l+normalize(-vPosition))),0.0),40.0);
 vec3 color=uColor*(0.25+diffuse*0.75)+spec*0.4;
 color=mix(color,vec3(0.95,0.72,0.2),uSelected*0.6);
 gl_FragColor=vec4(color,1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
