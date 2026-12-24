import { DT, type Battle } from './battle';
import { REGION_WEATHER, WEATHER, WEATHER_V, type WeatherId } from '../data/weather';

/** 지금 판에 걸린 날씨. warn이 남아 있는 동안은 예고만 하고 아무 일도 하지 않는다. */
export interface Hazard { id: WeatherId; cells: number[]; warn: number; t: number }
const FIRST = 2;
export function weatherOf(b: Battle, w = b.wave): WeatherId | null { if (w < FIRST) return null; const r = b.conf.endless ? Math.floor(w / 10) % 6 : b.conf.stage.region; return REGION_WEATHER[r]; }
function pickCells(b: Battle, id: WeatherId, n: number): number[] {
  const r = b.rngs.weather, open: number[] = []; b.open.forEach((o, i) => { if (o) open.push(i); }); if (!n) return [];
  if (id === 'lava') { const row = r.int(3), c = [0, 1, 2, 3, 4].filter((x) => [0, 1, 2].every((k) => b.open[row * 7 + x + k])); const at = c.length ? r.pick(c) : 1; return [0, 1, 2].map((k) => row * 7 + at + k); }
  const used = b.units.map((u) => u.row * 7 + u.col), free = open.filter((i) => !used.includes(i));
  // 나쁜 날씨는 사람이 있는 칸을 노리고, 좋은 날씨는 아무 데나 앉는다.
  return id === 'wisp' ? r.shuffle(open).slice(0, n) : [...r.shuffle(used), ...r.shuffle(free)].slice(0, n);
}
export function weatherStep(b: Battle, before: number): void {
  const id = weatherOf(b), h = b.haz;
  if (h) {
    if (h.warn > 0) { if ((h.warn -= DT) <= 0) { b.touch(); b.ev.push({ t: 'haz', id: h.id, cells: h.cells }); if (h.id === 'icicle') for (const u of b.units) if (h.cells.includes(u.row * 7 + u.col)) u.stun = Math.max(u.stun, WEATHER_V.icicle); } return; }
    if (h.id === 'lava') for (const u of b.units) if (h.cells.includes(u.row * 7 + u.col)) u.stun = Math.max(u.stun, 0.2);
    if ((h.t -= DT) <= 0) { b.haz = null; b.touch(); b.ev.push({ t: 'hazend', id: h.id }); } return;
  }
  if (!id) return; const d = WEATHER[id]; if (!d.at.some((a) => before < a && b.waveTime >= a) || (!b.enemies.length && b.spawned)) return;
  b.haz = { id, cells: pickCells(b, id, d.cells), warn: d.warn, t: d.dur }; b.ev.push({ t: 'hazwarn', id, cells: b.haz.cells, n: d.warn });
}
/** 이 칸에 지금 걸린 날씨 (예고 중이면 null) */
export const hazAt = (b: Battle, i: number): WeatherId | null => (b.haz && b.haz.warn <= 0 && b.haz.cells.includes(i) ? b.haz.id : null);
