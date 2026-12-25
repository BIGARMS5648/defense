import { WEATHER_V } from '../data/weather';
import type { Battle } from './battle';
import { bossThink } from './boss';
import { DT, LANES, ROWS, WALL, laneX } from './field';
import type { Enemy, Soldier } from './types';
import { hallowed } from './works';

const near = (a: Enemy, o: Enemy, r: number): boolean => Math.abs(o.x - a.x) < r && Math.abs(o.z - a.z) < r;
/** 적의 걸음과 특성. 앞에 선 적부터 차례로 움직인다. */
export function moveFoes(b: Battle): void {
  const es = b.enemies.sort((p, q) => p.z - q.z || p.id - q.id), block = new Map<number, Enemy>(), sand = b.haz?.id === 'sand' && b.haz.warn <= 0;
  const has = (t: string): Enemy[] => es.filter((e) => !e.dead && !e.hidden && e.stun <= 0 && e.def.traits.includes(t as never)), drivers = [...has('haste'), ...es.filter((e) => e.affix.includes('horde') && e.stun <= 0)], banners = has('banner');
  for (const e of es) {
    if (e.dead) continue; const T = e.def.traits, fly = T.includes('fly') || !!e.boss?.fly; b.dots(e); if (e.dead) continue;
    if ((e.chillT -= DT) <= 0) e.chill = 0; if ((e.vulnT -= DT) <= 0) e.vuln = 0; if ((e.markT -= DT) <= 0) e.mark = 0; if ((e.snareT -= DT) <= 0) e.snare = 0; e.crack = Math.max(0, e.crack - DT); e.react = Math.max(0, e.react - DT); e.guard = Math.max(0, e.guard - DT); e.stunRes = Math.max(0, e.stunRes - DT);
    if (e.burrow && e.z < WALL + 3.6) { e.burrow = false; b.ev.push({ t: 'popup', x: e.x, z: e.z }); } if (e.lit) { if (e.burrow) { e.burrow = false; b.ev.push({ t: 'popup', x: e.x, z: e.z }); } e.phase = false; }
    if (e.hidden && e.z < WALL + 3) { e.hidden = false; b.ev.push({ t: 'reveal', x: e.x, z: e.z }); }
    if ((T.includes('phase') || e.affix.includes('void')) && !e.lit) e.phase = (b.time - e.born) % 4 > 2.8 && !e.atWall;
    if ((T.includes('regen') || e.affix.includes('regen')) && e.burnT <= 0 && e.poisonT <= 0) e.hp = Math.min(e.max, e.hp + e.max * (e.elite ? 0.012 : 0.026) * DT);
    if (e.stun > 0) { e.stun -= DT; lineUp(b, e, fly, block); continue; } if (e.boss && bossThink(b, e)) { lineUp(b, e, fly, block); continue; }
    e.haste = drivers.some((h) => h !== e && near(e, h, 2.6)); e.cover = banners.some((h) => h !== e && near(e, h, 2.6)); cast(b, e);
    let v = e.speed * (1 - e.chill * (e.boss ? 0.5 : 1)) * (1 - e.snare) * (e.haste ? 1.35 : 1) * (b.warcry > 0 && !e.boss ? 1.35 : 1) * (sand ? 1 - WEATHER_V.sandSlow : 1); if (T.includes('rage') && e.hp < e.max * 0.5) v *= 2;
    if (T.includes('charge') && !e.used && e.z < 9) { e.used = true; e.charge = 1.6; b.ev.push({ t: 'charge', x: e.x, z: e.z }); } if (e.charge > 0) { e.charge -= DT; v *= 3; }
    if (T.includes('siege')) for (const w of b.works) if (w && w.down <= 0 && Math.hypot(w.x - e.x, w.z - e.z) < 1.1 + e.r) { w.down = 22; b.touch(); b.ev.push({ t: 'crush', id: w.id, x: w.x, z: w.z }); }
    const reach = T.includes('spit') ? WALL + 2.6 : 0, man = fly || e.burrow ? null : inWay(b, e), stop = Math.max(lineUp(b, e, fly, block), reach, man ? man.z + 0.42 + e.r * 0.5 : 0);
    if (e.z > stop) e.z = Math.max(stop, e.z - v * DT * 0.92); const tx = laneX(e.lane); if (!e.boss) e.x += (tx - e.x) * Math.min(1, DT * 4);
    if (man && e.z <= stop + 0.1) { if ((e.cd -= DT) <= 0) { e.cd = e.def.period; e.swing = b.time; man.hp -= e.dmg * (e.boss ? 4 : 1) * (T.includes('bomb') ? 1.4 : 1); b.ev.push({ t: 'clash', x: man.x, z: man.z }); if (T.includes('bomb')) { b.ev.push({ t: 'fx', id: 'boom', x: e.x, z: e.z, r: 1.3 }); e.gold = 0; b.kill(e, null, true); } if (man.hp <= 0) fall(b, man); } continue; }
    e.atWall = e.z <= Math.max(WALL + 0.35 + e.r * 0.6, reach) + 0.12; if (!e.atWall) { e.cd = Math.min(e.cd, 0.45); continue; }
    if (T.includes('assassin') && !e.used) { e.used = true; backstab(b, e); } if ((e.cd -= DT) <= 0) strike(b, e);
  }
}
const inWay = (b: Battle, e: Enemy): Soldier | null => { let m: Soldier | null = null; for (const s of b.soldiers) if (!s.dead && s.z < e.z + 0.1 && Math.abs(s.x - e.x) < 0.45 + e.r * 0.6 && (!m || s.z > m.z)) m = s; return m; };
const fall = (b: Battle, s: Soldier): void => { s.dead = true; b.ev.push({ t: 'fallen', x: s.x, z: s.z, uid: s.id }); };
export function soldiersStep(b: Battle): void {
  for (const s of b.soldiers) {
    if (s.dead) continue; if (b.time > s.until) { fall(b, s); continue; } if ((s.cd -= DT) > 0) continue;
    const e = b.enemies.filter((x) => b.targetable(x) && Math.hypot(x.x - s.x, x.z - s.z) < 1.2 + x.r).sort((p, q) => p.z - q.z)[0]; if (!e) { s.cd = 0.15; continue; } s.cd = 1; s.swing = b.time; const n = s.atk || b.top() * 0.35;
    if (s.u && b.units.includes(s.u)) b.damage(s.u, e, n * (1 + s.u.s.skill), { skill: true }); else b.damage(null, e, n, {}); b.ev.push({ t: 'clash', x: e.x, z: e.z });
  }
  if (b.soldiers.some((s) => s.dead)) b.soldiers = b.soldiers.filter((s) => !s.dead);
}
/** 같은 줄의 앞사람 뒤에 선다. 막히면 옆 줄이 비었는지 본다. */
function lineUp(b: Battle, e: Enemy, fly: boolean, block: Map<number, Enemy>): number {
  const key = (l: number): number => l + (fly ? 100 : 0), front = WALL + 0.35 + e.r * 0.6, at = (l: number): number => { const o = block.get(key(l)); return o ? Math.max(front, o.z + (o.r + e.r) * 0.85) : front; };
  let stop = at(e.lane); if (!e.boss && e.z - stop < 0.3 && stop > front + 0.2 && b.tick % 10 === e.id % 10) for (const l of [e.lane - 1, e.lane + 1]) if (l >= 0 && l < LANES && at(l) < stop - 0.35) { e.lane = l; stop = at(l); break; }
  if (!e.burrow) { const w = e.boss ? 2 : e.elite || e.def.traits.includes('siege') ? 1 : 0; for (let l = e.lane - w; l <= e.lane + w; l++) block.set(key(l), e); } return stop;
}
/** 멀리서 거는 짓들: 응시, 흡수, 침묵, 거미줄, 치유, 강령 */
function cast(b: Battle, e: Enemy): void {
  const T = e.def.traits, r = b.rngs.fight; if (e.timer > 0) e.timer -= DT;
  if (T.includes('drain') && e.z < 7.5 && b.tick % 30 === e.id % 30) { const u = b.nearestUnit(e.x); if (u) { u.skillT = Math.max(0, u.skillT - 1.2); b.ev.push({ t: 'drain', x: e.x, z: e.z, uid: u.uid }); } }
  if (e.timer > 0) return; const free = (): Battle['units'][number] | null => { const us = b.units.filter((u) => u.stun <= 0 && u.seize <= 0 && u.mute <= 0); return us.length ? r.pick(us) : null; }, big = e.elite ? 1.6 : 1;
  if (T.includes('seal') && e.z < 12) { const u = free(); if (!u) return; e.timer = 7; b.daze(u, 'stun', 1.8 * big); b.ev.push({ t: 'glare', x: e.x, z: e.z, x2: u.x, z2: u.z, uid: u.uid }); }
  else if (T.includes('curse') && e.z < 12) { const u = free(); if (!u) return; e.timer = 7.5; b.daze(u, 'mute', 5 * big); b.ev.push({ t: 'hex', x: e.x, z: e.z, x2: u.x, z2: u.z, uid: u.uid }); }
  else if (T.includes('web') && e.z < 9) { const u = free(); if (!u) return; e.timer = 9; b.daze(u, 'seize', 4.5 * big); b.ev.push({ t: 'web', x: e.x, z: e.z, x2: u.x, z2: u.z, uid: u.uid }); }
  else if (T.includes('mend') && e.z < 15) { const t = b.enemies.filter((o) => o !== e && !o.dead && !o.boss && o.hp < o.max && near(e, o, 3)); if (!t.length) return; e.timer = 3; for (const o of t) o.hp = Math.min(o.max, o.hp + o.max * 0.1 * big * (o.elite ? 0.4 : 1)); b.ev.push({ t: 'mend', x: e.x, z: e.z, r: 3 }); }
  else if (T.includes('raise') && e.z < 15) { const g = b.graves.filter((x) => Math.hypot(x.x - e.x, x.z - e.z) < 6 && !hallowed(b, x.x, x.z)).slice(-2); if (!g.length) return; e.timer = 6; for (const x of g) { b.graves.splice(b.graves.indexOf(x), 1); b.spawn(x.type, { z: Math.max(WALL + 2.5, x.z), lane: b.laneNear(x.x), hp: 0.45, minion: true }); b.ev.push({ t: 'revive', x: x.x, z: x.z }); } }
}
/** 암살자는 문에 닿는 순간 가까운 앞줄 용병을 쓰러뜨린다. 방패는 막아 낸다. */
function backstab(b: Battle, e: Enemy): void {
  const t = b.units.filter((u) => u.row === ROWS - 1 && Math.abs(u.x - e.x) < 2.2).sort((p, q) => Math.abs(p.x - e.x) - Math.abs(q.x - e.x))[0]; if (!t) return;
  if (t.def.role === 'guard') { b.stun(e, 2); b.ev.push({ t: 'parry', x: t.x, z: t.z, uid: t.uid }); return; } b.daze(t, 'stun', e.elite ? 8 : 5.5); b.ev.push({ t: 'stab', x: e.x, z: e.z, x2: t.x, z2: t.z, uid: t.uid });
}
function strike(b: Battle, e: Enemy): void {
  e.cd = e.def.period; e.swing = b.time; const T = e.def.traits;
  if (T.includes('thief')) { const g = Math.min(b.gold, 2 + Math.floor(b.waveN / 2)); b.gold -= g; e.stolen += g; b.ev.push({ t: 'steal', x: e.x, z: e.z, n: g }); if (!g) b.hurtWall(e.dmg, e); return; }
  if (T.includes('bomb')) { b.hurtWall(e.dmg, e); b.ev.push({ t: 'fx', id: 'boom', x: e.x, z: e.z, r: 1.3 }); e.gold = 0; b.kill(e, null, true); return; }
  if (T.includes('spit')) b.ev.push({ t: 'spit', x: e.x, z: e.z, id: e.def.id }); b.hurtWall(e.dmg, e);
  if (e.affix.includes('blood')) e.hp = Math.min(e.max, e.hp + e.max * 0.05); if (e.affix.includes('frost')) { const u = b.nearestUnit(e.x); if (u) b.daze(u, 'sick', 3); }
  const th = b.thorns; if (th) b.damage(null, e, e.max * th * (e.boss ? 0.04 : e.elite ? 0.4 : 1), { dot: true });
}
/** 쓰러질 때 벌어지는 일 */
export function lastBreath(b: Battle, e: Enemy): void {
  const T = e.def.traits, H = hallowed(b, e.x, e.z);
  if (T.includes('spore')) { for (const o of b.enemies) if (!o.dead && !o.boss && Math.hypot(o.x - e.x, o.z - e.z) < 2) o.hp = Math.min(o.max, o.hp + o.max * 0.18); b.ev.push({ t: 'fx', id: 'spore', x: e.x, z: e.z, r: 2 }); }
  if (T.includes('brood') && !H) for (let i = 0; i < 4; i++) b.spawn('spiderling', { z: e.z + (i % 2) * 0.4, lane: Math.max(0, Math.min(LANES - 1, e.lane - 1 + i)), minion: true });
  if (T.includes('plague') && e.z < WALL + 3.2) { b.ev.push({ t: 'fx', id: 'plague', x: e.x, z: e.z, r: 2.4 }); for (const u of b.units) if (u.row === ROWS - 1 && Math.abs(u.x - e.x) < 2.4) b.daze(u, 'sick', 5); }
  if (e.affix.includes('venge')) { b.ev.push({ t: 'fx', id: 'curse', x: e.x, z: e.z, r: 2.4 }); for (const u of b.units) if (u.row === ROWS - 1) b.daze(u, 'stun', 2); }
  if (!e.boss && !e.minion && !H && !T.includes('siege')) { b.graves.push({ type: e.def.id, x: e.x, z: e.z, t: b.time }); if (b.graves.length > 14) b.graves.shift(); }
  if (H) for (const u of b.units) b.charge(u, b.requiemV(H));
}
