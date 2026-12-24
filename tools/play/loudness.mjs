// Renders every song offline with all five sections playing and reports peak and loudness, so no region is louder than another.  node tools/play/loudness.mjs
import { open } from './lib.mjs';
const g = await open({ low: true }), rows = await g.go(async () => {
  const { Music, SONGS } = await import('/src/audio/music.ts'), out = [];
  for (let id = 0; id < SONGS.length; id++) { const s = SONGS[id], e = 30 / s.bpm, sec = 64 * e + 1.5, c = new OfflineAudioContext(2, Math.ceil(44100 * sec), 44100), bus = c.createGain(), m = new Music(c, bus); bus.connect(c.destination); m.song = s; m.mix({ drum: 1, string: 1, wind: 1, key: 1, vocal: 1 }); for (const k of Object.keys(m.gains)) { m.gains[k].gain.cancelScheduledValues(0); m.gains[k].gain.value = 1; } for (let i = 0; i < 64; i++) { m.step = i; m.tick(0.05 + i * e, e); }
    const b = await c.startRendering(), d = b.getChannelData(0); let peak = 0, sum = 0, bad = 0; for (const x of d) { const a = Math.abs(x); if (a > peak) peak = a; if (!Number.isFinite(x)) bad++; sum += x * x; } out.push({ song: id, bpm: s.bpm, peak: +peak.toFixed(2), rmsDb: +(20 * Math.log10(Math.sqrt(sum / d.length))).toFixed(1), bad }); } return out; });
for (const r of rows) console.log(JSON.stringify(r)); await g.done();
