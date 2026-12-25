import * as THREE from 'three';

/** 화면 전체가 함께 쓰는 빛과 안개. 지역마다 값을 갈아 끼운다. */
export const NL = 10;
export const env = {
  sunDir: { value: new THREE.Vector3(-0.45, 0.62, 0.38).normalize() }, sunCol: { value: new THREE.Color(2.4, 2.1, 1.7) }, skyCol: { value: new THREE.Color(0.34, 0.42, 0.56) }, gndCol: { value: new THREE.Color(0.12, 0.1, 0.09) },
  rimCol: { value: new THREE.Color(0.5, 0.6, 0.8) }, fogCol: { value: new THREE.Color(0.1, 0.12, 0.16) }, /** 짙기, 높이에 따라 옅어지는 정도, 바닥에 깔리는 안개, 최댓값 */ fogP: { value: new THREE.Vector4(0.12, 0.5, 0.12, 0.96) },
  shMap: { value: null as THREE.Texture | null }, shMat: { value: new THREE.Matrix4() }, shPx: { value: 1 / 2048 }, time: { value: 0 }, texA: { value: null as THREE.Texture | null }, texN: { value: null as THREE.Texture | null }, cap: { value: new THREE.Vector4(0, 0, 0, 0) }, field: { value: new THREE.Vector4(0, -7, 6, 10) }, wind: { value: 1 }, wet: { value: 0 },
  lp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, lc: { value: Array.from({ length: NL }, () => new THREE.Color(0, 0, 0)) },
};
export const LIT = /* glsl */ `
uniform vec3 sunDir, sunCol, skyCol, gndCol, rimCol, fogCol; uniform vec4 fogP; uniform sampler2D shMap; uniform mat4 shMat; uniform float shPx, time; uniform vec4 field; uniform vec4 lp[${NL}]; uniform vec3 lc[${NL}];
float hash1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+1.),f.x),f.y); }
float shadowAt(vec3 w, vec3 n){
  #ifdef NOSH
  return 1.;
  #else
  vec3 p=(shMat*vec4(w+n*.05,1.)).xyz; if(p.x<.003||p.y<.003||p.x>.997||p.y>.997) return 1.; float z=p.z-.0014, s=0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) s+=step(z,texture2D(shMap,p.xy+vec2(float(i),float(j))*shPx*1.3).r); return s/9.;
  #endif
}
vec3 shade(vec3 alb, float ro, float me, float ao, vec3 n, vec3 w, float rimK){
  vec3 v=normalize(cameraPosition-w); float nl=max(dot(n,sunDir),0.), nv=max(dot(n,v),1e-3); vec3 F0=mix(vec3(.04),alb,me), dc=alb*(1.-me); float a=max(ro*ro,.02), sh=nl>0.?shadowAt(w,n):0.;
  vec3 h=normalize(sunDir+v); float nh=max(dot(n,h),0.), lh=max(dot(sunDir,h),.1), d=nh*nh*(a*a-1.)+1.; float sp=min(a*a/(d*d*lh*lh*(ro*4.+2.)),9.);
  vec3 c=(dc+F0*sp)*sunCol*nl*sh; vec3 am=mix(gndCol,skyCol,n.y*.5+.5); c+=dc*am*ao;
  vec3 r=reflect(-v,n); vec3 e=mix(gndCol*.7,skyCol*1.5,smoothstep(-.35,.55,r.y))*(ro<.2&&me<.1?.55:1.)+sunCol*.22*pow(max(dot(r,sunDir),0.),mix(36.,3.,ro)); c+=e*(F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.))*ao*1.25;
  #ifndef NOLIGHT
  for(int i=0;i<${NL};i++){ vec3 q=lp[i].xyz-w; float d2=dot(q,q), R=lp[i].w; float k=clamp(1.-d2/(R*R),0.,1.); if(k<=0.) continue; q/=sqrt(d2+1e-4); k=k*k/(1.+d2*.9); float l=max(dot(n,q),0.); float s2=pow(max(dot(normalize(q+v),n),0.),mix(90.,6.,ro)); c+=(dc*(.22+.78*l)+F0*s2*3.*l)*lc[i]*k*mix(1.,ao,.5); }
  #endif
  return c+rimCol*pow(1.-nv,3.5)*rimK*(.35+.65*max(n.y,0.))*ao;
}
vec3 fogged(vec3 c, vec3 w){ vec2 o=max(abs(w.xz-field.xy)-field.zw,0.); float d=length(o); float n=vnoise(w.xz*.22+vec2(time*.06,time*.03))*.6+vnoise(w.xz*.6-vec2(time*.09,0.))*.4;
  float lo=exp(-max(w.y+.2,0.)*fogP.y*2.2); float f=1.-exp(-d*fogP.x*(.6+.8*n)*(.55+.45*lo)); f=max(f,fogP.z*lo*smoothstep(.25,.85,n)); return mix(c,fogCol,min(f,fogP.w)); }
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
`;
/** 재질 그림마다의 평균 밝기. 그림을 색이 아니라 결로만 쓸 때 나눈다. */
const MEAN = [[0.0928, 0.0727, 0.0476], [0.1889, 0.1159, 0.0546], [0.3176, 0.2337, 0.1044], [0.1463, 0.1079, 0.0768], [0.0904, 0.0608, 0.0311], [0.3008, 0.274, 0.2299], [0.2011, 0.1695, 0.1133], [0.3788, 0.3784, 0.3884], [0.6325, 0.4016, 0.2242], [0.2972, 0.2219, 0.1497], [0.0518, 0.0411, 0.0344], [0.2772, 0.2289, 0.1518], [0.282, 0.2452, 0.2088], [0.1849, 0.1493, 0.1173], [0.1268, 0.1039, 0.0625], [0.1717, 0.1212, 0.0509]];
export const TEX = /* glsl */ `
precision highp sampler2DArray; uniform sampler2DArray texA, texN; const vec3 MEAN[16]=vec3[16](${MEAN.map((m) => `vec3(${m.join(',')})`).join(',')});
vec3 texRgb(vec2 uv, float l){ return lin(texture(texA,vec3(uv,l)).rgb); }
vec3 texNh(vec2 uv, float l){ vec3 t=texture(texN,vec3(uv,l)).rgb; return vec3(t.xy*2.-1.,t.z); }
`;
export const litUniforms = (): Record<string, THREE.IUniform> => ({ sunDir: env.sunDir, sunCol: env.sunCol, skyCol: env.skyCol, gndCol: env.gndCol, rimCol: env.rimCol, fogCol: env.fogCol, fogP: env.fogP, shMap: env.shMap, shMat: env.shMat, shPx: env.shPx, time: env.time, lp: env.lp, lc: env.lc, field: env.field });

const PLACE = /* glsl */ `
uniform float time, wind; attribute vec4 mat;
#ifdef SKIN
uniform sampler2D bones; attribute vec4 ji; attribute vec4 jw;
mat4 boneAt(float b, float f){ int x=int(b)*3, y=int(f); vec4 r0=texelFetch(bones,ivec2(x,y),0), r1=texelFetch(bones,ivec2(x+1,y),0), r2=texelFetch(bones,ivec2(x+2,y),0); return mat4(r0.x,r1.x,r2.x,0., r0.y,r1.y,r2.y,0., r0.z,r1.z,r2.z,0., r0.w,r1.w,r2.w,1.); }
mat4 pose(float f){ mat4 m=boneAt(ji.x,f)*jw.x; if(jw.y>0.)m+=boneAt(ji.y,f)*jw.y; if(jw.z>0.)m+=boneAt(ji.z,f)*jw.z; if(jw.w>0.)m+=boneAt(ji.w,f)*jw.w; return m; }
#endif
attribute vec4 iPos; attribute vec4 iScl; attribute vec4 iAnim;
void place(inout vec3 p, inout vec3 n, vec2 fx){
  float sw=mat.w*wind; if(sw>0.){ float t=time*2.1+iPos.x*1.7+iPos.z*1.3; p.z-=sw*(.05+.045*sin(t+p.y*4.)); p.x+=sw*.05*sin(t*1.3+p.y*3.+p.x*5.); }
  #ifdef SKIN
  mat4 m=pose(iAnim.x)*(1.-iAnim.z)+pose(iAnim.y)*iAnim.z; p=(m*vec4(p,1.)).xyz; n=mat3(m)*n;
  #endif
  p*=iScl.xyz; float c=cos(iPos.w), s=sin(iPos.w); p.z+=p.y*fx.x; p.x+=p.y*fx.y; p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)+iPos.xyz; n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
}`;
const AV = /* glsl */ `${PLACE}
attribute vec4 color; attribute vec4 iTint; attribute vec4 iFx; varying vec3 vN, vW;
#ifdef LAY
attribute float lay; varying float vL; varying vec3 vO, vR;
#endif
 varying vec4 vC, vM, vT, vF; varying vec2 vUv;
void main(){ vec3 p=position, n=normal;
  #ifdef LAY
  vL=lay; vO=position*iScl.xyz; vR=normal;
  #endif
  place(p,n,iFx.yz); vN=n; vW=p; vC=color; vM=mat; vT=iTint; vF=vec4(iScl.w,iAnim.w,iFx.x,iFx.w);
  #ifdef MAP
  vUv=uv;
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const AF = /* glsl */ `${LIT}
#ifdef LAY
${TEX}
varying float vL; varying vec3 vO, vR; uniform vec4 cap;
#endif
varying vec3 vN, vW; varying vec4 vC, vM, vT, vF; varying vec2 vUv;
#ifdef MAP
uniform sampler2D map;
#endif
float h3(vec3 p){ p=floor(p*26.); return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
void main(){
  vec3 c=vC.rgb;
  #ifdef MAP
  c*=texture2D(map,vUv).rgb;
  #endif
  float edge=0.; if(vF.y>0.){ float k=h3(vW)*.45+vnoise(vW.xy*7.+vW.z*3.)*.55; if(k<vF.y) discard; edge=smoothstep(vF.y+.12,vF.y,k); }
  c=lin(c); vec3 n=normalize(gl_FrontFacing?vN:-vN); float ro=vM.x;
  #ifdef LAY
  if(vL<15.5){ vec3 b=pow(abs(vR),vec3(5.)); b/=b.x+b.y+b.z; float l=floor(vL+.5); vec3 q=vO*.62; vec3 t=texRgb(q.zy,l)*b.x+texRgb(q.xz,l)*b.y+texRgb(q.xy,l)*b.z; c*=clamp(t/MEAN[int(l)],0.,2.6); vec3 h=texNh(q.zy,l)*b.x+texNh(q.xz,l)*b.y+texNh(q.xy,l)*b.z; c*=.55+.75*h.z; n=normalize(n+(b.x>.5?vec3(0.,h.y,h.x):b.y>.5?vec3(h.x,0.,h.y):vec3(h.x,h.y,0.))*.7); }
  float k=smoothstep(.35,.8,n.y+vnoise(vW.xz*2.5+vW.y)*.5-.25)*cap.a*step(vM.z,.01)*(1.-vM.w); c=mix(c,cap.rgb,k); ro=mix(ro,.8,k);
  #endif
  c=mix(c,vT.rgb*(.12+dot(c,vec3(.3,.5,.2))*1.5),vT.a);
  vec3 o=shade(c,ro,vM.y,vC.a,n,vW,1.); o+=c*vM.z*5.*(.85+.15*sin(time*3.+vW.y*6.));
  float nv=1.-max(dot(n,normalize(cameraPosition-vW)),0.); vec3 fl=skyCol*1.5+sunCol*.22; fl/=1.+dot(fl,vec3(.8)); o+=vF.w*((c+.012)*fl*(.55+.45*n.y)+rimCol*pow(nv,2.4)*(.3+.7*max(n.y+.2,0.))*.62); o+=vF.z*vec3(1.6,.75,.25)*nv*nv*1.6; o+=edge*vec3(5.,1.6,.4); o=mix(o,vec3(1.7,1.45,1.15),vF.x); gl_FragColor=vec4(fogged(o,vW),1.); }`;
const SV = /* glsl */ `${PLACE}
attribute vec4 iFx; varying float vK; void main(){ vec3 p=position, n=normal; place(p,n,iFx.yz); vK=iAnim.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const SF = 'varying float vK; void main(){ if(vK>.55) discard; gl_FragColor=vec4(1.); }';
export function actorMaterials(o: { bones?: THREE.Texture | null; map?: THREE.Texture | null; lay?: boolean }): { main: THREE.ShaderMaterial; shadow: THREE.ShaderMaterial } {
  const defines: Record<string, string> = {}; if (o.bones) defines.SKIN = ''; if (o.map) defines.MAP = ''; if (o.lay) defines.LAY = ''; const own = { bones: { value: o.bones ?? null }, map: { value: o.map ?? null }, wind: env.wind };
  return { main: new THREE.ShaderMaterial({ defines, vertexShader: AV, fragmentShader: AF, uniforms: { ...own, ...litUniforms(), texA: env.texA, texN: env.texN, cap: env.cap }, side: THREE.DoubleSide }), shadow: new THREE.ShaderMaterial({ defines, vertexShader: SV, fragmentShader: SF, uniforms: { ...own, time: env.time }, side: THREE.DoubleSide }) };
}

const FSV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy*2.,0.,1.); }';
const DOWN = /* glsl */ `uniform sampler2D src; uniform vec2 px; uniform float first; varying vec2 vUv; vec3 s(vec2 o){ vec3 c=min(texture2D(src,vUv+o*px).rgb,vec3(12.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,1.7,l); } return c; }
void main(){ gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.1875,1.); }`;
const UP = /* glsl */ `uniform sampler2D src; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c+=texture2D(src,vUv+vec2(float(i),float(j))*px).rgb*(i==0&&j==0?.25:(i==0||j==0?.125:.0625)); gl_FragColor=vec4(c,1.); }`;
const COMP = /* glsl */ `uniform sampler2D src, blm; uniform float bloomK, expo, sat, vig, time, dim; uniform vec3 lift, gain; varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); } float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); }
void main(){ vec3 c=texture2D(src,vUv).rgb+texture2D(blm,vUv).rgb*bloomK; c=aces(c*expo); float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,sat); c=c*gain+lift*(1.-c); vec2 q=vUv-.5; c*=1.-vig*smoothstep(.12,.62,dot(q,q)*1.5); c*=dim; c=pow(max(c,0.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy)-.5)*.018; gl_FragColor=vec4(c,1.); }`;

/** 그림자, 높은 밝기 화면, 번짐, 색 보정. 품질을 낮추면 단계를 줄인다. */
export class Pipeline {
  readonly post = { bloom: 0.55, expo: 1, sat: 0.92, vig: 0.55, dim: 1, lift: new THREE.Color(0, 0, 0), gain: new THREE.Color(1, 1, 1) };
  private sh!: THREE.WebGLRenderTarget; private hdr!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = []; readonly shCam = new THREE.OrthographicCamera(-16, 16, 16, -16, 1, 70);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1)); private scn = new THREE.Scene(); private oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private comp: THREE.ShaderMaterial; private w = 1; private h = 1; level = 2; private made = '';
  /** 그림자가 덮는 땅: 중심과 반지름 */
  focus = { x: 0, z: -8, r: 15 };
  constructor(readonly r: THREE.WebGLRenderer) {
    const mk = (fs: string, u: Record<string, THREE.IUniform>, add = false): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...(add ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : {}) });
    this.down = mk(DOWN, { src: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }); this.up = mk(UP, { src: { value: null }, px: { value: new THREE.Vector2() } }, true);
    this.comp = mk(COMP, { src: { value: null }, blm: { value: null }, bloomK: { value: 0 }, expo: { value: 1 }, sat: { value: 1 }, vig: { value: 0 }, dim: { value: 1 }, time: env.time, lift: { value: this.post.lift }, gain: { value: this.post.gain } }); this.quad.frustumCulled = false; this.scn.add(this.quad); this.shCam.layers.set(1);
  }
  private alloc(): void {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()); const key = `${s.x}x${s.y}x${this.level}`; if (key === this.made) return; this.made = key; this.w = Math.max(2, s.x); this.h = Math.max(2, s.y); this.sh?.dispose(); this.hdr?.dispose(); for (const m of this.mips) m.dispose(); this.mips = [];
    const ss = this.level >= 2 ? 2048 : 1024; this.sh = new THREE.WebGLRenderTarget(ss, ss, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(ss, ss, THREE.UnsignedIntType) }); env.shMap.value = this.sh.depthTexture; env.shPx.value = 1 / ss;
    this.hdr = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: this.level >= 2 ? 4 : this.level === 1 ? 2 : 0 }); let w = this.w, h = this.h; for (let i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })); }
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scn, this.oc); }
  render(scene: THREE.Scene, cam: THREE.Camera, over: THREE.Scene): void {
    this.alloc(); const R = this.r, f = this.focus, c = this.shCam, d = env.sunDir.value; R.autoClear = true;
    const step = (f.r * 2) / this.sh.width, sx = Math.round(f.x / step) * step, sz = Math.round(f.z / step) * step; c.left = c.bottom = -f.r; c.right = c.top = f.r; c.position.set(sx + d.x * 35, d.y * 35, sz + d.z * 35); c.lookAt(sx, 0, sz); c.updateProjectionMatrix(); c.updateMatrixWorld();
    env.shMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const keep = env.shMap.value; env.shMap.value = null; R.setRenderTarget(this.sh); R.render(scene, c); env.shMap.value = keep;
    R.setRenderTarget(this.hdr); R.render(scene, cam); R.autoClear = false;
    if (this.level > 0) {
      let src: THREE.WebGLRenderTarget = this.hdr; for (let i = 0; i < this.mips.length; i++) { this.down.uniforms.src.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, this.mips[i]); src = this.mips[i]; }
      for (let i = this.mips.length - 1; i > 0; i--) { this.up.uniforms.src.value = this.mips[i].texture; this.up.uniforms.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.pass(this.up, this.mips[i - 1]); }
    }
    const u = this.comp.uniforms, p = this.post; u.src.value = this.hdr.texture; u.blm.value = this.mips[0].texture; u.bloomK.value = this.level > 0 ? p.bloom * 0.35 : 0; u.expo.value = p.expo; u.sat.value = p.sat; u.vig.value = p.vig; u.dim.value = p.dim; this.pass(this.comp, null); R.setRenderTarget(null); R.render(over, cam); R.autoClear = true;
  }
}

/** 재질 그림(4×4로 붙인 한 장)을 층 열여섯 개로 나눠 올린다. */
export async function loadTextures(base: string): Promise<void> {
  const one = async (f: string): Promise<THREE.DataArrayTexture> => {
    const im = new Image(); im.src = `${base}${f}.webp`; await im.decode(); const S = im.width / 4, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); const d = new Uint8Array(S * S * 4 * 16);
    for (let i = 0; i < 16; i++) d.set(g.getImageData((i % 4) * S, Math.floor(i / 4) * S, S, S).data, i * S * S * 4);
    const t = new THREE.DataArrayTexture(d, S, S, 16); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  };
  [env.texA.value, env.texN.value] = await Promise.all([one('albedo'), one('normal')]);
}
