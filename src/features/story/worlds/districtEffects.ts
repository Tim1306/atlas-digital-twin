import * as T from "three";

/** 片区火场独立粒子；烟羽沿固定示意风向扩散。 */
export function incidentPlume(parent: T.Group, smoke: boolean) {
  const count = smoke ? 480 : 720;
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = ((i * 137) % 997) / 997;
    seeds[i * 3 + 1] = ((i * 193) % 991) / 991;
    seeds[i * 3 + 2] = ((i * 71) % 983) / 983;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(seeds, 3));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: smoke ? T.NormalBlending : T.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      power: { value: 0 },
      smoke: { value: smoke ? 1 : 0 },
    },
    vertexShader: `
      uniform float time; uniform float power; uniform float smoke;
      varying float life; varying float variation;
      void main(){
        life=fract(position.x+time*mix(.48,.10,smoke)); variation=position.y;
        float a=position.y*6.283185;
        float radius=mix((1.-life)*3.,2.+life*6.,smoke);
        vec3 p=vec3(cos(a)*radius,life*mix(8.,36.,smoke),sin(a)*radius*.55);
        p.x+=smoke*life*life*22.; p.z-=smoke*life*7.;
        p.y*=.35+.65*power; p.x+=sin(time*3.+position.z*19.+life*8.)*.65;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(mix(1800.,5500.,smoke)*(.55+life*smoke)/-mv.z,2.,105.);
      }`,
    fragmentShader: `
      uniform float power; uniform float smoke; varying float life; varying float variation;
      void main(){
        vec2 uv=gl_PointCoord-.5; float r=length(uv)*2.; if(r>1.)discard;
        float soft=pow(1.-r,1.7);
        vec3 flame=mix(vec3(1.,.65,.08),vec3(.95,.075,.008),life);
        vec3 ash=mix(vec3(.13,.16,.19),vec3(.36,.39,.41),life+variation*.2);
        float alpha=soft*power*(1.-life)*mix(.8,.34,smoke);
        gl_FragColor=vec4(mix(flame,ash,smoke),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new T.Points(geometry, material);
  points.position.set(3, smoke ? 19 : 15.3, 9.3);
  points.frustumCulled = false;
  parent.add(points);
  return (time: number, power: number, budget: number) => {
    points.visible = power > 0.01;
    material.uniforms.time.value = time;
    material.uniforms.power.value = power;
    geometry.setDrawRange(0, Math.min(count, budget));
  };
}

export function flameSheets(parent: T.Group) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, power: { value: 0 } },
    vertexShader: `uniform float time; varying vec2 v; void main(){v=uv;vec3 p=position;p.x+=sin(time*5.+uv.y*9.)*uv.y*.65;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float time;uniform float power;varying vec2 v;
      void main(){float x=abs(v.x-.5)*2.;float edge=(1.-v.y)*(.75+.15*sin(v.y*17.-time*7.));
      float a=(1.-smoothstep(edge-.2,edge,x))*(1.-smoothstep(.45,1.,v.y))*power;
      if(a<.01)discard;
      vec3 color=mix(vec3(1.,.9,.25),vec3(1.,.1,.005),v.y);
      gl_FragColor=vec4(color,a*.75);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const flames = new T.Group();
  parent.add(flames);
  for (let i = 0; i < 7; i++) {
    const flame = new T.Mesh(new T.PlaneGeometry(3.5, 7, 1, 12), material);
    flame.position.set(-1 + (i % 4) * 2, 18.6, 8.7 + Math.floor(i / 4) * 0.6);
    flame.rotation.y = i * 1.1;
    flames.add(flame);
  }
  return (time: number, power: number) => {
    flames.visible = power > 0.01;
    material.uniforms.time.value = time;
    material.uniforms.power.value = power;
  };
}
