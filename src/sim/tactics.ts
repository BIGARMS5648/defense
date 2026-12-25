import { TACTIC } from '../data/command';
import type { Battle } from './battle';
import { GATES, MAXSTAR_LENT, SPAWN, WALL } from './const';

/** 지휘 기술. 슬롯 0은 지휘관의 고유 기술, 나머지는 고른 전술이다. */
export function useTactic(b: Battle, i: number, x = 0, z = 7, uid?: number): boolean {
  const id = b.tactics[i], d = TACTIC[id]; if (!d || b.tacCd[i] > 0 || (d.aim === 'unit' && !b.unit(uid ?? -1))) return false; const top = b.top(), u = b.unit(uid ?? -1), fx = (f: string, fxX: number, fxZ: number, r: number): void => { b.ev.push({ t: 'fx', id: f, x: fxX, z: fxZ, r, big: true }); };
  switch (id) {
    case 'bolt': b.area(null, x, z, 2.2, 0, { flat: top * 4.2, el: 'volt', stun: 1.6 }); fx('thunder', x, z, 2.2); break;
    case 'freeze': for (const e of b.enemies) b.stun(e, 3, true); fx('freezeall', 0, 10, 10); break;
    case 'frenzy': b.haste = Math.max(b.haste, 7); b.hasteV = Math.max(b.hasteV, 0.7); fx('rally', 0, 2, 5); break;
    case 'mortar': b.heal(b.wallMax * 0.18); fx('heal', 0, WALL, 5); break;
    case 'plunder': b.tax = 8; fx('coins', 0, 9, 6); break;
    case 'shove': for (const e of b.enemies) b.push(e, e.boss ? 1 : 4.5); fx('push', 0, WALL, 10); break;
    case 'exchange': { const o = b.conf.deck.filter((k) => k.id !== u!.id), n = b.rngs.merge.pick(o).id; b.replace(u!, n); break; }
    case 'fireline': b.zone({ x: 0, z, r: 0.9, band: true, dur: 6 + b.mods.fieldDur, dps: top * 0.7, u: null, el: 'fire', chill: 0, vuln: 0, fx: 'fireline', mult: 0 }); b.heatAt(x, z, 5); fx('fireline', 0, z, 0.9); break;
    case 'cull': for (const e of [...b.enemies]) if (!e.dead && !e.boss && !e.elite && e.hp < e.max * 0.3 && e.z < SPAWN) { b.ev.push({ t: 'exec', x: e.x, z: e.z }); b.damage(null, e, e.hp + 1, { dot: true, final: true }); } fx('cull', 0, 9, 9); break;
    case 'double': { const c = b.freeCell(); if (!c || u!.star > 4) return false; const v = b.addUnit(u!.id, u!.star, c[0], c[1], u!.brands); v.worth = Math.round(u!.worth / 2); v.grow = u!.grow; b.ev.push({ t: 'summon', uid: v.uid, x: v.x, z: v.z, star: v.star, id: v.id, a: [] }); break; }
    case 'rite': b.hurtWall(b.wallMax * 0.08, undefined, true); for (const k of b.units) k.skillT = k.skillCd; fx('curse', 0, 2, 5); break;
    case 'ghosts': { for (let k = 0; k < 5 + b.mods.raiseN; k++) b.enlist(null, Math.max(0, Math.min(16, b.laneNear(x) - 4 + k * 2)), Math.max(WALL + 1.5, z), 12, 0); fx('raise', x, z, 2.4); break; }
    case 'decree': if (u!.lent || u!.star >= MAXSTAR_LENT) return false; u!.star++; u!.lent = 1; b.ev.push({ t: 'promote', uid: u!.uid, x: u!.x, z: u!.z, star: u!.star }); break;
    case 'c_hold': b.barrier(b.wallMax * 0.25, 9, 0); for (const e of b.enemies) if (e.z < WALL + 2.6) b.stun(e, 2); fx('shield', 0, WALL, 5); break;
    case 'c_volley': for (const e of b.enemies) if (!e.dead && Math.hypot(e.x - x, e.z - z) < 2.8 + e.r) { e.vuln = Math.max(e.vuln, 0.4); e.vulnT = 8; } b.volley = 8; fx('tag', x, z, 2.8); break;
    case 'c_brand': b.unsealed = 8; b.upset(30); fx('brand', 0, 2, 5); break;
    case 'c_levy': { const avg = b.units.length ? b.units.reduce((s, k) => s + k.star, 0) / b.units.length : 1, star = Math.max(1, Math.min(4, Math.round(avg) - 1)); let n = 0; for (let k = 0; k < 2; k++) { const c = b.freeCell(); if (!c) break; const v = b.addUnit(b.rngs.summon.pick(b.conf.deck).id, star, c[0], c[1], []); v.worth = 10 * star; b.ev.push({ t: 'summon', uid: v.uid, x: v.x, z: v.z, star, id: v.id, a: [] }); n++; } if (!n) return false; break; }
    case 'c_blast': { const w = b.works.filter((k) => k && k.down <= 0); if (w.length) for (const k of w) { b.area(null, k!.x, k!.z, 2.4 * b.mods.workArea, 0, { flat: top * (3 + k!.lv) * b.mods.workDmg, stun: 0.8 }); fx('blaze', k!.x, k!.z, 2.4 * b.mods.workArea); } else { b.area(null, 0, WALL + 1, 3.4, 0, { flat: top * 4, stun: 0.8 }); fx('blaze', 0, WALL + 1, 3.4); } break; }
    case 'c_rise': { const k = 6 + b.mods.raiseN; for (let j = 0; j < k; j++) b.enlist(null, GATES[j % 3] - 1 + Math.floor(j / 3) * 2, WALL + 2.6, 14, 0); fx('raise', 0, WALL + 2.6, 4); break; }
    default: return false;
  }
  b.tacCd[i] = d.cd * b.mods.tacCd; b.count.tactics++; b.ev.push({ t: 'tactic', id, x, z }); return true;
}
