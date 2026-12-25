import type { BossAct } from '../data/enemies';
import type { Battle } from './battle';
import { CELLS, COLS, DT, GATES, LANES, ROWS, WALL, unitX } from './field';
import type { Enemy } from './types';

const WIND: Record<BossAct, number> = { split: 0, shell: 0.6, spores: 1.6, freeze: 1.8, seize: 1.4, breath: 2.4, summon: 1.2, charge: 1.8, heal: 1.4, shuffle: 1.6, dark: 1.2, slam: 2.2, rally: 1.2, silence: 1.5, stampede: 2.2, raisedead: 1.6, meteor: 2.4 };
const FRONT = (ROWS - 1) * COLS;
/** 부관과 군주의 큰 기술. 먼저 예고하고(warn) 준비 시간이 지나면 쓴다. 준비하는 동안은 걷지 않으므로 true. */
export function bossThink(b: Battle, e: Enemy): boolean {
  if (!e.fury && (e.hp < e.max * 0.5 || b.flags.has('fury'))) { e.fury = true; e.next = Math.min(e.next, 2); if (e.hp < e.max * 0.5) b.ev.push({ t: 'fury', id: e.boss!.id, x: e.x, z: e.z, n: e.id }); }
  if (e.act) { if ((e.actT -= DT) > 0) return true; const act = e.act; e.act = null; fire(b, e, act); return false; }
  const acts = (e.fury ? [...e.boss!.acts, ...e.boss!.rage] : e.boss!.acts).filter((a) => a !== 'split'); if (!acts.length || e.z > 14) return false;
  if ((e.next -= DT * b.foe.act * (e.fury ? 1.25 : 1)) > 0) return false; e.next = e.boss!.every; const act = acts[e.actN++ % acts.length], r = b.rngs.fight; e.act = act; e.actT = WIND[act]; e.cells = [];
  if (act === 'freeze') { const row = r.int(ROWS); for (let c = 0; c < COLS; c++) e.cells.push(row * COLS + c); }
  if (act === 'spores' || act === 'seize' || act === 'silence') { const us = r.shuffle([...b.units]).slice(0, act === 'spores' ? 5 : 3 + (b.conf.stage.region > 4 ? 1 : 0)); for (const u of us) e.cells.push(u.row * COLS + u.col); }
  if (act === 'breath' || act === 'slam') { const c = act === 'slam' ? Math.max(0, Math.min(COLS - 3, Math.round(e.x + 4) - 1)) : r.int(COLS - 2); for (const k of [0, 1, 2]) e.cells.push(FRONT + c + k); }
  if (act === 'meteor') { const open = Array.from({ length: CELLS }, (_, i) => i).filter((i) => b.open[i]); e.cells = r.shuffle(open).slice(0, 6); }
  if (act === 'stampede') e.gate = r.int(3);
  b.ev.push({ t: 'warn', id: act, x: act === 'stampede' ? (GATES[e.gate] - (LANES - 1) / 2) * 0.5 : e.x, z: e.z, cells: e.cells, n: e.actT }); return true;
}
export function fire(b: Battle, e: Enemy, act: BossAct): void {
  const on = b.units.filter((u) => e.cells.includes(u.row * COLS + u.col)), add = e.boss!.adds; b.ev.push({ t: 'bossact', id: act, x: e.x, z: e.z, cells: e.cells });
  switch (act) {
    case 'shell': e.guard = 3.5; break;
    case 'heal': e.hp = Math.min(e.max, e.hp + e.max * 0.06); b.ev.push({ t: 'fx', id: 'spore', x: e.x, z: e.z, r: 1.6 }); break;
    case 'spores': for (const u of on) b.daze(u, 'stun', 3.5); break;
    case 'freeze': for (const u of on) b.daze(u, 'stun', 3.2); break;
    case 'seize': for (const u of on) b.daze(u, 'seize', 9); break;
    case 'silence': for (const u of on) b.daze(u, 'mute', 7); break;
    case 'dark': b.dark = 6; b.touch(); break;
    case 'summon': for (let i = 0; i < 5; i++) b.spawn(add, { z: Math.min(14, e.z + 0.6), lane: 1 + Math.floor((i * (LANES - 2)) / 4.2), hp: 0.8, minion: true }); break;
    case 'raisedead': { const g = b.graves.splice(0, 6); for (const x of g) b.spawn(x.type, { z: Math.max(6, x.z), lane: b.laneNear(x.x), hp: 0.6, minion: true }); if (g.length < 3) for (let i = g.length; i < 3; i++) b.spawn(add, { z: Math.min(14, e.z + 0.5), lane: 4 + i * 4, hp: 0.6, minion: true }); break; }
    case 'stampede': for (let i = 0; i < 9; i++) { const x = b.spawn(add, { lane: Math.max(0, Math.min(LANES - 1, GATES[e.gate] - 2 + (i % 5))), z: 15 + Math.floor(i / 5) * 0.8, hp: 0.55, minion: true }); x.speed *= 1.6; } break;
    case 'rally': b.warcry = 6; b.ev.push({ t: 'fx', id: 'roar', x: e.x, z: e.z, r: 4 }); break;
    case 'charge': e.z = Math.max(WALL + 0.35 + e.r * 0.6, e.z - 6); if (e.z < WALL + 2) b.hurtWall(b.wallMax * 0.11, e); b.ev.push({ t: 'fx', id: 'smash', x: e.x, z: e.z, r: 2 }); break;
    // 표시된 앞줄 세 칸에 방패가 서 있으면 한 명마다 피해를 막아 준다.
    case 'breath': case 'slam': { const g = on.filter((u) => u.def.role === 'guard').length, near = act === 'breath' || e.z < WALL + 5; if (near) b.hurtWall(b.wallMax * (act === 'breath' ? 0.17 : 0.14) * Math.max(0.1, 1 - g * 0.55), e); for (const u of on) if (u.def.role !== 'guard') b.daze(u, 'stun', act === 'slam' ? 2.4 : 1.6); for (const c of e.cells) b.ev.push({ t: 'fx', id: act === 'breath' ? 'fire' : 'smash', x: unitX(c % COLS), z: WALL, r: 1 }); break; }
    case 'meteor': for (const u of on) b.daze(u, 'stun', 2.4); b.hurtWall(b.wallMax * 0.06, e); for (const c of e.cells) b.ev.push({ t: 'fx', id: 'meteor', x: unitX(c % COLS), z: Math.floor(c / COLS), r: 0.9 }); break;
    case 'shuffle': { const us = b.rngs.fight.shuffle([...b.units]).slice(0, 8), pos = us.map((u) => [u.col, u.row] as const); us.forEach((u, i) => { const [c, r] = pos[(i + 1) % pos.length]; u.from = { x: u.x, z: u.z, at: b.time }; u.col = c; u.row = r; u.x = unitX(c); u.z = r; }); b.touch(); break; }
  }
  e.cells = [];
}
