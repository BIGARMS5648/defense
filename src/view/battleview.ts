import { WEATHER, type WeatherId } from '../data/weather';
import type { Hazard } from '../sim/weather';
import { num, tr } from '../core/i18n';
import { MERC, MODEL } from '../data/mercs';
import { PALJA } from '../data/palja';
import { TILES } from '../data/stages';
import { COLS, ROWS, WALL, unitX, type Battle, type Enemy, type Ev, type Unit } from '../sim/battle';
import { rgb, type Tile } from './quads';
import { Particles } from './particles';
import type { Stage } from './stage';
import type { Pose } from './actors';

export const STAR = ['#dfe6ee', '#dfe6ee', '#8fe36b', '#5fc0ff', '#b987ff', '#ffb52e', '#ff5d4d', '#ff74dc'];
const EL: Record<string, string> = { fire: '#ff8a3a', ice: '#8fe0ff', volt: '#ffe84a', poison: '#a6ec4a' };
interface UV { x: number; z: number; y: number; rot: number; swing: number; cast: number; act: string; actT: number; idle: number; born: number; drop: boolean; pop: number; idleT: number; look: number }
interface EV { x: number; z: number; px: number; pz: number; t: number; rot: number; hit: number; swing: number; swingT: number; seen: number; hp: number; hpT: number }
interface Num { x: number; y: number; z: number; t: number; n: number; key: string; crit: boolean; col: string; txt?: string; size: number; vx: number; life: number }
interface Corpse { model: string; x: number; z: number; y: number; t: number; s: number; big: boolean; clip: boolean; vx: number; vz: number; tint?: Pose['tint'] }
export interface Hand { uid: number; up?: number; x: number; z: number; vx: number }

export class BattleView {
  private us = new Map<number, UV>(); private es = new Map<number, EV>(); private nums: Num[] = []; private corpses: Corpse[] = []; private sh = new Map<number, { x: number; z: number; t: number }>(); readonly p = new Particles(); clock = 0; wallHit: number[] = Array(8).fill(0); private lastAlive = new Map<number, { model: string; size: number }>();
  hand: Hand | null = null; hover: { c: number; r: number } | null = null; selected = 0; aim: { x: number; z: number; r: number; unit: boolean } | null = null; warn: { cells: number[]; t: number; id: string } | null = null; numbers = true; flashK = 1; finish: 'win' | 'lose' | null = null; pickUnits = false;
  onEvent: ((e: Ev) => void) | null = null; slow = 0;
  constructor(readonly g: Stage, public b: Battle) {}
  private A = (n: string) => (): Tile => this.g.atlas.shape(n);
  reset(b: Battle): void { this.b = b; this.us.clear(); this.es.clear(); this.nums = []; this.corpses = []; this.p.list = []; this.sh.clear(); this.hand = null; this.warn = null; this.selected = 0; this.finish = null; this.aim = null; this.wallHit.fill(0); }
  /** 한 칸 진행하기 직전에 부른다. 두 칸 사이를 부드럽게 잇기 위한 이전 위치를 적어 둔다. */
  pre(): void { for (const e of this.b.enemies) { const v = this.es.get(e.id); if (v) { v.px = v.x = e.x; v.pz = v.z = e.z; } } for (const s of this.b.shots) this.sh.set(s.id, { x: s.x, z: s.z, t: s.t }); }
  drain(): void { const ev = this.b.ev; if (!ev.length) return; this.b.ev = []; for (const e of ev) { this.event(e); this.onEvent?.(e); } }
  private num(x: number, z: number, n: number, o: { key: string; crit?: boolean; col?: string; txt?: string; size?: number; y?: number; life?: number }): void {
    if (!this.numbers && !o.txt) return; const same = !o.txt && this.nums.find((q) => q.key === o.key && q.t < 0.3); if (same) { same.n += n; same.t = Math.min(same.t, 0.05); same.crit ||= !!o.crit; if (o.crit) same.col = '#ffd23e'; return; }
    if (this.nums.length > 70) this.nums.shift(); this.nums.push({ x: x + (this.p.r.next() - 0.5) * 0.3, y: o.y ?? 1, z, t: 0, n, key: o.key, crit: !!o.crit, col: o.col ?? (o.crit ? '#ffd23e' : '#ffffff'), txt: o.txt, size: o.size ?? 1, vx: (this.p.r.next() - 0.5) * 0.5, life: o.life ?? 0.75 });
  }
  private puff(x: number, z: number, n: number, s: number, c = '#ffffff', y = 0.15): void { const k = rgb(c); this.p.burst(n, (r) => { const a = r.range(0, 6.28), v = r.range(0.6, 2); this.p.add(this.A('puff'), x, y, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.7, vy: r.range(0.3, 1.2), drag: 3, life: r.range(0.35, 0.65), s0: s * 0.5, s1: s * r.range(0.9, 1.3), rot: r.range(0, 6), r: k.r, gg: k.g, b: k.b, a: 0.92, fade: 0.35 }); }); }
  private sparks(x: number, y: number, z: number, n: number, c: string, v = 4, s = 0.3, add = 0.6): void { const k = rgb(c); this.p.burst(n, (r) => { const a = r.range(0, 6.28), u = r.range(0.4, 1) * v; this.p.add(this.A('spark'), x, y, z, { vx: Math.cos(a) * u, vz: Math.sin(a) * u * 0.6, vy: r.range(0.2, 1) * v, g: 7, drag: 1.5, life: r.range(0.25, 0.55), s0: s, s1: 0.02, rot: r.range(0, 3), vr: 6, r: k.r, gg: k.g, b: k.b, add }); }); }
  private ring(x: number, z: number, r: number, c: string, life = 0.4, from = 0.2, add = 0.4, y = 0.05): void { const k = rgb(c); this.p.add(this.A('ring'), x, y, z, { mode: 1, life, s0: r * 2 * from, s1: r * 2, r: k.r, gg: k.g, b: k.b, add, fade: 0.3 }); }
  private disc(x: number, z: number, r: number, c: string, life = 0.35, a = 0.5): void { const k = rgb(c); this.p.add(this.A('disc'), x, 0.045, z, { mode: 1, life, s0: r * 1.6, s1: r * 2, r: k.r, gg: k.g, b: k.b, a, add: 0.3, fade: 0.2 }); }
  private icon(name: string, x: number, y: number, z: number, o: { s?: number; fill?: string; life?: number; vy?: number; bg?: 'none' | 'paper' | 'gold' } = {}): void { this.p.add(() => this.g.atlas.icon(name, { fill: o.fill ?? '#fff', bg: o.bg ?? 'none' }), x, y, z, { life: o.life ?? 0.9, s0: (o.s ?? 0.6) * 0.6, s1: o.s ?? 0.6, vy: o.vy ?? 0.7, drag: 1.5, top: true, fade: 0.6 }); }
  private bolt(x: number, y: number, z: number, x2: number, y2: number, z2: number, w: number, c = '#fff27a', life = 0.16): void { const k = rgb(c); this.p.add(this.A('bolt'), x, y, z, { mode: 2, x2, y2, z2, w, s0: 1, s1: 0.4, life, r: k.r, gg: k.g, b: k.b, add: 0.7, fade: 0.2 }); }

  private event(e: Ev): void {
    const x = e.x ?? 0, z = -(e.z ?? 0), P = this.p, S = this.g;
    switch (e.t) {
      case 'hit': { this.num(x, z, e.n!, { key: `${e.uid}${e.el ?? ''}`, crit: e.crit, col: e.crit ? undefined : e.el ? EL[e.el] : undefined, y: (e.r ?? 1) + 0.25, size: e.big ? 1.15 : 1 }); const v = this.es.get(e.uid!); if (v) v.hit = this.clock; if (e.crit) this.sparks(x, 0.6, z, 4, '#ffe27a', 3.4, 0.34); else if (P.list.length < 500) P.add(this.A('spark'), x + P.r.range(-0.15, 0.15), 0.5, z + 0.3, { life: 0.12, s0: 0.5, s1: 0.2, rot: P.r.range(0, 1.5), add: 0.5 }); break; }
      case 'die': { const last = this.lastAlive.get(e.uid!), big = !!e.big; this.puff(x, z, big ? 14 : 5, big ? 1.1 : 0.6); this.sparks(x, 0.5, z, big ? 16 : 5, '#fff1c9', big ? 6 : 3.5, big ? 0.5 : 0.3); if (last) { const v = this.es.get(e.uid!); this.corpses.push({ model: last.model, x, z, y: 0, t: 0, s: last.size, big, clip: S.actors.hasClip(last.model, 'death'), vx: P.r.range(-0.6, 0.6), vz: -P.r.range(0.6, 1.8), tint: undefined }); void v; } if (big) { S.shake(0.5); this.ring(x, z, 3, '#ffe27a', 0.6); } break; }
      case 'slash': { const dx = e.x2! - x, dz = -e.z2! - z, L = Math.hypot(dx, dz) || 1; P.add(this.A('slash'), x + (dx / L) * Math.min(L, 1.1), 0.55, z + (dz / L) * Math.min(L, 1.1), { life: 0.16, s0: 1.1, s1: 1.5 + (e.r ?? 0.6) * 0.5, rot: Math.atan2(-dx, -dz) + P.r.range(-0.5, 0.5), a: 0.95, fade: 0.3, mode: 0 }); break; }
      case 'shoot': P.add(this.A('spark'), x, 0.62, z - 0.25, { life: 0.1, s0: 0.45, s1: 0.2, add: 0.5, rot: P.r.next() }); break;
      case 'land': { const c = e.el ? EL[e.el] : '#fff1c9'; if (e.id === 'bomb') { this.puff(x, z, 5, 0.8, '#fff0d8'); this.disc(x, z, e.r!, '#ffb347', 0.22); this.sparks(x, 0.3, z, 5, '#ffb347', 4); } else if (e.r) { this.ring(x, z, e.r, c, 0.26); this.sparks(x, 0.4, z, 3, c, 2.6, 0.26); } else this.sparks(x, 0.5, z, 2, c, 2.4, 0.22); break; }
      case 'bolt': this.bolt(x, 0.6, z, e.x2!, 0.5, -e.z2!, e.big ? 0.75 : 0.42); this.sparks(e.x2!, 0.5, -e.z2!, 2, '#fff27a', 2.6, 0.26); break;
      case 'react': { const c = e.id === 'steam' ? '#ffffff' : e.id === 'toxic' ? '#a6ec4a' : '#8fe0ff', txt = e.id === 'steam' ? tr(['증기 폭발', 'Steam Burst']) : e.id === 'toxic' ? tr(['맹독 폭발', 'Toxic Blast']) : tr(['갑옷 깨짐', 'Shatter']); this.ring(x, z, e.r!, c, 0.35); if (e.id === 'steam') this.puff(x, z, 6, 0.9); else this.sparks(x, 0.5, z, 7, c, 4.4, 0.36); this.num(x, z, 0, { key: 'react' + x, txt, col: c, y: 1.5, size: 0.72, life: 0.8 }); break; }
      case 'summon': { const u = this.b.unit(e.uid!); if (u) { this.vis(u).born = this.clock; this.vis(u).drop = true; } setTimeout(() => { this.puff(x, z, 7, 0.55, '#fff4dc'); this.ring(x, z, 0.8, STAR[e.star ?? 1], 0.35); }, 170); break; }
      case 'merge': {
        const u = this.b.unit(e.uid!), c = STAR[e.star!], n = e.star!; if (u) { const v = this.vis(u); v.born = this.clock; v.drop = false; v.x = x; v.z = z; v.look = this.clock + 1.1; }
        P.burst(8 + n * 2, (r, i) => { const k = i / (8 + n * 2), tx = e.x2! + (x - e.x2!) * k, tz = -e.z2! + (z + e.z2!) * k; const q = rgb(c); P.add(this.A('spark'), tx, 0.6, tz, { life: 0.25 + k * 0.3, s0: 0.5, s1: 0.05, rot: r.next() * 3, vy: r.range(0, 1), r: q.r, gg: q.g, b: q.b, add: 0.5 }); });
        const q = rgb(c); P.add(this.A('cone'), x, 1.6, z, { mode: 3, life: 0.5 + n * 0.05, s0: 0.9, s1: 1.2 + n * 0.12, w: 1.001, r: q.r, gg: q.g, b: q.b, add: 0.75, a: 0.8, fade: 0.2 }); this.ring(x, z, 0.9 + n * 0.22, c, 0.45); this.sparks(x, 0.6, z, 6 + n * 3, c, 3 + n * 0.5, 0.3 + n * 0.03);
        S.shake(0.08 + n * 0.05); if (n >= 5) S.zoom(0.05); if (e.big) { S.shake(0.6); S.zoom(0.14); this.slow = Math.max(this.slow, 0.7); this.num(x, z, 0, { key: 'leg', txt: tr(['전설 등장!', 'LEGEND!']), col: '#ffd23e', y: 2.1, size: 1.8, life: 1.6 }); this.ring(x, z, 4, '#ffd23e', 0.8); }
        else if (e.jackpot) { S.shake(0.35); S.zoom(0.08); this.slow = Math.max(this.slow, 0.3); this.num(x, z, 0, { key: 'jack', txt: tr(['대박!', 'JACKPOT!']), col: '#ffd23e', y: 1.9, size: 1.7, life: 1.2 }); P.burst(14, (r) => P.add(this.A('coin'), x, 0.8, z, { vx: r.range(-3, 3), vz: r.range(-2, 2), vy: r.range(3, 6), g: 13, floor: true, life: r.range(0.7, 1.1), s0: 0.28, s1: 0.24, vr: r.range(-6, 6) })); }
        if (e.a?.length) { this.slow = Math.max(this.slow, 0.5); S.zoom(0.1); const d = PALJA[e.a[0]]; this.num(x, z, 0, { key: 'fuse', txt: tr(d.name) + '!', col: '#ff8a5a', y: 2.5, size: 1.25, life: 1.7 }); this.icon(d.icon, x, 1.9, z, { bg: 'gold', s: 1.2, life: 1.5, fill: '#8e1a12' }); P.burst(12, (r) => P.add(this.A('paper'), x, 0.9, z, { vx: r.range(-2.4, 2.4), vz: r.range(-1.6, 1.6), vy: r.range(2, 5), g: 6, drag: 1, life: r.range(0.8, 1.4), s0: 0.24, s1: 0.2, vr: r.range(-8, 8) })); } break;
      }
      case 'charm': { const d = PALJA[e.id!]; this.icon(d.icon, x, 1.6, z, { bg: d.fused ? 'gold' : 'paper', s: 0.95, life: 1.1, fill: d.fused ? '#8e1a12' : '#2b2033' }); this.ring(x, z, 1, '#ffd84a', 0.5); if (e.a?.length) { this.num(x, z, 0, { key: 'fuse', txt: tr(d.name) + '!', col: '#ff8a5a', y: 2.3, size: 1.25, life: 1.6 }); S.zoom(0.1); this.slow = Math.max(this.slow, 0.5); } break; }
      case 'promote': this.ring(x, z, 1.6, '#ffd23e', 0.6); this.sparks(x, 0.7, z, 18, '#ffd23e', 5, 0.4); this.num(x, z, 0, { key: 'pro', txt: tr(['승진!', 'Promoted!']), col: '#ffd23e', y: 1.9, size: 1.4, life: 1.2 }); break;
      case 'fire': this.puff(x, z, 6, 0.6, '#e8d8c8'); this.num(x, z, 0, { key: 'bye' + x, txt: tr(['잘 가요', 'Bye!']), col: '#ffe9c9', y: 1.3, size: 0.9 }); break;
      case 'gold': if (e.n! >= 1 && P.list.length < 700) P.burst(Math.min(5, Math.ceil(e.n! / 3)), (r) => P.add(this.A('coin'), x, 0.6, z, { vx: r.range(-1.5, 1.5), vz: r.range(-0.6, 1.4), vy: r.range(2.5, 4.4), g: 12, floor: true, life: r.range(0.45, 0.75), s0: 0.24, s1: 0.2 })); break;
      case 'steal': this.num(x, z, 0, { key: 'st' + x, txt: `-${e.n}`, col: '#ffd23e', y: 1.4, size: 1 }); break;
      case 'wall': { const i = Math.max(0, Math.min(7, Math.floor(x + 4))); this.wallHit[i] = 1; if (e.big) { S.shake(0.45); this.puff(x, -WALL + 0.1, 5, 0.6, '#d8d0dc', 0.4); } else if (P.r.chance(0.5)) this.puff(x, -WALL + 0.1, 1, 0.4, '#d8d0dc', 0.4); break; }
      case 'heal': for (let i = 0; i < 6; i++) this.icon('health-normal', P.r.range(-3.5, 3.5), 0.7, -WALL + 0.4, { fill: '#8fe36b', s: 0.4, life: 0.8 }); break;
      case 'shield': case 'block': if (e.t === 'block') this.num(x, z, 0, { key: 'blk' + x.toFixed(1), txt: tr(['막음', 'Blocked']), col: '#a9d8ff', y: 1.3, size: 0.6, life: 0.4 }); break;
      case 'unshield': this.ring(x, z, 0.8, '#a9d8ff', 0.3); this.sparks(x, 0.6, z, 8, '#a9d8ff', 4, 0.36); break;
      case 'cast': { const u = this.b.unit(e.uid!); if (u) { this.vis(u).pop = this.clock; const c = u.def.color; this.ring(x, z, 0.75, c, 0.3, 0.6); } break; }
      case 'fx': this.fxEvent(e, x, z); break;
      case 'throw': P.add(() => S.atlas.icon('battered-axe', { fill: '#e8eef4' }), x, 0.9, z, { vx: (e.x2! - x) / 0.28, vz: (-e.z2! - z) / 0.28, vy: 2, g: 14, life: 0.28, s0: 0.9, s1: 0.9, vr: -22, fade: 0.95 }); break;
      case 'snipe': { const k = rgb('#ffe27a'); P.add(this.A('beam'), x, 0.7, z, { mode: 2, x2: e.x2!, y2: 0.6, z2: -e.z2!, w: 0.3, life: 0.22, r: k.r, gg: k.g, b: k.b, add: 0.7, fade: 0.1 }); this.sparks(e.x2!, 0.6, -e.z2!, 10, '#ffe27a', 5, 0.4); break; }
      case 'dice': this.icon(`dice-six-faces-${['one', 'two', 'three', 'four', 'five', 'six'][e.n! - 1]}`, x + P.r.range(-0.3, 0.3), 1.6, z, { s: 0.7, life: 0.8, fill: e.n === 6 ? '#ffd23e' : '#fff' }); break;
      case 'exec': this.num(x, z, 0, { key: 'ex' + x, txt: tr(['정리!', 'Out!']), col: '#ff8a5a', y: 1.2, size: 0.8 }); break;
      case 'revive': this.puff(x, z, 5, 0.6, '#c9b8ff'); this.num(x, z, 0, { key: 'rv' + x, txt: tr(['부활', 'Revive']), col: '#c9b8ff', y: 1.2, size: 0.7 }); break;
      case 'glare': { const k = rgb('#ff6ad5'); P.add(this.A('beam'), x, 0.8, z, { mode: 2, x2: e.x2!, y2: 0.6, z2: -e.z2!, w: 0.22, life: 0.35, r: k.r, gg: k.g, b: k.b, add: 0.6 }); break; }
      case 'drain': { const u = this.b.unit(e.uid!); if (u) P.add(this.A('orb'), u.x, 0.7, -u.z, { vx: (x - u.x) / 0.5, vz: (z + u.z) / 0.5, vy: 0.5, life: 0.5, s0: 0.3, s1: 0.1, r: 0.6, gg: 0.5, b: 1, add: 0.3 }); break; }
      case 'haz': { const d = WEATHER[e.id as WeatherId]; for (const i of e.cells ?? []) { const cx = unitX(i % COLS), cz = -Math.floor(i / COLS); if (e.id === 'icicle') { P.add(() => S.atlas.icon('icicles-aura', { fill: '#dff4ff' }), cx, 0.4, cz, { s0: 1.1, s1: 0.9, life: 0.35 }); this.sparks(cx, 0.4, cz, 10, '#dff4ff', 5, 0.4); this.ring(cx, cz, 0.9, '#bfe8ff'); } else if (e.id === 'lava') { this.sparks(cx, 0.3, cz, 12, '#ff8a2a', 6, 0.45); this.puff(cx, cz, 3, 0.6, '#5a3a3a'); } else { this.puff(cx, cz, 4, 0.7, d.color); this.ring(cx, cz, 0.8, d.color); } } if (e.id === 'icicle' || e.id === 'lava') S.shake(0.35); break; }
      case 'popup': this.puff(x, z, 9, 0.7, '#e8c98a'); S.shake(0.08); break;
      case 'charge': this.puff(x, z, 4, 0.6); this.icon('heavy-arrow', x, 1.6, z, { fill: '#ff6a5a', s: 0.6 }); break;
      case 'spit': { const q = rgb('#ff9a4a'); P.add(this.A('orb'), x, 1.1, z, { vx: 0, vz: (-WALL - z) / 0.35, vy: -1.6, life: 0.35, s0: 0.4, s1: 0.55, r: q.r, gg: q.g, b: q.b, add: 0.5, fade: 0.9 }); break; }
      case 'peel': this.sparks(x, 0.8, z, 4, '#ff6a5a', 3); break; case 'freed': this.sparks(x, 0.8, z, 12, '#ffe9c9', 4); this.num(x, z, 0, { key: 'fr' + x, txt: tr(['해제!', 'Freed!']), col: '#ffe9c9', y: 1.5, size: 0.9 }); break;
      case 'unlock': this.puff(x, -(e.z ?? 0), 8, 0.6, '#ffe9a6'); this.ring(x, -(e.z ?? 0), 0.9, '#ffd84a'); break;
      case 'boss': S.shake(0.9); this.slow = Math.max(this.slow, 0.2); break;
      case 'warn': this.warn = { cells: e.cells ?? [], t: this.clock + (e.n ?? 1), id: e.id! }; this.num(x, z, 0, { key: 'w', txt: '!', col: '#ff5a4a', y: 2.6, size: 2, life: 1 }); break;
      case 'bossact': { this.warn = null; const cells = (e.cells ?? []).map((i) => [unitX(i % COLS), -Math.floor(i / COLS)]); if (e.id === 'freeze') for (const [cx, cz] of cells) { this.puff(cx, cz, 2, 0.6, '#cfeeff'); this.sparks(cx, 0.4, cz, 4, '#cfeeff', 3); } if (e.id === 'spores') for (const [cx, cz] of cells) this.puff(cx, cz, 5, 0.7, '#e8b8ea'); if (e.id === 'seize') for (const [cx, cz] of cells) P.add(this.A('tag'), cx, 1, cz + 0.2, { life: 0.35, s0: 2.6, s1: 0.75, top: true, fade: 0.9 }); if (e.id === 'breath') { const q = rgb('#ff8a3a'); P.burst(40, (r) => { const k = r.next(); P.add(this.A('flame'), x + r.range(-0.4, 0.4), 1.6, z + 0.8, { vx: ((cells[1]?.[0] ?? 0) + r.range(-1.4, 1.4) - x) / 0.5, vz: (-WALL - z - 0.8) / 0.5, vy: -2.4, delay: k * 0.45, life: 0.5, s0: 0.5, s1: 1.2, add: 0.25, r: 1, gg: 0.6 + q.g * 0.4, b: 0.7 }); }); S.shake(0.8); } if (e.id === 'shuffle') { S.shake(0.4); for (const u of this.b.units) this.puff(u.x, -u.z, 2, 0.5); } if (e.id === 'summon') this.puff(x, z, 10, 0.9, '#c9b8ff'); break; }
      case 'wave': break;
      case 'king': S.shake(0.2); break;
    }
  }
  private fxEvent(e: Ev, x: number, z: number): void {
    const P = this.p, S = this.g, r = e.r ?? 1;
    switch (e.id) {
      case 'thunder': this.bolt(x - 0.6, 11, z - 3, x, 0, z, 1.7, '#ffffff', 0.3); this.bolt(x + 1, 11, z - 3, x + 0.3, 0, z + 0.2, 1, '#ffe84a', 0.24); this.disc(x, z, r, '#ffe84a', 0.4, 0.8); this.ring(x, z, r * 1.3, '#ffffff', 0.5); this.sparks(x, 0.4, z, 26, '#ffe84a', 8, 0.5); this.puff(x, z, 8, 0.9); S.shake(0.8); break;
      case 'freezeall': for (const q of this.b.enemies) { this.puff(q.x, -q.z, 1, 0.6, '#cfeeff'); P.add(this.A('flake'), q.x, 1.2, -q.z, { life: 0.8, s0: 0.2, s1: 0.7, vr: 2, r: 0.8, gg: 0.95, b: 1, add: 0.3 }); } S.shake(0.4); break;
      case 'ice': this.disc(x, z, r, '#bfeaff', 0.6, 0.7); this.ring(x, z, r, '#ffffff', 0.45); P.burst(12, (q) => { const a = q.range(0, 6.28), d = Math.sqrt(q.next()) * r; P.add(this.A('shard'), x + Math.cos(a) * d, 0.3, z + Math.sin(a) * d, { life: q.range(0.5, 0.9), s0: 0.1, s1: 0.42, rot: q.range(-0.4, 0.4), r: 0.75, gg: 0.93, b: 1, fade: 0.6 }); }); break;
      case 'fire': this.disc(x, z, r, '#ff7a2a', 0.45, 0.7); P.burst(10 + r * 5, (q) => { const a = q.range(0, 6.28), d = Math.sqrt(q.next()) * r; P.add(this.A('flame'), x + Math.cos(a) * d, 0.3, z + Math.sin(a) * d * 0.8, { vy: q.range(1.2, 3), delay: q.range(0, 0.14), life: q.range(0.3, 0.6), s0: 0.45, s1: 0.9, add: 0.15 }); }); this.sparks(x, 0.4, z, 8, '#ffb347', 5); S.shake(0.15); break;
      case 'boom': case 'smash': case 'axe': case 'egg': this.disc(x, z, r, e.id === 'egg' ? '#ffd23e' : '#ffcf8a', 0.3, 0.8); this.ring(x, z, r * 1.15, '#ffffff', 0.35); this.puff(x, z, 9, 0.8 * Math.min(1.4, r)); this.sparks(x, 0.4, z, 12, e.id === 'egg' ? '#ffd23e' : '#ffb347', 6, 0.4); S.shake(e.id === 'smash' ? 0.4 : 0.28); break;
      case 'spin': P.add(this.A('swirl'), x, 0.5, z, { mode: 1, life: 0.38, s0: r * 1.2, s1: r * 2.3, vr: -18, add: 0.3, fade: 0.4, r: 0.85, gg: 0.93, b: 1 }); S.shake(0.1); break;
      case 'line': { const q = rgb(MERC[this.b.unit(e.uid!)?.id ?? 'rune']?.color ?? '#ffffff'); P.add(this.A('beam'), x, 0.35, z, { mode: 2, x2: e.x2!, y2: 0.35, z2: -e.z2!, w: r * 2.6, life: 0.32, s0: 1, s1: 0.2, r: q.r, gg: q.g, b: q.b, add: 0.55, fade: 0.2 }); P.add(this.A('beam'), x, 0.4, z, { mode: 2, x2: e.x2!, y2: 0.4, z2: -e.z2!, w: r * 1.1, life: 0.24, s0: 1, s1: 0.1, add: 0.8, fade: 0.1 }); S.shake(0.15); break; }
      case 'push': for (let i = 0; i < 3; i++) this.ring(x, z - 0.3, r * (0.6 + i * 0.25), '#ffffff', 0.35 + i * 0.1, 0.15, 0.2); this.puff(x, z - 0.6, 6, 0.6, '#fff4dc'); S.shake(0.2); break;
      case 'roar': for (let i = 0; i < 3; i++) this.ring(x, z, r * (0.5 + i * 0.25), '#ffb347', 0.3 + i * 0.12, 0.1, 0.3, 0.3); this.num(x, z, 0, { key: 'roar', txt: tr(['어흥!', 'ROAR!']), col: '#ffb347', y: 1.8, size: 1.1 }); S.shake(0.3); break;
      case 'cut': P.add(this.A('slash'), x, 0.6, z, { life: 0.18, s0: r * 1.4, s1: r * 2.4, rot: P.r.range(0, 6.28), fade: 0.3 }); break;
      case 'curse': this.disc(x, z, r, '#8d5cc4', 0.8, 0.6); P.add(() => S.atlas.icon('death-skull', { fill: '#d9b8ff' }), x, 1, z, { life: 0.8, s0: 0.5, s1: 1.4, vy: 0.8, add: 0.1 }); break;
      case 'tag': this.disc(x, z, r, '#ff5a4a', 0.4, 0.5); P.burst(8, (q) => P.add(this.A('paper'), x + q.range(-r, r) * 0.7, 2.4, z + q.range(-r, r) * 0.6, { vy: -5, life: 0.4, s0: 0.3, s1: 0.3, vr: q.range(-5, 5), fade: 0.8 })); break;
      case 'heal': this.ring(x, z, r, '#8fe36b', 0.5); break; case 'coins': P.burst(6, (q) => P.add(this.A('coin'), x, 0.9, z, { vx: q.range(-1.6, 1.6), vz: q.range(-1, 1), vy: q.range(3, 5), g: 12, floor: true, life: 0.8, s0: 0.26, s1: 0.22 })); break;
      case 'study': this.ring(x, z, r, '#8fe3b0', 0.4); this.icon('open-book', x, 1.5, z, { fill: '#d8ffe4', s: 0.6 }); break;
      case 'rally': for (const u of this.b.units) this.ring(u.x, -u.z, 0.6, '#ffd84a', 0.5, 0.4); break; case 'tax': for (const q of this.b.enemies) this.icon('receive-money', q.x, 1.2, -q.z, { fill: '#ffd84a', s: 0.45 }); break;
      case 'shieldburst': this.ring(x, z, r, '#d9d2c2', 0.5); this.puff(x, z, 10, 0.7, '#e8e2d4'); S.shake(0.3); break; case 'spore': this.disc(x, z, r, '#d77ac0', 0.5, 0.4); this.puff(x, z, 5, 0.7, '#f0c4e8'); break; case 'split': this.puff(x, z, 8, 0.8, '#b8f58a'); break; case 'evict': this.ring(x, z, r, '#8fd8ff', 0.6); S.shake(0.2); break; case 'dice': this.disc(x, z, r, '#ff6a5a', 0.35, 0.7); this.sparks(x, 0.5, z, 10, '#ffd23e', 5); break;
    }
  }
  /** 날씨가 이어지는 동안 흩날리는 것들 */
  private weather(h: Hazard, dt: number): void {
    const P = this.p, q = rgb(WEATHER[h.id].color); if (h.id === 'sand') { if (P.r.chance(dt * 46)) P.add(this.A('puff'), P.r.range(-7, -4), P.r.range(0.2, 2.2), P.r.range(-13, 1), { vx: P.r.range(8, 12), vz: P.r.range(-0.6, 0.6), life: 1.2, s0: 0.5, s1: 1.7, a: 0.34, r: q.r, gg: q.g, b: q.b }); return; }
    for (const i of h.cells) { if (!P.r.chance(dt * (h.id === 'lava' ? 9 : 5))) continue; const x = unitX(i % COLS) + P.r.range(-0.4, 0.4), z = -Math.floor(i / COLS) + P.r.range(-0.4, 0.4); if (h.id === 'fog') P.add(this.A('puff'), x, 0.25, z, { vx: P.r.range(-0.2, 0.2), vy: 0.25, life: 1.6, s0: 0.5, s1: 1.1, a: 0.42, r: q.r, gg: q.g, b: q.b }); else P.add(this.A(h.id === 'wisp' ? 'orb' : 'puff'), x, 0.2, z, { vy: P.r.range(0.8, 1.6), life: 0.9, s0: 0.24, s1: 0.06, r: q.r, gg: q.g, b: q.b, add: 0.6 }); }
  }
  vis(u: Unit): UV { let v = this.us.get(u.uid); if (!v) this.us.set(u.uid, (v = { x: u.x, z: -u.z, y: 0, rot: 0, swing: u.swing, cast: u.castAt, act: '', actT: 9, idle: this.p.r.range(0, 3), born: this.clock, drop: false, pop: -9, idleT: 0, look: this.clock + 0.8 })); return v; }

  /** dt는 화면 시간, sdt는 게임 속도가 반영된 시간, k는 두 칸 사이의 위치 */
  frame(dt: number, sdt: number, k: number): void {
    this.clock += dt; this.p.update(Math.max(sdt, dt * 0.6)); const b = this.b, S = this.g, A = S.atlas, G = S.ground, T = S.top, F = S.fx, t = this.clock;
    // ── 칸
    const hand = this.hand && b.unit(this.hand.uid);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c, x = unitX(c), z = -r, open = b.open[i], kind = b.tileKind[i], hot = this.hover?.c === c && this.hover?.r === r, warn = this.warn && this.warn.cells.includes(i);
      if (!open) { G.push(A.shape('pad'), x, 0.02, z, 0.94, 0.94, { mode: 1, r: 0.17, g: 0.13, b: 0.2, a: hot ? 0.62 : 0.42 }); F.push(A.icon('padlock', { fill: hot ? '#ffd23e' : '#fff1c9' }), x, 0.32, z, 0.34, 0.34, { a: hot ? 1 : 0.85 }); if (hot) T.push(A.text(String(b.unlockCost), 48, b.gold >= b.unlockCost ? '#ffd23e' : '#ff8a7a'), x, 0.72, z, 0.5, 0.34); continue; }
      G.push(A.shape('pad'), x, 0.02, z, 0.94, 0.94, { mode: 1, r: 1, g: 0.97, b: 0.86, a: (r + c) % 2 ? 0.2 : 0.28 });
      if (kind) { const q = rgb(TILES[kind].color); G.push(A.shape('pad'), x, 0.022, z, 0.94, 0.94, { mode: 1, ...q, a: 0.5 }); G.push(A.shape('padline'), x, 0.024, z, 0.98 + Math.sin(t * 3) * 0.02, 0.98 + Math.sin(t * 3) * 0.02, { mode: 1, ...q, a: 0.95 }); G.push(A.icon(TILES[kind].icon, { fill: '#ffffff' }), x, 0.026, z, 0.5, 0.5, { mode: 1, a: 0.85 }); }
      if (warn) { const p = 0.5 + 0.5 * Math.sin(t * 16); G.push(A.shape('pad'), x, 0.03, z, 0.98, 0.98, { mode: 1, r: 1, g: 0.2, b: 0.12, a: 0.35 + p * 0.4 }); }
      const hz = b.haz && b.haz.cells.includes(i) ? b.haz : null;
      if (hz) { const d = WEATHER[hz.id], q = rgb(hz.warn > 0 && !d.good ? '#ff3a24' : d.color), p = 0.5 + 0.5 * Math.sin(t * (hz.warn > 0 ? 12 : 3) + i); G.push(A.shape('pad'), x, 0.03, z, 0.98, 0.98, { mode: 1, ...q, a: hz.warn > 0 ? 0.25 + p * 0.4 : 0.6 + p * 0.2 }); G.push(A.icon(d.icon, { fill: '#ffffff' }), x, 0.034, z, 0.6, 0.6, { mode: 1, a: 0.9 }); }
      if (hot && (hand || this.aim?.unit)) G.push(A.shape('padline'), x, 0.032, z, 1.02, 1.02, { mode: 1, r: 1, g: 0.84, b: 0.3 });
    }
    if (b.haz && b.haz.warn <= 0 && sdt > 0) this.weather(b.haz, sdt);
    // ── 용병
    const near = b.enemies.length > 0; const list: { u: Unit; v: UV }[] = [];
    for (const u of b.units) {
      const v = this.vis(u), held = hand === u, h = this.hand!; v.idle += sdt; const tx = held ? h.x : u.x, tz = held ? h.z : -u.z, e = 1 - Math.exp(-dt * (held ? 26 : 13)); v.x += (tx - v.x) * e; v.z += (tz - v.z) * e; v.y += ((held ? 0.42 + (h.up ?? 0) : 0) - v.y) * (1 - Math.exp(-dt * 16));
      if (u.swing !== v.swing) { v.swing = u.swing; v.act = 'attack'; v.actT = 0; } if (u.castAt !== v.cast) { v.cast = u.castAt; v.act = 'cast'; v.actT = 0; }
      const m = MODEL[u.id] ?? u.id, has = S.actors.hasClip(m, v.act), fast = Math.max(1.25, (has ? S.actors.clipLen(m, v.act) : 0.4) / Math.max(0.16, u.period * 0.95)), len = has ? S.actors.clipLen(m, v.act) / (v.act === 'cast' ? 1.8 : fast) : 0.32; v.actT += sdt; const acting = v.act !== '' && v.actT < len, stunned = u.stun > 0 || u.seize > 0;
      let want = 0.22 * Math.sin(u.uid * 2.1); if (this.finish) want = 0; else if (near && b.wave >= 0 && t > v.look && !held) { let best = 1e9; for (const q of b.enemies) { const d = Math.hypot(q.x - u.x, q.z - u.z) + (q.dead ? 99 : 0); if (d < best) { best = d; want = Math.atan2(q.x - u.x, -(q.z - u.z)); } } const lim = 1.8; if (Math.abs(want) > lim) want = lim * (Math.abs(want) > 2.95 ? (u.uid % 2 ? 1 : -1) : Math.sign(want)); }
      let dr = want - v.rot; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; v.rot += dr * (1 - Math.exp(-dt * 11));
      const age = t - v.born; let y = v.y, sx = 1, sy = 1; if (v.drop && age < 0.17) { y += (1 - age / 0.17) * 5; sy = 1.35; sx = 0.8; } else { const q = v.drop ? age - 0.17 : age; if (q < 0.45) { const w = Math.exp(-q * 9) * Math.cos(q * 26); sy = 1 - w * (v.drop ? 0.42 : -0.55); sx = 1 + w * (v.drop ? 0.32 : -0.4); if (!v.drop && q < 0.1) { sx *= q / 0.1; sy *= q / 0.1; } } }
      const pop = t - v.pop; if (pop < 0.3) { const w = Math.sin((pop / 0.3) * Math.PI); sx *= 1 + w * 0.16; sy *= 1 + w * 0.2; }
      const blob = u.def.blob; let lean = 0; if (acting && !has) { const q = v.actT / len; y += Math.sin(q * Math.PI) * 0.32; lean = Math.sin(q * Math.PI) * 0.35; sy *= 1 - Math.sin(q * Math.PI * 2) * 0.15; } else if (blob && !acting) { const q = Math.sin(v.idle * 5 + u.uid); sy *= 1 + q * 0.03; sx *= 1 - q * 0.02; }
      const s = (blob ? 0.86 : 1.14) * (u.def.size ?? 1) * (1 + (u.star - 1) * 0.035) * (held ? 1.08 : 1), idle = this.finish === 'win' ? 'cheer' : 'idle', cl = acting && has ? v.act : S.actors.hasClip(m, idle) ? idle : 'walk', ct = acting && has ? v.actT * (v.act === 'cast' ? 1.8 : fast) : v.idle * (this.finish === 'win' ? 1 : 0.8);
      const win = this.finish === 'win' && !S.actors.hasClip(m, 'cheer') ? Math.abs(Math.sin(t * 7 + u.uid)) * 0.35 : 0;
      S.actors.push(m, { x: v.x, y: y + win, z: v.z, rot: v.rot, s, sx, sy, sz: sx, clip: cl, t: stunned ? 0.2 : ct, loop: !(acting && has), lean, tilt: held ? Math.max(-0.4, Math.min(0.4, h.vx * -0.05)) : 0, glow: u.skillT >= u.skillCd * 0.98 && near ? 0.8 : u.star >= 6 ? 0.35 : 0, tint: u.seize > 0 ? [0.8, 0.5, 0.5, 0.6] : u.stun > 0 ? [0.6, 0.75, 1.1, 0.6] : undefined }); list.push({ u, v });
    }
    for (const id of [...this.us.keys()]) if (!b.unit(id)) this.us.delete(id);
    for (const { u, v } of list) this.badge(u, v, hand);
    if (this.aim && !this.aim.unit) { G.push(A.shape('disc'), this.aim.x, 0.05, this.aim.z, this.aim.r * 2, this.aim.r * 2, { mode: 1, r: 1, g: 0.85, b: 0.25, a: 0.6 }); G.push(A.shape('thin'), this.aim.x, 0.055, this.aim.z, this.aim.r * 2.25, this.aim.r * 2.25, { mode: 1, r: 1, g: 0.95, b: 0.6, rot: t }); }
    const sel = b.unit(hand ? hand.uid : this.selected); if (sel) { const v = this.vis(sel), c = hand && this.hover ? { x: unitX(this.hover.c), z: -this.hover.r } : v; const q = Math.min(sel.range, 13); G.push(A.shape('thin'), c.x, 0.035, c.z, q * 2, q * 2, { mode: 1, r: 1, g: 0.98, b: 0.8, a: 0.85, rot: t * 0.15 }); }
    this.drawWall(dt, t); this.drawEnemies(dt, sdt, k, t); this.drawShots(k, t);
    // ── 숫자
    for (const n of this.nums) { n.t += dt; const q = n.t / n.life, pop = n.t < 0.09 ? 0.6 + (n.t / 0.09) * 0.75 : n.t < 0.17 ? 1.35 - ((n.t - 0.09) / 0.08) * 0.35 : 1; const big = n.crit ? 1.32 : 1, mag = n.txt ? 1 : 0.8 + Math.min(0.55, Math.log10(1 + n.n) * 0.11), h = 0.46 * n.size * big * pop * mag, tl = A.text(n.txt ?? num(n.n), 64, n.col), y = n.y + (1 - (1 - q) ** 3) * 0.75; T.push(tl, n.x + n.vx * q, y, n.z, (h * tl.w) / tl.h, h, { a: q > 0.7 ? (1 - q) / 0.3 : 1 }); }
    this.nums = this.nums.filter((n) => n.t < n.life); this.p.draw(F, G, T);
  }
  /** 발밑의 별과 팔자, 스킬 게이지, 합칠 수 있다는 표시 */
  private badge(u: Unit, v: UV, hand: Unit | undefined | null | false): void {
    const S = this.g, A = S.atlas, G = S.ground, T = S.top, F = S.fx, t = this.clock, c = rgb(STAR[u.star]), held = hand === u, y = v.y;
    G.push(A.shape('disc'), v.x, 0.028, v.z + 0.02, 0.84, 0.84, { mode: 1, ...c, a: held ? 0.3 : 0.8 });
    if (hand && !held && this.b.canMerge(hand, u)) { const p = 0.5 + 0.5 * Math.sin(t * 9); G.push(A.shape('ring'), v.x, 0.03, v.z, 1.05 + p * 0.18, 1.05 + p * 0.18, { mode: 1, r: 1, g: 0.86, b: 0.25, add: 0.4 }); T.push(A.icon('up-card', { fill: '#ffd23e' }), v.x, 1.38 + p * 0.1, v.z, 0.3, 0.3); }
    const n = u.star, w = Math.min(0.25, 1 / n), z = v.z + 0.44; for (let i = 0; i < n; i++) T.push(A.shape('star'), v.x + (i - (n - 1) / 2) * w * 0.94, 0.08 + y, z, w * 1.22, w * 1.22, c);
    const m = u.palja.length; for (let i = 0; i < m; i++) { const p = u.palja[i], d = PALJA[p.id], px = v.x + 0.4, py = 1.02 - i * 0.27 + y; T.push(A.icon(d.icon, { fill: d.fused ? '#8e1a12' : '#2b2033', bg: d.fused ? 'gold' : 'paper', size: 96 }), px, py, v.z + 0.05, 0.34, 0.34); if (p.lv > 1) T.push(A.text(String(p.lv), 40, p.lv === 3 ? '#ff8a5a' : '#ffffff'), px + 0.1, py - 0.08, v.z + 0.05, 0.17, 0.19); }
    if (this.b.wave >= 0 && !held) { const q = Math.min(1, u.skillT / u.skillCd); F.push(A.shape('px'), v.x, 0.3, v.z + 0.44, 0.66, 0.085, { ...rgb('#2b2033'), a: 0.85 }); F.push(A.shape('px'), v.x - 0.31 * (1 - q), 0.3, v.z + 0.441, 0.62 * q, 0.05, q >= 0.99 ? { r: 1, g: 0.95, b: 0.5 } : { r: 0.42, g: 0.78, b: 1 }); }
    if (u.stun > 0 && u.seize <= 0) T.push(A.shape('zzz'), v.x + 0.1, 1.2 + Math.sin(t * 4) * 0.06, v.z, 0.45, 0.45); if (u.seize > 0) { T.push(A.shape('tag'), v.x, 0.62, v.z + 0.2, 0.62, 0.78, { rot: Math.sin(t * 9) * 0.05 }); T.push(A.icon('click', { fill: '#ffffff' }), v.x + 0.26, 0.3 + Math.abs(Math.sin(t * 6)) * 0.1, v.z + 0.25, 0.34, 0.34); }
    if (this.pickUnits) { const p = 0.5 + 0.5 * Math.sin(t * 6 + u.uid); G.push(A.shape('ring'), v.x, 0.03, v.z, 1 + p * 0.12, 1 + p * 0.12, { mode: 1, r: 1, g: 0.9, b: 0.5 }); }
  }
  drawWall(dt: number, t: number): void {
    const b = this.b, a = this.g.actors, f = Math.max(0, b.wall / b.wallMax), z = -WALL + 0.28, order = [4, 2, 6, 1, 5, 0, 7, 3];
    for (let i = 0; i < 8; i++) { this.wallHit[i] = Math.max(0, this.wallHit[i] - dt * 5); const thr = order.indexOf(i) / 9, broken = f <= 0.001 || f < 0.62 - thr * 0.62, cracked = f < 0.92 - thr * 0.5, h = this.wallHit[i], x = i - 3.5; a.push('p_barrier_half', { x, y: broken ? -0.16 : 0, z: z + h * 0.1, rot: broken ? (i % 2 ? 0.22 : -0.26) : 0, s: 0.5, sy: broken ? 0.7 : 1, clip: 'idle', t: 0, tilt: broken ? (i % 2 ? 0.3 : -0.3) : 0, flash: h * 0.45, tint: broken ? [0.75, 0.62, 0.66, 0.6] : cracked ? [0.95, 0.85, 0.8, 0.45] : undefined }); }
    for (const x of [-4, -2, 0, 2, 4]) a.push('p_column', { x, y: 0, z, rot: 0, s: 0.44, clip: 'idle', t: 0 }); for (const x of [-4.55, 4.55]) { a.push('p_pillar', { x, y: 0, z, rot: 0, s: 0.4, clip: 'idle', t: 0 }); a.push('p_banner_red', { x, y: 0.05, z: z + 0.32, rot: 0, s: 0.42, clip: 'idle', t: 0 }); }
    if (b.shield > 0) for (let i = 0; i < 9; i++) this.g.fx.push(this.g.atlas.shape('pad'), i - 4, 0.75, z - 0.15, 0.96, 1.3, { mode: 3, r: 0.88, g: 0.95, b: 1, a: 0.3 + 0.08 * Math.sin(t * 5 + i), add: 0.4 });
    if (f < 0.4 && this.p.r.chance(dt * 6)) this.puff(this.p.r.range(-3.8, 3.8), z, 1, 0.5, '#5b5060', 0.3); if (f < 0.25 && this.p.r.chance(dt * 9)) this.p.add(this.A('flame'), this.p.r.range(-3.8, 3.8), 0.3, z - 0.1, { vy: 0.8, life: 0.5, s0: 0.2, s1: 0.45 });
    for (const [x, y, tz] of this.g.world.torches) if (this.p.r.chance(dt * 5)) this.p.add(this.A('flame'), x, y, tz, { vy: 0.6, life: 0.45, s0: 0.12, s1: 0.32, add: 0.3 });
  }
  private drawEnemies(dt: number, sdt: number, k: number, t: number): void {
    const S = this.g, A = S.atlas, G = S.ground, T = S.top, F = S.fx, live = new Set<number>();
    for (const e of this.b.enemies) {
      live.add(e.id); let v = this.es.get(e.id); if (!v) { this.es.set(e.id, (v = { x: e.x, z: e.z, px: e.x, pz: e.z, t: this.p.r.range(0, 1), rot: 0, hit: -9, swing: e.swing, swingT: 9, seen: t, hp: 1, hpT: 0 })); this.lastAlive.set(e.id, { model: e.def.model, size: e.size }); }
      const x = v.px + (e.x - v.px) * k, z = -(v.pz + (e.z - v.pz) * k), m = e.def.model, frozen = e.stun > 0 && !e.boss, walk = !e.atWall && !e.act && e.stun <= 0; if (!frozen) v.t += sdt * (walk ? Math.min(2.2, e.speed * (1 - e.chill * 0.6) * (e.charge > 0 ? 2.5 : 1) * (e.boss ? 0.9 : 0.85)) : 1); if (e.swing !== v.swing) { v.swing = e.swing; v.swingT = 0; } v.swingT += sdt;
      if (e.burrow) { G.push(A.shape('disc'), x, 0.03, z, 0.8, 0.5, { mode: 1, r: 0.72, g: 0.56, b: 0.36, a: 0.9 }); if (this.p.r.chance(dt * 9)) this.puff(x, z, 1, 0.42, '#e8c98a', 0.05); continue; }
      const fly = e.def.traits.includes('fly'), has = S.actors.hasClip(m, 'walk'), atk = v.swingT < 0.42 && S.actors.hasClip(m, 'attack'); let y = fly ? 0.55 + Math.sin(t * 3 + e.id) * 0.08 : 0, sy = 1, sx = 1, lean = 0; if (!has && walk) { const q = Math.abs(Math.sin(v.t * 6)); y += q * 0.16; sy = 0.9 + q * 0.16; sx = 1.06 - q * 0.08; } if (v.swingT < 0.3) lean = Math.sin((v.swingT / 0.3) * Math.PI) * 0.35; if (e.act) { const q = 0.5 + 0.5 * Math.sin(t * 22); sx *= 1 + q * 0.05; sy *= 1 - q * 0.04; }
      const flash = Math.max(0, 1 - (t - v.hit) / 0.13), tint: Pose['tint'] = e.stun > 0 && e.chill > 0 ? [0.55, 0.85, 1.2, 0.75] : e.chill > 0 ? [0.6, 0.85, 1.15, 0.5] : e.poisonT > 0 ? [0.6, 1, 0.45, 0.45] : e.burnT > 0 ? [1.15, 0.6, 0.35, 0.4] : e.def.tint, fade = Math.max(0, 0.7 - (t - v.seen) * 2.4) + (e.phase ? 0.55 : 0);
      S.actors.push(m, { x, y, z, rot: v.rot, s: e.size, sx, sy, sz: sx, clip: atk ? 'attack' : has ? (e.atWall && S.actors.hasClip(m, 'idle') ? 'idle' : 'walk') : 'idle', t: atk ? v.swingT * 1.4 : v.t, loop: !atk, flash: flash * 0.75 * this.flashK, fade, glow: e.elite ? 0.55 : e.charge > 0 ? 1 : e.boss && e.guard > 0 ? 1 : 0, lean, tint });
      const h = y + e.size * (m === 'tree' ? 1.75 : m === 'cactus' || m.startsWith('alien') || m === 'mushroom' ? 1.3 : 1.05) + 0.16, f = Math.max(0, e.hp / e.max); if (Math.abs(f - v.hp) > 0.001) { v.hpT = t; v.hp += (f - v.hp) * Math.min(1, dt * 7); }
      if (!e.boss && (f < 0.999 || e.elite)) { const w = e.elite ? 1 : 0.58; F.push(A.shape('px'), x, h, z, w + 0.05, 0.12, { ...rgb('#2b2033'), a: 0.9 }); F.push(A.shape('px'), x - (w / 2) * (1 - v.hp), h, z + 0.01, w * v.hp, 0.07, { r: 1, g: 0.95, b: 0.8 }); F.push(A.shape('px'), x - (w / 2) * (1 - f), h, z + 0.02, w * f, 0.07, e.elite ? { r: 1, g: 0.62, b: 0.15 } : { r: 0.95, g: 0.32, b: 0.25 }); }
      let ix = 0; const mark = (name: string, fill: string): void => { T.push(A.icon(name, { fill }), x + ix * 0.27, h + 0.22, z, 0.26, 0.26); ix++; }; if (e.elite) T.push(A.icon('crowned-skull', { fill: '#ffd23e' }), x, h + 0.34, z, 0.42, 0.42); else { if (e.vuln > 0) mark('death-skull', '#d9b8ff'); if (e.crack > 0) mark('cracked-shield', '#bfe6ff'); if (e.tag > 0) mark('price-tag', '#ff8a7a'); }
      if (e.shield > 0) F.push(A.shape('orb'), x, y + e.size * 0.5, z + 0.1, e.size * 1.5, e.size * 1.5, { r: 0.6, g: 0.82, b: 1, a: 0.42, add: 0.4 }); if (e.guard > 0) F.push(A.shape('ring'), x, y + e.size * 0.5, z + 0.3, e.size * 1.5, e.size * 1.5, { r: 1, g: 0.85, b: 0.5, a: 0.8 });
      if (e.stun > 0 && !e.chill) for (let i = 0; i < 3; i++) { const a = t * 5 + (i * Math.PI * 2) / 3; F.push(A.shape('star'), x + Math.cos(a) * e.size * 0.42, h + 0.05, z + Math.sin(a) * 0.2, 0.2, 0.2, { r: 1, g: 0.9, b: 0.3 }); }
      if (e.burnT > 0 && this.p.r.chance(dt * 7)) this.p.add(this.A('flame'), x + this.p.r.range(-0.2, 0.2), y + 0.4, z + 0.2, { vy: 1, life: 0.35, s0: 0.2, s1: 0.4, add: 0.2 }); if (e.poisonT > 0 && this.p.r.chance(dt * 5)) this.p.add(this.A('orb'), x + this.p.r.range(-0.25, 0.25), y + 0.5, z + 0.2, { vy: 0.9, life: 0.5, s0: 0.1, s1: 0.22, r: 0.65, gg: 0.93, b: 0.3 });
    }
    for (const id of [...this.es.keys()]) if (!live.has(id)) { this.es.delete(id); this.lastAlive.delete(id); }
    for (const c of this.corpses) { c.t += Math.max(sdt, dt * 0.5); const life = c.big ? 1.3 : 0.6, q = c.t / life; c.x += c.vx * dt * (1 - q); c.z += c.vz * dt * (1 - q); const y = c.clip ? 0 : Math.sin(Math.min(1, q * 1.6) * Math.PI) * 0.5; S.actors.push(c.model, { x: c.x, y, z: c.z, rot: c.clip ? 0 : q * 3, s: c.s, sy: c.clip ? 1 : 1 - q * 0.6, clip: c.clip ? 'death' : 'idle', t: c.t * (c.big ? 0.7 : 1), loop: false, flash: Math.max(0, 0.8 - q * 4), fade: Math.max(0, (q - 0.35) / 0.65), tint: [0.75, 0.68, 0.85, 0.5] }); } this.corpses = this.corpses.filter((c) => c.t < (c.big ? 1.3 : 0.6));
  }
  private drawShots(k: number, t: number): void {
    const S = this.g, F = S.fx, A = S.atlas;
    for (const s of this.b.shots) {
      const q = Math.max(0, Math.min(1, (s.t - (1 - k) / 30) / s.dur)), x = s.x + (s.tx - s.x) * q, z = -(s.z + (s.tz - s.z) * q), c = rgb(s.el ? EL[s.el] : s.u.def.color), arc = s.kind === 'bomb' ? 1.9 : s.kind === 'coin' ? 1.2 : s.kind === 'arrow' ? 0.15 : 0.3, y = 0.62 + Math.sin(q * Math.PI) * arc; const dx = s.tx - s.x, dz = -(s.tz - s.z), L = Math.hypot(dx, dz) || 1;
      if (s.kind === 'arrow' || s.kind === 'dart') { const l = s.skill ? 1 : 0.72; F.push(A.shape(s.kind), x + (dx / L) * l * 0.5, y, z + (dz / L) * l * 0.5, s.kind === 'dart' ? 0.16 : 0.2, 1, { mode: 2, x2: x - (dx / L) * l * 0.5, y2: y, z2: z - (dz / L) * l * 0.5 }); }
      else if (s.kind === 'bomb') { if (s.u.id === 'chef') F.push(A.icon('meat', { fill: '#ffb98a' }), x, y, z, 0.42, 0.42, { rot: t * 9 }); else if (s.u.id === 'golden_chicken') F.push(A.icon('big-egg', { fill: '#ffd23e' }), x, y, z, 0.44, 0.44, { rot: t * 6 }); else S.actors.push('p_v_bomb_teamRed', { x, y: y - 0.2, z, rot: t * 6, s: 0.3, clip: 'idle', t: 0, tilt: Math.sin(t * 9) * 0.4 }); if (this.p.r.chance(0.5)) this.p.add(this.A('spark'), x, y + 0.15, z, { life: 0.18, s0: 0.22, s1: 0.02, r: 1, gg: 0.8, b: 0.3, add: 0.5 }); }
      else if (s.kind === 'coin') F.push(A.shape('coin'), x, y, z, 0.3 * Math.abs(Math.cos(t * 14)) + 0.05, 0.3);
      else { F.push(A.shape('orb'), x, y, z, s.skill ? 0.7 : 0.5, s.skill ? 0.7 : 0.5, { ...c, add: 0.45 }); if (this.p.r.chance(0.6)) this.p.add(this.A('dot'), x, y, z, { life: 0.22, s0: 0.36, s1: 0.05, r: c.r, gg: c.g, b: c.b, add: 0.6 }); }
    }
    for (const id of [...this.sh.keys()]) if (!this.b.shots.some((s) => s.id === id)) this.sh.delete(id);
  }
  enemyAt(x: number, z: number): Enemy | null { return this.b.enemies.find((e) => Math.hypot(e.x - x, -e.z - z) < e.size * 0.6) ?? null; }
}
