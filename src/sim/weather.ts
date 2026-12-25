import { REGION_WEATHER, WEATHER, WEATHER_V, type WeatherId } from '../data/weather';
import type { Battle } from './battle';
import { COLS, DT, ROWS } from './field';

/** 지금 판에 걸린 재해. warn이 남아 있는 동안은 예고만 하고 아무 일도 하지 않는다. */
export interface Hazard { id: WeatherId; cells: number[]; warn: number; t: number }
const FIRST = 2;
export function weatherOf(b: Battle, w = b.wave): WeatherId | null { if (w + (b.conf.from ?? 0) < FIRST || b.conf.gauntlet) return null; const r = b.conf.endless ? Math.floor(w / 10) % REGION_WEATHER.length : b.conf.stage.region; return REGION_WEATHER[r]; }
function pickCells(b: Battle, id: WeatherId, n: number): number[] {
  const r = b.rngs.weather, open: number[] = []; b.open.forEach((o, i) => { if (o) open.push(i); }); if (!n) return [];
  if (id === 'fire') { const row = r.int(ROWS), c = Array.from({ length: COLS - n + 1 }, (_, i) => i).filter((x) => Array.from({ length: n }, (_, k) => b.open[row * COLS + x + k]).every(Boolean)), rr = c.length ? row : ROWS - 1, at = c.length ? r.pick(c) : 2; return Array.from({ length: n }, (_, k) => rr * COLS + at + k); }
  const used = b.units.map((u) => u.row * COLS + u.col), free = open.filter((i) => !used.includes(i));
  // 나쁜 재해는 사람이 있는 칸을 노리고, 좋은 것은 아무 데나 앉는다.
  return WEATHER[id].good ? r.shuffle(open).slice(0, n) : [...r.shuffle(used), ...r.shuffle(free)].slice(0, n);
}
export function weatherStep(b: Battle, before: number): void {
  const id = weatherOf(b), h = b.haz;
  if (h) {
    const on = (): Battle['units'] => b.units.filter((u) => h.cells.includes(u.row * COLS + u.col));
    if (h.warn > 0) { if ((h.warn -= DT) <= 0) { b.touch(); b.ev.push({ t: 'haz', id: h.id, cells: h.cells }); if (h.id === 'icicle') for (const u of on()) b.daze(u, 'stun', WEATHER_V.icicle); if (h.id === 'roots') for (const u of on()) b.daze(u, 'seize', WEATHER_V.roots); } return; }
    if (h.id === 'fire') for (const u of on()) u.stun = Math.max(u.stun, 0.2);
    if (h.id === 'rift' && b.tick % 15 === 0) { const n = on().length; if (n) b.hurtWall(b.wallMax * WEATHER_V.riftWall * 0.5 * n, undefined, true); }
    if ((h.t -= DT) <= 0) { b.haz = null; b.touch(); b.ev.push({ t: 'hazend', id: h.id }); } return;
  }
  if (!id) return; const d = WEATHER[id]; if (!d.at.some((a) => before < a && b.waveTime >= a) || (!b.enemies.length && b.spawned)) return;
  b.haz = { id, cells: pickCells(b, id, d.cells), warn: d.warn, t: d.dur }; b.ev.push({ t: 'hazwarn', id, cells: b.haz.cells, n: d.warn });
}
/** 이 칸에 지금 걸린 재해 (예고 중이면 null) */
export const hazAt = (b: Battle, i: number): WeatherId | null => (b.haz && b.haz.warn <= 0 && b.haz.cells.includes(i) ? b.haz.id : null);
