export const weatherFragment = /* glsl */ `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform float u_time;
uniform float u_rain;
uniform float u_fog;
uniform float u_density;
uniform float u_speed;
uniform float u_fogDensity;
in vec2 v_textureCoordinates;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec2 uv=v_textureCoordinates;vec4 color=texture(colorTexture,uv);
 // vec2+depth 重建函数内部还原对数深度，此处必须传入原始深度。
 float depth=texture(depthTexture,uv).r;
 // eye.z 是视空间距离；背景单独处理，避免无穷远 NaN。
 vec4 eye=czm_windowToEyeCoordinates(gl_FragCoord.xy,depth);
 float distanceToCamera=depth<0.999999?length(eye.xyz/max(abs(eye.w),0.00001)):25000.0;
 float fog=1.0-exp(-distanceToCamera*u_fogDensity*0.00025);
 color.rgb=mix(color.rgb,vec3(0.61,0.69,0.7),fog*u_fog);
 vec2 p=uv*vec2(150.0,45.0);p.x+=uv.y*22.0;
 vec2 cell=vec2(floor(p.x),floor(p.y+u_time*u_speed*16.0));
 float seed=hash(cell);
 float rain=step(1.0-u_density*0.3,seed)*pow(1.0-abs(fract(p.x)-0.5)*2.0,12.0);
 rain*=pow(fract(p.y+u_time*u_speed*16.0),3.0);
 color.rgb+=vec3(0.6,0.75,0.8)*rain*u_rain;
 out_FragColor=color;
}`;
export const outlineFragment = /* glsl */ `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform float u_width;
uniform float u_strength;
in vec2 v_textureCoordinates;
void main(){
 vec2 uv=v_textureCoordinates; vec2 pixel=u_width/czm_viewport.zw;
 float d=czm_readDepth(depthTexture,uv);
 // 相对深度变化检测几何边界；远处阈值避免细碎噪声。
 float edge=0.0;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
  float n=czm_readDepth(depthTexture,uv+vec2(float(x),float(y))*pixel);
  edge=max(edge,abs(n-d));
 }
 edge=smoothstep(0.000001,0.000035,edge)*u_strength;
 out_FragColor=vec4(mix(texture(colorTexture,uv).rgb,vec3(0.04,0.15,0.14),edge),1.0);
}`;
export const radarFragment = /* glsl */ `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform vec3 u_center;
uniform vec3 u_normal;
uniform float u_radius;
uniform float u_time;
uniform float u_speed;
uniform float u_rings;
in vec2 v_textureCoordinates;
void main(){
 vec2 uv=v_textureCoordinates;vec4 c=texture(colorTexture,uv);
 // vec2+depth 重建函数内部还原对数深度，此处必须传入原始深度。
 float depth=texture(depthTexture,uv).r;
 if(depth>=0.999999){out_FragColor=c;return;}
 vec4 eye=czm_windowToEyeCoordinates(gl_FragCoord.xy,depth);
 vec3 world=(czm_inverseView*vec4(eye.xyz/eye.w,1.0)).xyz;
 vec3 delta=world-u_center;
 float distanceOnPlane=length(delta-dot(delta,u_normal)*u_normal);
 float t=distanceOnPlane/u_radius;
 float ring=pow(1.0-fract(t*u_rings-u_time*u_speed*0.4),15.0);
 float alpha=ring*(1.0-t)*step(t,1.0)*0.8;
 out_FragColor=vec4(mix(c.rgb,vec3(0.18,1.0,0.64),alpha),1.0);
}`;
export const viewshedFragment = /* glsl */ `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform samplerCube u_shadowMap;
uniform mat4 u_view;
uniform vec4 u_lightPositionEC;
uniform vec3 u_observer;
uniform vec3 u_forward;
uniform vec3 u_right;
uniform vec3 u_up;
uniform float u_radius;
uniform float u_halfFov;
uniform float u_halfVFov;
uniform float u_bias;
in vec2 v_textureCoordinates;
void main(){
 vec2 uv=v_textureCoordinates;vec4 color=texture(colorTexture,uv);
 // vec2+depth 重建函数内部还原对数深度，此处必须传入原始深度。
 float depth=texture(depthTexture,uv).r;
 if(depth>=0.999999){out_FragColor=color;return;}
 vec4 eye=czm_windowToEyeCoordinates(gl_FragCoord.xy,depth);eye/=eye.w;
 vec3 world=(czm_inverseView*eye).xyz;
 vec3 delta=world-u_observer;float distanceFromObserver=length(delta);
 float forward=dot(delta,u_forward);
 // 观察者独立视锥，而非使用当前主相机视锥。
 if(distanceFromObserver>u_radius||distanceFromObserver<2.0||forward<=0.0||abs(dot(delta,u_right))>forward*tan(u_halfFov)||abs(dot(delta,u_up))>forward*tan(u_halfVFov)){out_FragColor=color;return;}
 vec3 directionEC=eye.xyz-u_lightPositionEC.xyz;
 vec3 directionWC=czm_inverseViewRotation*normalize(directionEC);
 // Cesium 点光源 shadow cube 存储归一化径向距离。
 float stored=czm_unpackDepth(texture(u_shadowMap,directionWC));
 float visible=step(length(directionEC)/u_lightPositionEC.w-u_bias,stored);
 vec3 overlay=mix(vec3(0.96,0.28,0.23),vec3(0.12,0.88,0.56),visible);
 out_FragColor=vec4(mix(color.rgb,overlay,0.4),1.0);
}`;
