/** 소리. 효과음은 한 장짜리 음원에서 잘라 쓰고, 음악은 바탕과 긴장 두 겹을 같은 박자로 겹쳐 튼다. */
import { SFX } from '../data/sfx.gen';
import MUSIC from '../data/music.gen.json';
export interface SfxOpt { vol?: number; rate?: number; pan?: number }
type SongId = keyof typeof MUSIC;
interface Playing { id: SongId; bus: GainNode; hot: GainNode | null; src: AudioBufferSourceNode[] }
const URLS = `${import.meta.env.BASE_URL}assets/audio/`;
/** 같은 소리가 이 간격(초)보다 촘촘히 겹치면 건너뛴다 */
const GAP: Record<string, number> = { hit: 0.045, slash: 0.06, arrow: 0.05, cast: 0.06, die: 0.05, coin: 0.09, crit: 0.07, zap: 0.06, throw: 0.07, boom: 0.09, wallhit: 0.1, heal: 0.25, fire: 0.1, ice: 0.15, talk: 0.1 };
/** 이 소리가 나는 동안 음악을 낮춘다 (초) */
const DUCK: Record<string, number> = { legend: 2.4, jackpot: 1, fuse: 1.2, boss: 1.8, bossdie: 1.4, win: 4, lose: 3.4, grudge: 1 };
/** 음의 높이를 살짝 흔들지 않을 소리 */
const TUNED = new Set(['merge', 'jackpot', 'legend', 'fuse', 'grudge', 'win', 'lose', 'boss', 'horn', 'horn2', 'levelup', 'relic', 'unlock', 'heal', 'warn', 'deny', 'summon', 'pick', 'build']);

class Audio {
  ctx: AudioContext | null = null; private sfxBus!: GainNode; private musicBus!: GainNode; private duckBus!: GainNode; private sheet: AudioBuffer | null = null;
  private vm = 0.7; private vs = 0.9; private hold = false; private want: SongId | null = null; private now: Playing | null = null; private heat = 0; private last: Record<string, number> = {}; private voices = 0; private cache = new Map<string, Promise<AudioBuffer | null>>(); private raw: Promise<ArrayBuffer> | null = null;
  /** 효과음 음원을 미리 받아 둔다 (소리는 첫 클릭 뒤에 켜진다) */
  preload(): void { this.raw ??= fetch(`${URLS}sfx.ogg`).then((r) => { if (!r.ok) throw new Error(`sfx ${r.status}`); return r.arrayBuffer(); }); this.raw.catch(() => { this.raw = null; }); }
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive' }); const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.18; lim.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.connect(lim); this.musicBus = c.createGain(); this.duckBus = c.createGain(); this.duckBus.connect(this.musicBus); this.musicBus.connect(lim); this.gains(0);
    this.preload(); void this.raw?.then((a) => c.decodeAudioData(a)).then((b) => { this.sheet = b; }).catch(() => { this.raw = null; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void c.suspend(); else void c.resume(); });
    const w = this.want; this.want = null; this.music(w);
  }
  private gains(t = 0.08): void { if (!this.ctx) return; const n = this.ctx.currentTime; this.sfxBus.gain.setTargetAtTime(this.vs * this.vs, n, t || 0.001); this.musicBus.gain.setTargetAtTime(this.vm * this.vm * (this.hold ? 0.35 : 1), n, t || 0.001); }
  setVolume(m: number, s: number): void { this.vm = m; this.vs = s; this.gains(); }
  /** 멈춤, 창이 떴을 때 음악을 뒤로 물린다 */
  duck(on: boolean): void { if (this.hold === on) return; this.hold = on; this.gains(0.15); }
  sfx(name: string, o: SfxOpt = {}): void {
    const c = this.ctx, v = SFX[name]; if (!c || !this.sheet || !v || this.vs <= 0 || c.state !== 'running') return; const t = c.currentTime, gap = GAP[name] ?? 0.03;
    if (t - (this.last[name] ?? -1) < gap || (this.voices > 26 && gap < 0.1 && GAP[name])) return; this.last[name] = t;
    const [at, len] = v[Math.floor(Math.random() * v.length)]; const s = c.createBufferSource(); s.buffer = this.sheet; s.playbackRate.value = (o.rate ?? 1) * (TUNED.has(name) ? 1 : 0.94 + Math.random() * 0.12); const g = c.createGain(); g.gain.value = o.vol ?? 0.8; s.connect(g);
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan * 0.6; g.connect(p); p.connect(this.sfxBus); } else g.connect(this.sfxBus);
    this.voices++; s.onended = () => { this.voices--; g.disconnect(); }; s.start(t, at, len);
    const d = DUCK[name]; if (d) { const q = this.duckBus.gain; q.cancelScheduledValues(t); q.setTargetAtTime(0.32, t, 0.04); q.setTargetAtTime(1, t + d, 0.35); }
  }
  private load(file: string): Promise<AudioBuffer | null> {
    let p = this.cache.get(file); if (p) { this.cache.delete(file); this.cache.set(file, p); return p; }
    p = fetch(`${URLS}${file}.ogg`).then((r) => { if (!r.ok) throw new Error(`${file} ${r.status}`); return r.arrayBuffer(); }).then((a) => this.ctx!.decodeAudioData(a)).catch(() => { this.cache.delete(file); return null; });
    this.cache.set(file, p); while (this.cache.size > 5) this.cache.delete(this.cache.keys().next().value!); return p;
  }
  music(id: string | null): void {
    const s = id && id in MUSIC ? id as SongId : id === 'title' ? 'home' : null; if (s === this.want && (s === null || this.now?.id === s || !this.ctx)) return; this.want = s; if (!this.ctx) return; if (!s) { this.fade(this.now, 0.5); this.now = null; return; }
    if (this.now?.id === s) return; const m = MUSIC[s];
    void Promise.all([this.load(`m-${s}`), m.hot ? this.load(`m-${s}-hot`) : null]).then(([a, b]) => {
      const c = this.ctx!; if (!a || this.want !== s || this.now?.id === s) return; const cut = s === 'boss' || this.now?.id === 'boss'; this.fade(this.now, cut ? 0.25 : 0.9);
      const bus = c.createGain(), t = c.currentTime + 0.05; bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1, t + (cut ? 0.1 : 0.8)); bus.connect(this.duckBus); const src: AudioBufferSourceNode[] = [];
      const run = (buf: AudioBuffer, out: AudioNode) => { const n = c.createBufferSource(); n.buffer = buf; n.loop = true; n.loopEnd = Math.min(m.sec, buf.duration); n.connect(out); n.start(t); src.push(n); };
      run(a, bus); let hot: GainNode | null = null; if (b) { hot = c.createGain(); hot.gain.value = this.level(); hot.connect(bus); run(b, hot); } this.now = { id: s, bus, hot, src };
    });
  }
  private fade(p: Playing | null, t: number): void { if (!p || !this.ctx) return; const n = this.ctx.currentTime; p.bus.gain.cancelScheduledValues(n); p.bus.gain.setTargetAtTime(0, n, t / 3); for (const s of p.src) s.stop(n + t * 1.6); setTimeout(() => p.bus.disconnect(), t * 2000 + 200); }
  private level(): number { return Math.max(0, Math.min(1, (this.heat - 0.12) / 0.5)); }
  /** 0 = 한가함, 1 = 막판 */
  intensity(n: number): void { this.heat = n; if (this.ctx && this.now?.hot) this.now.hot.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 1.2); }
  get state(): { ctx: string; song: string | null; ready: boolean; heat: number; voices: number } { return { ctx: this.ctx?.state ?? 'none', song: this.now?.id ?? null, ready: !!this.sheet, heat: this.now?.hot?.gain.value ?? -1, voices: this.voices }; }
}
export const audio = new Audio();
