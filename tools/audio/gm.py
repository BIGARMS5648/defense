"""작은 악보 언어 → MIDI → FluidR3 GM(MIT) 연주. 음악과 '가락 있는' 효과음이 함께 쓴다."""
import os, struct, subprocess, tempfile
import numpy as np
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
SR = 48000
SCALES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10], 'dorian': [0, 2, 3, 5, 7, 9, 10], 'phrdom': [0, 1, 4, 5, 7, 8, 10]}
QUAL = {'M': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], 'm6': [0, 3, 7, 9]}


def deg(tok, key, scale):
    """'5', '6-', '1+', '7#' → MIDI 번호. key는 1도의 음높이."""
    n = int(tok[0]) - 1; p = key + SCALES[scale][n]
    for c in tok[1:]: p += {'+': 12, '-': -12, '#': 1, 'b': -1}[c]
    return p


def chord(tok, key, scale):
    """'1', '5M', '2m7' → 으뜸음과 화음 구성음(반음 간격)"""
    n = int(tok[0]) - 1; root = key + SCALES[scale][n]; q = tok[1:]
    if q: return root, QUAL[q]
    s = SCALES[scale]; return root, [(s[(n + i) % 7] + 12 * ((n + i) // 7)) - s[n] for i in (0, 2, 4)]


class Song:
    def __init__(self, step, steps, key, scale): self.step, self.steps, self.key, self.scale = step, steps, key, scale; self.parts = {}; self.bars = 0; self.chords = []
    def part(self, name, prog, vol=100, pan=64, rev=40, drum=False): self.parts[name] = dict(prog=prog, vol=vol, pan=pan, rev=rev, drum=drum, ev=[]); return name
    def note(self, name, at, dur, pitch, vel): self.parts[name]['ev'].append((at, max(0.1, dur), int(pitch), int(max(1, min(127, vel)))))
    # 가락: 마디는 |로 나눈다. 마디 길이가 틀리면 바로 멈춘다.
    def mel(self, name, bar, text, vel=92, oct=0, gate=0.92, swing=0):
        for i, b in enumerate(text.split('|')):
            t = 0
            for tok in b.split():
                d, n = tok.split(':'); n = int(n)
                if d != 'r': self.note(name, (bar + i) * self.steps + t, n * gate, deg(d, self.key, self.scale) + 12 * oct, vel + (6 if t == 0 else 0) - (5 if n == 1 else 0))
                t += n
            assert t == self.steps, f'{name} 마디 {bar + i}: {t} != {self.steps} ({b})'
    def harmony(self, bars): self.chords = [c.split(',') for c in bars.split()]; self.bars = len(self.chords)
    def at(self, bar, st): c = self.chords[bar % self.bars]; return chord(c[int(st * len(c) / self.steps)], self.key, self.scale)
    def _rng(self, bars): return range(self.bars) if bars is None else bars
    # 낮은음: R 으뜸, 5 다섯째, 3 셋째, o 옥타브 위, - 이어짐
    def bass(self, name, pat, bars=None, vel=90, base=36, gate=0.85):
        for b in self._rng(bars):
            for i, c in enumerate(pat):
                if c in '.-': continue
                r, q = self.at(b, i); p = base + (r - base) % 12; p += {'R': 0, '5': q[2], '3': q[1], 'o': 12}[c]
                if p >= base + 14: p -= 12
                n = 1
                while i + n < len(pat) and pat[i + n] == '-': n += 1
                self.note(name, b * self.steps + i, n * gate, p, vel + (8 if i == 0 else 0))
    def voicing(self, b, i, center):
        r, q = self.at(b, i); out = []
        for x in q[:4]:
            p = (r + x) % 12; k = p + 12 * round((center - p) / 12); out.append(k)
        return sorted(set(out))
    # 화음 치기: x 보통, X 세게, o 여리게
    def comp(self, name, pat, bars=None, vel=70, center=62, gate=0.7):
        for b in self._rng(bars):
            for i, c in enumerate(pat):
                if c in '.-': continue
                n = 1
                while i + n < len(pat) and pat[i + n] == '-': n += 1
                for p in self.voicing(b, i, center): self.note(name, b * self.steps + i, n * gate if n == 1 else n * 0.97, p, vel + {'X': 16, 'x': 0, 'o': -18}[c])
    # 펼친 화음: 숫자는 구성음 차례 (3부터는 옥타브 위)
    def arp(self, name, pat, bars=None, vel=66, center=62, gate=0.9):
        for b in self._rng(bars):
            for i, c in enumerate(pat):
                if c in '.-': continue
                v = self.voicing(b, i, center); k = int(c); self.note(name, b * self.steps + i, gate * (2 if i + 1 < len(pat) and pat[i + 1] in '.-' else 1), v[k % len(v)] + 12 * (k // len(v)), vel + (8 if i == 0 else 0))
    def drum(self, name, note, pat, bars=None, vel=84):
        for b in self._rng(bars):
            for i, c in enumerate(pat):
                if c != '.': self.note(name, b * self.steps + i, 0.9, note, vel + {'X': 20, 'x': 0, 'o': -26}[c])
    # ── 연주
    def seconds(self): return self.bars * self.steps * self.step
    def midi(self, path, names, times=1, seed=1):
        rng = np.random.default_rng(seed); tpq = 480; tps = 240; us = int(self.step * 1e6 * tpq / tps); trk = []
        def vlq(n):
            b = [n & 127]; n >>= 7
            while n: b.append(128 | (n & 127)); n >>= 7
            return bytes(reversed(b))
        ch = 0
        for nm in names:
            p = self.parts[nm]; c = 9 if p['drum'] else ch
            if not p['drum']: ch += 1; ch += 1 if ch == 9 else 0
            ev = [(0, 0, bytes([0xC0 | c, p['prog']])), (0, 0, bytes([0xB0 | c, 7, p['vol']])), (0, 0, bytes([0xB0 | c, 10, p['pan']])), (0, 0, bytes([0xB0 | c, 91, p['rev']]))]
            total = self.bars * self.steps
            for k in range(times):
                for (a, d, n, v) in p['ev']:
                    j = float(rng.normal(0, 0.012)) if a > 0 else 0; t0 = int((k * total + max(0, a + j)) * tps); t1 = int((k * total + a + d) * tps); vv = int(max(1, min(127, v + rng.normal(0, 3.5)))); ev.append((t0, 2, bytes([0x90 | c, n, vv]))); ev.append((max(t0 + 20, t1), 1, bytes([0x80 | c, n, 0])))
            ev.sort(key=lambda e: (e[0], e[1])); out = b''; last = 0
            for t, _, m in ev: out += vlq(t - last) + m; last = t
            trk.append(out + b'\x00\xff\x2f\x00')
        head = b'\x00\xff\x51\x03' + struct.pack('>I', us)[1:] + b'\x00\xff\x2f\x00'
        with open(path, 'wb') as f:
            f.write(b'MThd' + struct.pack('>IHHH', 6, 1, len(trk) + 1, tpq))
            for t in [head] + trk: f.write(b'MTrk' + struct.pack('>I', len(t)) + t)
    def render(self, names, loop=False, tail=2.0):
        """loop면 두 번 이어 연주해 뒷부분만 잘라, 여운이 처음으로 자연스럽게 이어지게 한다."""
        with tempfile.TemporaryDirectory() as d:
            m, w = os.path.join(d, 'a.mid'), os.path.join(d, 'a.wav'); self.midi(m, names, 2 if loop else 1)
            subprocess.run(['fluidsynth', '-ni', '-g', '0.55', '-r', str(SR), '-O', 's16', '-T', 'wav', '-F', w, SF, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); x = load(w, 2)
        n = int(round(self.seconds() * SR))
        if not loop: k = n + int(tail * SR); return np.pad(x, ((0, max(0, k - len(x))), (0, 0)))[:k]
        x = np.pad(x, ((0, max(0, 2 * n - len(x))), (0, 0))); y = x[n:2 * n].copy(); f = int(0.03 * SR); k = np.linspace(0, 1, f)[:, None]
        y[-f:] = y[-f:] * (1 - k) + x[n - f:n] * k; return y  # 끝자락을 첫머리 바로 앞 소리로 녹여 잇는다


def load(path, ch=1):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], check=True, stdout=subprocess.PIPE); a = np.frombuffer(r.stdout, np.float32).astype(np.float64); return a if ch == 1 else a.reshape(-1, ch)


def save(path, x, rate='64k'):
    x = np.clip(x, -1, 1).astype(np.float32); ch = 1 if x.ndim == 1 else x.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-', '-map_metadata', '-1', '-c:a', 'libopus', '-b:a', rate, '-application', 'audio', path], input=x.tobytes(), check=True)


def loud(x):
    """대략의 귀 크기(dBFS). 400ms 창에서 조용한 부분을 뺀 RMS."""
    m = x if x.ndim == 1 else x.mean(1); n = int(SR * 0.4); k = max(1, len(m) // n); r = np.array([np.sqrt(np.mean(m[i * n:(i + 1) * n] ** 2) + 1e-12) for i in range(k)]); r = r[r > r.max() * 0.1]; return 20 * np.log10(np.sqrt(np.mean(r ** 2)))


def soft(x, t=0.8):
    a = np.abs(x); return np.where(a <= t, x, np.sign(x) * (t + (1 - t) * np.tanh((a - t) / (1 - t))))
