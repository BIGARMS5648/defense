import * as THREE from 'three';
import { Rng, hash } from '../core/rng';
import { REGIONS } from '../data/stages';
import type { ModelStore } from './models';
import { Actors } from './actors';
import { env } from './toon';

interface Look { sun: [number, number, number]; shade: [number, number, number]; near: [string, number, number][]; far: [string, number, number][]; fog: [number, number]; gate: [string, number]; patch: string; edge: string; floor: string; floor2: string; tint?: [number, number, number, number]; torch?: boolean }
/** 지역마다 길가에 놓을 소품. [모델, 크기, 얼마나 자주] */
const LOOKS: Look[] = [
  { sun: [1.08, 1.03, 0.92], shade: [0.6, 0.64, 0.8], fog: [27, 52], gate: ['p_m_castle', 2.6], patch: '#7dbb4c', edge: '#b9975f', floor: '#d6b98a', floor2: '#c7a673', near: [['p_m_detail_treeA', 2.2, 5], ['p_m_detail_treeB', 2.2, 4], ['p_m_detail_treeC', 2.1, 4], ['p_v_plantA_forest', 1.4, 5], ['p_v_rocksB_forest', 0.8, 2], ['p_m_detail_rocks_small', 1.8, 2], ['p_barrel_small', 0.62, 1], ['p_m_farm_plot', 1.3, 1]], far: [['p_m_house', 1.7, 3], ['p_m_mill', 1.8, 2], ['p_m_detail_forestA', 2.4, 4], ['p_m_detail_hill', 2.6, 3], ['p_m_mountain', 4, 2]] },
  { sun: [1.12, 0.96, 0.8], shade: [0.66, 0.5, 0.66], fog: [26, 50], gate: ['p_m_market', 3.4], patch: '#d9a75e', edge: '#c78f4c', floor: '#d8a873', floor2: '#c9935d', near: [['p_v_plantA_desert', 1.6, 4], ['p_v_plantB_desert', 1.6, 4], ['p_v_rocksA_desert', 1, 5], ['p_v_rocksB_desert', 1, 5], ['p_barrel_large', 0.5, 2], ['p_box_large', 0.55, 2], ['p_crates_stacked', 0.55, 2], ['p_banner_yellow', 0.6, 2], ['p_table_medium_tablecloth_decorated_B', 0.6, 2], ['p_keg_decorated', 0.5, 1]], far: [['p_m_market', 2.2, 5], ['p_m_mountain', 3.4, 4], ['p_m_watchtower', 2, 2]], tint: [1.15, 0.72, 0.42, 0.45] },
  { sun: [0.98, 1.04, 0.9], shade: [0.48, 0.6, 0.66], fog: [21, 42], gate: ['p_m_mine', 3.2], patch: '#59834f', edge: '#7d7a4e', floor: '#a89a70', floor2: '#94875f', near: [['p_v_plantA_forest', 1.9, 5], ['p_v_plantB_forest', 1.9, 5], ['mushroom', 1.1, 5], ['p_v_rocksA_forest', 0.9, 3], ['p_s_treeB_graveyard', 0.85, 3], ['p_s_cauldron', 0.7, 1], ['p_barrel_small_stack', 0.6, 1]], far: [['p_m_detail_forestB', 2.6, 6], ['mushroom', 2.6, 3], ['p_m_detail_hill', 2.6, 3]], tint: [0.62, 0.95, 0.62, 0.25] },
  { sun: [1.05, 1.06, 1.1], shade: [0.6, 0.7, 0.95], fog: [24, 46], gate: ['p_m_mountain', 4.6], patch: '#ffffff', edge: '#a9c2dd', floor: '#c4cede', floor2: '#aebcd2', near: [['p_n_Tree1', 0.9, 4], ['p_n_Tree4', 0.85, 4], ['p_n_Bush1', 0.8, 4], ['p_n_Rock1', 0.5, 3], ['p_n_Rock2', 0.5, 3], ['p_barrel_small', 0.6, 1], ['p_torch_lit', 0.9, 1]], far: [['p_m_mountain', 3.6, 5], ['p_n_Tree1', 1.6, 5], ['p_m_house', 1.7, 2]], tint: [0.94, 0.98, 1.1, 0.55] },
  { sun: [0.92, 0.9, 1.08], shade: [0.42, 0.4, 0.68], fog: [20, 42], gate: ['p_s_shrine', 2.6], patch: '#5f6b58', edge: '#6d6780', floor: '#8b869c', floor2: '#777189', near: [['p_s_gravestone', 0.62, 6], ['p_s_treeA_graveyard', 0.8, 3], ['p_s_treeC_graveyard', 0.8, 3], ['p_s_fence', 0.8, 3], ['p_s_jackolantern_big', 0.55, 2], ['p_s_pumpkinLarge', 0.7, 2], ['p_s_lampPost', 0.7, 2], ['p_s_coffinA_bottom', 0.55, 2], ['p_s_candleBundle', 0.7, 2], ['p_s_detail_graveyard', 0.8, 3]], far: [['p_s_treeD_graveyard', 1.7, 5], ['p_s_shrine', 1.4, 2], ['p_m_detail_hill', 2.6, 3], ['p_m_watchtower', 2, 1]] },
  { sun: [1.15, 0.92, 0.82], shade: [0.52, 0.34, 0.5], fog: [22, 44], gate: ['p_stairs_wide', 0.9], patch: '#5a3038', edge: '#ff7a2a', floor: '#8d6f74', floor2: '#7a5c63', near: [['p_pillar_decorated', 0.55, 3], ['p_pillar', 0.55, 3], ['p_banner_triple_red', 0.55, 3], ['p_torch_lit', 1, 4], ['p_chest_gold', 0.6, 2], ['p_coin_stack_large', 0.7, 2], ['p_rubble_half', 0.4, 3], ['p_sword_shield_gold', 0.6, 1], ['p_wall_broken', 0.45, 2]], far: [['p_wall_archedwindow_gated', 0.9, 4], ['p_m_castle', 2.4, 3], ['p_m_mountain', 3.6, 3], ['p_pillar', 1.1, 3]], tint: [1.1, 0.72, 0.68, 0.2], torch: true },
];
const col = (h: string): THREE.Color => { const n = parseInt(h.slice(1), 16); return new THREE.Color().setRGB((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, THREE.LinearSRGBColorSpace); };

const GVS = 'varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }';
const GFS = /* glsl */ `
uniform vec3 ground, patchc, road, edge, floorA, floorB, fogCol, sunCol, shade; uniform vec2 fog; uniform float time, lava, seed; varying vec3 vW; varying float vD;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
void main(){
  vec2 p=vW.xz; float w=n(p*1.1)*.5+n(p*2.7)*.25; vec3 c=mix(ground,patchc,smoothstep(.38,.42,n(p*.55)*.7+n(p*1.7)*.3)*.75);
  float tuft=step(.93,n(p*9.))*.12; c*=1.+tuft-.04*step(.7,n(p*3.3));
  float half_=3.75+w*.7, d=abs(p.x)-half_; 
  if(p.y<-2.6){ vec3 r=mix(road,road*.93,smoothstep(.5,.54,n(p*vec2(1.4,.7)))); r*=1.-.07*step(.8,n(p*5.)); r=mix(r,road*1.07,smoothstep(.62,.66,n(p*vec2(.8,.35)+9.)));
    float ed=smoothstep(-.32,-.26,d); vec3 e=lava>.5?mix(vec3(1.,.42,.08),vec3(1.,.85,.3),smoothstep(.3,.8,n(p*1.8+vec2(0.,time*.35)))) : edge; float moat=lava>.5?smoothstep(1.7,1.6,d):1.; r=mix(r,e,ed); c=d<0.?r:(lava>.5&&d<1.7?mix(c,e*(.92+.1*sin(time*2.+p.y)),moat):c); }
  if(p.y>-3.35){ float ff=smoothstep(4.62,4.56,abs(p.x)); vec2 q=p*vec2(1.,1.); float row=floor(q.y*2.); float bx=q.x*1.+mod(row,2.)*.5; vec2 g=vec2(fract(bx),fract(q.y*2.)); float line=step(.035,g.x)*step(.07,g.y); vec3 f=mix(floorA,floorB,step(.5,h(vec2(floor(bx),row)))); f*=mix(.8,1.,line); c=mix(c,f,ff*step(-3.35,p.y)); }
  c*=mix(sunCol,vec3(1.),.35); gl_FragColor=vec4(mix(c,fogCol,smoothstep(fog.x,fog.y,vD)),1.); }`;
const SKF = 'uniform vec3 a,b; varying vec2 vUv; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(.0,.75,vUv.y)),1.); }';

/** 길, 성벽 뒤 진영, 길가 소품, 하늘. 지역이 바뀔 때만 다시 짓는다. */
export class World {
  readonly group = new THREE.Group(); private props: Actors; private ground: THREE.Mesh; private gm: THREE.ShaderMaterial; private sky: THREE.Mesh; private sm: THREE.ShaderMaterial; region = -1; torches: [number, number, number][] = [];
  constructor(store: ModelStore) {
    this.props = new Actors(store); const u = (h = '#ffffff') => ({ value: col(h) });
    this.gm = new THREE.ShaderMaterial({ vertexShader: GVS, fragmentShader: GFS, uniforms: { ground: u(), patchc: u(), road: u(), edge: u(), floorA: u(), floorB: u(), fogCol: env.fogCol, sunCol: env.sunCol, shade: env.shade, fog: env.fog, time: env.time, lava: { value: 0 }, seed: { value: 1 } } });
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), this.gm); this.ground.renderOrder = -5; this.ground.position.z = -20;
    this.sm = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy*2.,.99999,1.); }', fragmentShader: SKF, uniforms: { a: u(), b: u() }, depthWrite: false, depthTest: false }); this.sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.sm); this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.group.add(this.sky, this.ground, this.props.group);
  }
  models(region: number): string[] { const l = LOOKS[region]; return [...new Set([...l.near, ...l.far].map((x) => x[0]).concat(l.gate[0]))]; }
  set(region: number): void {
    if (region === this.region) return; this.region = region; const R = REGIONS[region], l = LOOKS[region], g = this.gm.uniforms;
    env.sunCol.value.setRGB(...l.sun); env.shade.value.setRGB(...l.shade); env.fogCol.value.copy(col(R.sky[1])); env.fog.value.set(...l.fog);
    g.ground.value = col(R.ground); g.patchc.value = col(l.patch); g.road.value = col(R.road); g.edge.value = col(l.edge); g.floorA.value = col(l.floor); g.floorB.value = col(l.floor2); g.lava.value = region === 5 ? 1 : 0; g.seed.value = region * 3.7; this.sm.uniforms.a.value = col(R.sky[0]); this.sm.uniforms.b.value = col(R.sky[1]);
    const r = new Rng(hash(`world${region}`)), a = this.props; a.begin(); this.torches = []; const wNear = (x: [string, number, number]): number => x[2];
    const put = (m: string, x: number, z: number, s: number, rot: number): void => { const white = m.startsWith('p_n_'), t = l.tint; a.push(m, { x, y: 0, z, rot, s: s * r.range(0.86, 1.16), clip: 'idle', t: r.next() * 2, tint: t && (white || !m.startsWith('p_v_')) ? t : undefined }); if (m.includes('torch') || m.includes('jackolantern') || m.includes('lampPost')) this.torches.push([x, m.includes('lampPost') ? 1.75 : m.includes('jack') ? 0.35 : 1, z]); };
    for (const side of [-1, 1]) {
      const placed: [number, number][] = [];
      for (let i = 0; i < 150 && placed.length < 34; i++) { const z = -r.range(-2.2, 22), x = side * r.range(5.1, 9.8); if (z > -4 && Math.abs(x) < 6.4) continue; if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.35)) continue; placed.push([x, z]); const m = r.weighted(l.near, wNear); put(m[0], x, z, m[1], m[0].includes('wall') || m[0].includes('banner') ? r.range(-0.3, 0.3) : r.range(0, 6.28)); }
      for (let i = 0; i < 26; i++) { const m = r.weighted(l.far, wNear); put(m[0], side * r.range(10.5, 24), -r.range(-2, 34), m[1], r.range(-0.6, 0.6)); }
    }
    for (const side of [-1, 1]) a.push(l.gate[0], { x: side * (l.gate[0] === 'p_stairs_wide' ? 0 : 6.4), y: 0, z: -25, rot: 0, s: l.gate[1] * 1.3, clip: 'idle', t: 0, tint: l.tint });
    a.end();
  }
}
