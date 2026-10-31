import { waveFieldGlsl } from "./riverWaveField";
export const riverNoise = /* glsl */ `
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x),f.y);}
float ripples(vec2 p,float t){
 p+=vec2(sin(p.y*.12+t*.3),cos(p.x*.15-t*.2))*.8;
 return noise21(p*1.2+vec2(t*.35,-t*.62))*.54+noise21(p*2.7+vec2(-t*.4,t*.17))*.28+noise21(p*6.2-vec2(t*.33,t*.51))*.12+noise21(p*12.5+vec2(t*.5,-t*.4))*.06;
}
`;
export const riverVertex = /* glsl */ `
uniform float uTime,uLevel,uWaves,uUneven;
varying vec3 vWorld; varying vec4 vClip; varying float vDepth; varying vec2 vWaveSlope;
${waveFieldGlsl}
void main(){
 vec3 p=position;
 if(uUneven>.5){
 p.y=uLevel+uWaves*waveField(p.xz,uTime);
 vWaveSlope=vec2(waveField(p.xz+vec2(.15,0),uTime)-waveField(p.xz-vec2(.15,0),uTime),waveField(p.xz+vec2(0,.15),uTime)-waveField(p.xz-vec2(0,.15),uTime))/.3;
 }else{
 float pool=exp(-pow((p.z+120.)/85.,2.));
 p.y=uLevel+uWaves*(.55+.6*pool)*(.27*sin(p.x*.14+p.z*.22-uTime*1.8)+.165*sin(p.x*.37-p.z*.19-uTime*2.5)+.075*sin(p.x*.69+p.z*.48-uTime*3.1));
 vWaveSlope=vec2(0.);
 }
 vWorld=p;vec4 mv=viewMatrix*vec4(p,1.);vDepth=-mv.z;vClip=projectionMatrix*mv;gl_Position=vClip;
}
`;
export const riverFragment = /* glsl */ `
uniform float uTime,uWaves,uTurbidity,uNear,uFar,uUnder,uDay,uUneven;
uniform sampler2D uReflection,uRefraction,uDepth;
uniform mat4 uReflectionMatrix;
uniform vec2 uPiers[3];
uniform vec3 uFogColor;
varying vec3 vWorld; varying vec4 vClip; varying float vDepth; varying vec2 vWaveSlope;
#include <packing>
${riverNoise}
// 连续梯度噪声避免差分采样产生的方格高光。
vec3 gradientNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 vec2 u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
 float a=hash21(i),b=hash21(i+vec2(1,0)),c=hash21(i+vec2(0,1)),d=hash21(i+vec2(1));
 float k=a-b-c+d;
 return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du.x*((b-a)+k*u.y),du.y*((c-a)+k*u.x));
}
vec2 waveGradient(vec2 p,float footprint,float pool){
 vec2 g=vec2(0);float frequency=mix(.95,.36,pool),amplitude=.55;
 mat2 rotation=mat2(.8,-.6,.6,.8),transform=mat2(1.);
 for(int i=0;i<4;i++){
  vec3 n=gradientNoise(p*frequency);
  float octaveWeight=1.-smoothstep(.35,1.1,footprint*frequency);
  g+=transpose(transform)*n.yz*frequency*amplitude*octaveWeight;
  p=rotation*p;transform=rotation*transform;frequency*=2.03;amplitude*=.5;
 }
 return g;
}
void main(){
 vec2 p=vWorld.xz;
 float pool=exp(-pow((p.y+120.)/85.,2.));
 float shallow=exp(-pow((p.y-215.)/85.,2.));
 float center=32.*sin(p.y*.007)+15.*sin(p.y*.016);
 float tangent=.224*cos(p.y*.007)+.24*cos(p.y*.016);
 vec2 flow=normalize(vec2(-tangent,-1.))*(1.25+.4*cos((p.x-center)*.045))*(1.+shallow*.35-pool*.4);
 float wake=0.;
 for(int i=0;i<3;i++){
  vec2 delta=p-uPiers[i];float r=max(length(delta),2.2);vec2 n=delta/r;
  flow+=(flow-2.*dot(flow,n)*n)*min(.8,6./(r*r));
  float downstream=max(0.,-delta.y);
  wake+=exp(-delta.x*delta.x/(1.5+downstream*.25)-downstream*.13)*step(delta.y,0.);
 }
 float phase0=fract(uTime*.13),phase1=fract(uTime*.13+.5);
 float blend=1.-abs(phase0*2.-1.);
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 vec2 g0=waveGradient(p-flow*(phase0-.5)*7.,footprint,pool);
 vec2 g1=waveGradient(p-flow*(phase1-.5)*7.,footprint,pool);
 vec2 slope=mix(g1,g0,blend)*mix(.72,1.3,pool);
 if(uUneven>.5){
 float patches=.85+.4*sin(p.x*.055+p.y*.027-uTime*.27)*sin(p.y*.043+p.x*.021-uTime*.19);
 slope=slope*patches+vWaveSlope;
 }else{
 float a=p.x*.14+p.y*.22-uTime*1.8;
 float b=p.x*.37-p.y*.19-uTime*2.5;
 float c=p.x*.69+p.y*.48-uTime*3.1;
 float height=.27*sin(a)+.165*sin(b)+.075*sin(c);
 vec2 geometricSlope=.27*vec2(.14,.22)*cos(a)+.165*vec2(.37,-.19)*cos(b)+.075*vec2(.69,.48)*cos(c);
 geometricSlope*=.55+.6*pool;
 geometricSlope.y+=height*.6*pool*(-2.*(p.y+120.)/(85.*85.));
 slope+=geometricSlope;
 }
 float distanceFade=mix(1.,.6,smoothstep(35.,450.,distance(cameraPosition,vWorld)));
 vec3 N=normalize(vec3(-slope.x*uWaves*distanceFade,1.,-slope.y*uWaves*distanceFade));
 vec3 V=normalize(cameraPosition-vWorld);if(!gl_FrontFacing)N=-N;
 float nv=clamp(dot(N,V),0.,1.);
 vec2 screen=vClip.xy/vClip.w*.5+.5;
 vec2 distortion=slope*.008*uWaves*distanceFade;
 float sceneZ=-perspectiveDepthToViewZ(texture2D(uDepth,clamp(screen,vec2(.002),vec2(.998))).x,uNear,uFar);
 float thickness=max(0.,sceneZ-vDepth);
 vec2 uv=clamp(screen+distortion*min(thickness*.4,1.),vec2(.002),vec2(.998));
 float distortedZ=-perspectiveDepthToViewZ(texture2D(uDepth,uv).x,uNear,uFar);
 if(distortedZ<vDepth)uv=screen;
 vec3 transmitted=texture2D(uRefraction,uv).rgb;
 vec3 absorption=mix(vec3(.14,.055,.026),vec3(.23,.10,.047),pool)*(1.-shallow*.5)*(1.+uTurbidity*2.);
 vec3 clearColor=mix(vec3(.012,.07,.064),vec3(.003,.020,.037),pool);
 vec3 waterColor=mix(clearColor,vec3(.055,.065,.032),uTurbidity*.6)*mix(.55,1.,uDay);
 vec3 attenuation=exp(-absorption*min(thickness,70.));
 vec3 refraction=transmitted*attenuation+waterColor*(1.-attenuation);
 vec4 rp=uReflectionMatrix*vec4(vWorld,1.);
 vec2 ruv=clamp(rp.xy/rp.w+distortion*2.,vec2(.002),vec2(.998));
 vec3 reflection=texture2D(uReflection,ruv).rgb*.78;
 float fresnel=.025+.975*pow(1.-nv,5.);
 vec3 color=mix(refraction,reflection,clamp(fresnel,.04,.94));
 vec3 L=normalize(vec3(-.4,.65,-.5)),H=normalize(L+V);
 float spec=pow(max(dot(N,H),0.),260.)*.5+pow(max(dot(N,H),0.),65.)*.025;
 color+=vec3(1.,.9,.7)*spec*mix(.22,1.,uDay);
 float shore=(1.-smoothstep(.15,1.1,thickness))*smoothstep(.44,.67,noise21(p*1.4+vec2(0,uTime*.8)));
 float foam=clamp(shore*(.16+shallow*.15)+wake*.20*noise21(p*2.-flow*uTime),0.,.35);
 color=mix(color,vec3(.38,.44,.40),foam);
 if(uUnder>.5){
  vec3 underside=mix(transmitted,vec3(.09,.32,.3),.45);
  color=mix(underside,vec3(.025,.12,.13),pow(1.-nv,3.)*.5);
 }
 float haze=1.-exp(-pow(distance(cameraPosition,vWorld)*.0018,2.));
 color=mix(color,uFogColor,haze);
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export const underwaterFragment = /* glsl */ `
uniform sampler2D tScene,tDepth;
uniform float uNear,uFar,uUnder,uTurbidity,uTime,uDay,uPool;
uniform mat4 uInverseProjection;
varying vec2 vUv;
#include <packing>
void main(){
 vec2 uv=clamp(vUv+vec2(sin(vUv.y*19.+uTime*.6),cos(vUv.x*17.+uTime*.5))*.0008*uUnder,vec2(.001),vec2(.999));
 vec3 color=texture2D(tScene,uv).rgb;
 float depth=texture2D(tDepth,uv).x;
 float distanceZ=-perspectiveDepthToViewZ(depth,uNear,uFar);
 vec4 ray=uInverseProjection*vec4(uv*2.-1.,1.,1.);float rayLength=length(ray.xyz)/max(.001,abs(ray.z));
 float d=min(distanceZ*rayLength,500.);
 vec3 fog=mix(mix(vec3(.008,.065,.068),vec3(.004,.028,.038),uPool),vec3(.035,.07,.042),uTurbidity)*mix(.65,1.,uDay);
 vec3 attenuation=exp(-vec3(.10,.038,.026)*d*(.55+uTurbidity*2.+uPool*.55));
 vec3 underwater=color*attenuation+fog*(1.-attenuation);
 float shaft=pow(max(0.,sin(uv.x*15.+uv.y*3.+uTime*.09)),12.)*.025*(1.-uv.y);
 underwater+=vec3(.18,.42,.34)*shaft*exp(-d*.025);
 underwater*=1.-.15*pow(length(vUv-.5)*1.25,2.);
 gl_FragColor=vec4(mix(color,underwater,uUnder),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
