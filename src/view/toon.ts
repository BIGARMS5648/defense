import * as THREE from 'three';

/** 화면 전체가 함께 쓰는 조명 값. 무대마다 색을 바꾼다. */
export const env = {
  sun: { value: new THREE.Vector3(-0.42, 1, 0.5).normalize() },
  sunCol: { value: new THREE.Color(1.08, 1.02, 0.92) },
  shade: { value: new THREE.Color(0.62, 0.6, 0.78) },
  fogCol: { value: new THREE.Color(0.6, 0.8, 0.95) },
  fog: { value: new THREE.Vector2(26, 60) },
  ink: { value: new THREE.Color(0.13, 0.08, 0.17) },
  shadowCol: { value: new THREE.Vector4(0.1, 0.08, 0.2, 0.34) },
  px: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  outline: { value: 2.1 },
  time: { value: 0 },
};

const HEAD = /* glsl */ `
#ifdef SKIN
uniform sampler2D bones; attribute vec4 ji; attribute vec4 jw;
mat4 boneAt(float b, float f){ int x=int(b)*3, y=int(f); vec4 r0=texelFetch(bones,ivec2(x,y),0), r1=texelFetch(bones,ivec2(x+1,y),0), r2=texelFetch(bones,ivec2(x+2,y),0);
  return mat4(r0.x,r1.x,r2.x,0., r0.y,r1.y,r2.y,0., r0.z,r1.z,r2.z,0., r0.w,r1.w,r2.w,1.); }
mat4 pose(float f){ mat4 m=boneAt(ji.x,f)*jw.x; if(jw.y>0.)m+=boneAt(ji.y,f)*jw.y; if(jw.z>0.)m+=boneAt(ji.z,f)*jw.z; if(jw.w>0.)m+=boneAt(ji.w,f)*jw.w; return m; }
#endif
attribute vec4 color; attribute vec4 smo;
#ifdef INST
attribute vec4 iPos; attribute vec4 iScl; attribute vec4 iAnim; attribute vec4 iTint; attribute vec4 iFx;
#endif
void place(inout vec3 p, inout vec3 n, out vec4 fx, out vec4 tint){
  fx=vec4(0.); tint=vec4(1.,1.,1.,0.);
  #ifdef SKIN
    mat4 m=pose(iAnim.x)*(1.-iAnim.z)+pose(iAnim.y)*iAnim.z; p=(m*vec4(p,1.)).xyz; n=mat3(m)*n;
  #endif
  #ifdef INST
    p*=iScl.xyz; float c=cos(iPos.w), s=sin(iPos.w); 
    p.z+=p.y*iFx.y; p.x+=p.y*iFx.z;
    p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)+iPos.xyz; n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
    fx=vec4(iScl.w,iAnim.w,iFx.x,iFx.w); tint=iTint;
  #else
    p=(modelMatrix*vec4(p,1.)).xyz; n=mat3(modelMatrix)*n;
  #endif
}`;

const VERT = /* glsl */ `${HEAD}
varying vec3 vN; varying vec3 vC; varying vec2 vUv; varying vec4 vFx; varying vec4 vTint; varying vec3 vW; varying float vD;
void main(){ vec3 p=position, n=normal; vec4 fx,t; place(p,n,fx,t); vN=n; vC=color.rgb; vFx=fx; vTint=t; vW=p;
  #ifdef MAP
  vUv=uv;
  #else
  vUv=vec2(0.);
  #endif
  vec4 v=viewMatrix*vec4(p,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`;

const FRAG = /* glsl */ `
uniform vec3 sun, sunCol, shade, fogCol; uniform vec2 fog; uniform float time;
#ifdef MAP
uniform sampler2D map;
#endif
varying vec3 vN; varying vec3 vC; varying vec2 vUv; varying vec4 vFx; varying vec4 vTint; varying vec3 vW; varying float vD;
float h3(vec3 p){ return fract(sin(dot(floor(p*18.),vec3(12.9,78.2,37.7)))*43758.5); }
void main(){
  vec3 c=vC;
  #ifdef MAP
  c*=texture2D(map,vUv).rgb;
  #endif
  if(vFx.y>0. && h3(vW)<vFx.y) discard;
  c=mix(c,vTint.rgb*(0.35+dot(c,vec3(.3,.5,.2))*1.1),vTint.a);
  vec3 n=normalize(vN); float l=dot(n,sun); float k=smoothstep(-.02,.16,l)*.72+smoothstep(.45,.62,l)*.28;
  vec3 lit=c*mix(shade,sunCol,k); 
  #ifdef INST
  vec3 e=normalize(cameraPosition-vW); float rim=pow(1.-max(dot(n,e),0.),3.); lit+=rim*.22*(c+.25)*(l*.5+.6);
  lit+=vFx.z*vec3(1.,.82,.35)*(rim*1.3+.06+.05*sin(time*5.));
  #endif
  lit=mix(lit,vec3(1.,.97,.9),vFx.x);
  lit=mix(lit,fogCol,smoothstep(fog.x,fog.y,vD));
  gl_FragColor=vec4(lit,1.); }`;

const OUTV = /* glsl */ `${HEAD}
uniform vec2 px; uniform float outline; varying float vK; varying vec3 vW; varying float vD;
void main(){ vec3 p=position, n=smo.xyz; vec4 fx,t; place(p,n,fx,t); vW=p; vK=fx.y; vec4 v=viewMatrix*vec4(p,1.); vD=-v.z; vec4 q=projectionMatrix*v;
  vec2 d=(projectionMatrix*viewMatrix*vec4(n,0.)).xy; float len=max(length(d),1e-4); q.xy+=d/len*px*2.*outline*q.w*(1.+fx.z*.5); q.z+=.0006*q.w; gl_Position=q; }`;
const OUTF = /* glsl */ `uniform vec3 ink, fogCol; uniform vec2 fog; varying float vK; varying vec3 vW; varying float vD;
float h3(vec3 p){ return fract(sin(dot(floor(p*18.),vec3(12.9,78.2,37.7)))*43758.5); }
void main(){ if(vK>0. && h3(vW)<vK) discard; gl_FragColor=vec4(mix(ink,fogCol,smoothstep(fog.x,fog.y,vD)),1.); }`;
const SHV = /* glsl */ `${HEAD}
uniform vec3 sun; uniform float ground; varying float vK;
void main(){ vec3 p=position, n=normal; vec4 fx,t; place(p,n,fx,t); vK=fx.y; float h=max(p.y-ground,0.); p.xz-=sun.xz/sun.y*h; p.y=ground+.012; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const SHF = /* glsl */ `uniform vec4 shadowCol; varying float vK; void main(){ if(vK>.6) discard; gl_FragColor=shadowCol; }`;

export interface ToonOpts { inst?: boolean; bones?: THREE.Texture | null; map?: THREE.Texture | null; ground?: number }
function defs(o: ToonOpts): Record<string, string> {
  const d: Record<string, string> = {}; if (o.inst) d.INST = ''; if (o.bones) d.SKIN = ''; if (o.map) d.MAP = ''; return d;
}
export function toonMaterials(o: ToonOpts): { main: THREE.ShaderMaterial; outline: THREE.ShaderMaterial; shadow: THREE.ShaderMaterial } {
  const own = { bones: { value: o.bones ?? null }, map: { value: o.map ?? null }, ground: { value: o.ground ?? 0 } }, defines = defs(o);
  const main = new THREE.ShaderMaterial({ defines, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...own, sun: env.sun, sunCol: env.sunCol, shade: env.shade, fogCol: env.fogCol, fog: env.fog, time: env.time } });
  const outline = new THREE.ShaderMaterial({ defines, vertexShader: OUTV, fragmentShader: OUTF, side: THREE.BackSide, uniforms: { ...own, px: env.px, outline: env.outline, ink: env.ink, fogCol: env.fogCol, fog: env.fog } });
  const shadow = new THREE.ShaderMaterial({
    defines, vertexShader: SHV, fragmentShader: SHF, uniforms: { ...own, sun: env.sun, shadowCol: env.shadowCol }, transparent: true, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  return { main, outline, shadow };
}
