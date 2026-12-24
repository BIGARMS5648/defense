import { DT, LANES, WALL, unitX, type Battle, type Enemy } from './battle';

const WIND = { split: 0, shell: 0.6, spores: 1.6, freeze: 1.8, seize: 1.4, breath: 2.2, summon: 1.2, charge: 1.8, heal: 1.4, shuffle: 1.6, dark: 1.2 };
/** 보스의 큰 기술. 먼저 예고하고(warn) 준비 시간이 지나면 쓴다. 준비하는 동안은 걷지 않으므로 true. */
export function bossThink(b: Battle, e: Enemy): boolean {
  const acts = e.boss!.acts.filter((a) => a !== 'split');
  if (e.act) {
    if ((e.actT -= DT) > 0) return true; const act = e.act; e.act = null; fire(b, e, act); return false;
  }
  if (!acts.length || e.z > 13) return false; const rush = b.conf.hard >= 7 ? 1.4 : 1;
  if ((e.next -= DT * rush * (e.hp < e.max * 0.5 ? 1.3 : 1)) > 0) return false;
  e.next = e.boss!.every; const act = acts[e.actN++ % acts.length]; e.act = act; e.actT = WIND[act]; const r = b.rngs.fight; e.cells = [];
  if (act === 'freeze') { const row = r.int(3); for (let c = 0; c < 7; c++) e.cells.push(row * 7 + c); }
  if (act === 'spores' || act === 'seize') { const us = r.shuffle([...b.units]).slice(0, act === 'spores' ? 4 : 2 + (b.conf.stage.region > 3 ? 1 : 0)); for (const u of us) e.cells.push(u.row * 7 + u.col); }
  if (act === 'breath') { const c = r.int(5); for (const k of [0, 1, 2]) e.cells.push(14 + c + k); }
  b.ev.push({ t: 'warn', id: act, x: e.x, z: e.z, cells: e.cells, n: e.actT }); return true;
}
function fire(b: Battle, e: Enemy, act: string): void {
  const on = b.units.filter((u) => e.cells.includes(u.row * 7 + u.col)); b.ev.push({ t: 'bossact', id: act, x: e.x, z: e.z, cells: e.cells });
  switch (act) {
    case 'shell': e.guard = 3.5; break;
    case 'heal': e.hp = Math.min(e.max, e.hp + e.max * 0.06); b.ev.push({ t: 'fx', id: 'spore', x: e.x, z: e.z, r: 1.6 }); break;
    case 'spores': for (const u of on) u.stun = Math.max(u.stun, 3.5); break;
    case 'freeze': for (const u of on) u.stun = Math.max(u.stun, 3.2); break;
    case 'seize': for (const u of on) u.seize = Math.max(u.seize, 9); break;
    case 'dark': b.dark = 6; b.recompute(); break;
    case 'summon': for (let i = 0; i < 4; i++) b.spawn(e.boss!.adds, { z: Math.min(13, e.z + 0.6), lane: 1 + Math.floor((i * (LANES - 2)) / 3.2), hp: 0.8, minion: true }); break;
    case 'charge': e.z = Math.max(WALL + 0.35 + e.r * 0.6, e.z - 5.5); if (e.z < WALL + 2) b.hurtWall(b.wallMax * 0.11, e); b.ev.push({ t: 'fx', id: 'smash', x: e.x, z: e.z, r: 2 }); break;
    // 불을 뿜는 세 칸 앞줄에 문지기가 서 있으면 한 명마다 피해를 막아 준다.
    case 'breath': { const g = on.filter((u) => u.def.role === 'guard' && u.row === 2).length; b.hurtWall(b.wallMax * 0.17 * Math.max(0.1, 1 - g * 0.55), e); for (const u of on) if (u.def.role !== 'guard') u.stun = Math.max(u.stun, 1.6); for (const c of e.cells) b.ev.push({ t: 'fx', id: 'fire', x: unitX(c % 7), z: WALL, r: 1 }); break; }
    case 'shuffle': { const us = b.rngs.fight.shuffle([...b.units]).slice(0, 6), pos = us.map((u) => [u.col, u.row] as const); us.forEach((u, i) => { const [c, r] = pos[(i + 1) % pos.length]; u.from = { x: u.x, z: u.z, at: b.time }; u.col = c; u.row = r; u.x = unitX(c); u.z = r; }); b.recompute(); break; }
  }
  e.cells = [];
}
