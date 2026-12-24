"""효과음. rubberduck의 CC0 녹음을 다듬고, 파형을 직접 만들고, 가락 있는 소리는 FluidR3로 연주해 섞는다.
결과: public/assets/audio/sfx.ogg 한 장과 src/data/sfx.gen.ts(자리표). 쓰는 법: python3 tools/audio/sfx.py"""
import os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from gm import SR, Song, load, save, soft
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '../../assets-src/sfx'); C, R, M, F = '80-cc0-creature-sfx', '80-cc0-rpg-sfx', '100-cc0-metal-and-wood-sfx', '100-cc0-sfx'
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR


def trim(x, db=-42):
    a = np.abs(x); k = np.nonzero(a > a.max() * 10 ** (db / 20))[0]; return x[max(0, k[0] - 60):k[-1] + 1] if len(k) else x
def norm(x, p=0.9): m = np.abs(x).max(); return x * (p / m) if m > 0 else x
def fade(x, i=0.002, o=0.02): x = x.copy(); a, b = min(len(x), int(i * SR)), min(len(x), int(o * SR)); x[:a] *= np.linspace(0, 1, a); x[len(x) - b:] *= np.linspace(1, 0, b); return x
def S(pack, name, r=1.0, d=None, at=0.0): x = trim(load(f'{SRC}/{pack}/{name}.ogg')); x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x); x = x[int(at * SR):]; x = x[:int(d * SR)] if d else x; return norm(fade(x, 0.002, min(0.08, len(x) / SR / 3)))
def filt(x, lo=0, hi=0):
    X = np.fft.rfft(x, len(x) + 2048); f = np.fft.rfftfreq(len(x) + 2048, 1 / SR); g = np.ones_like(f)
    if lo: g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4)
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** 4)
    return np.fft.irfft(X * g)[:len(x)]
def dec(x, t): return x * np.exp(-np.arange(len(x)) / SR / t)
def sweep(a, b, d, shape='sin', curve=1.0): k = (T(d) / d) ** curve; f = a * (b / a) ** k; ph = 2 * np.pi * np.cumsum(f) / SR; return np.sin(ph) if shape == 'sin' else (2 * ((ph / 2 / np.pi) % 1) - 1) if shape == 'saw' else np.sign(np.sin(ph)) * 0.6
def noise(d, lo=0, hi=0): return norm(filt(rng.normal(0, 1, int(d * SR)), lo, hi))
def whoosh(d, a, b, peak=0.4):
    n = int(d * SR); x = rng.normal(0, 1, n); out = np.zeros(n); w = 1024; win = np.hanning(w)
    for i in range(0, n - w, w // 2): k = i / n; fc = a * (b / a) ** k; out[i:i + w] += filt(x[i:i + w], fc * 0.6, fc * 1.5) * win
    t = np.linspace(0, 1, n); return norm(out * np.where(t < peak, t / peak, (1 - t) / (1 - peak)) ** 1.4)
def bell(f, d=0.8, parts=((1, 1, 1), (2.76, 0.5, 0.55), (5.4, 0.25, 0.3), (8.9, 0.12, 0.18))): t = T(d); return norm(sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / (d * 0.32 * k)) for m, a, k in parts))
def thump(a=130, b=45, d=0.28): return dec(sweep(a, b, d, curve=0.5), d * 0.35)
def mix(*xs):
    n = max(int(at * SR) + len(x) for x, _, at in xs); o = np.zeros(n)
    for x, g, at in xs: i = int(at * SR); o[i:i + len(x)] += x * g
    return o
def verb(x, d=0.9, w=0.25): n = int(d * SR); ir = rng.normal(0, 1, n) * np.exp(-np.arange(n) / SR / (d * 0.28)); ir = filt(ir, 300, 5200); ir /= np.sqrt(np.sum(ir ** 2)); k = len(x) + n; y = np.fft.irfft(np.fft.rfft(x, k) * np.fft.rfft(ir, k), k); return np.pad(x, (0, n)) + y * w
def gm(step, notes, tail=1.0, bars=1, steps=16):
    """notes: (악기, 크기, '음:길이 ...') 여러 성부. 음은 다장조 도수, r은 쉼."""
    s = Song(step, steps, 60, 'major'); s.harmony(' '.join(['1'] * bars)); names = []
    for i, (prog, vel, text) in enumerate(notes):
        nm = f'p{i}'; names.append(nm); s.part(nm, prog, 110, 64, 60, prog == 0); at = 0
        for tok in text.split():
            d, n = tok.split(':'); n = int(n)
            if d != 'r':
                for q in d.split('/'):
                    if prog == 0: s.note(nm, at, n, int(q), vel)
                    else:
                        from gm import deg
                        s.note(nm, at, n * 0.95, deg(q, 60, 'major'), vel)
            at += n
    return norm(trim(s.render(names, False, tail).mean(1), -48))


def recipes():
    j = {}
    j['tick'] = [norm(dec(mix((sweep(1500, 900, 0.05), 1, 0), (noise(0.012, 3000), 0.3, 0)), 0.012)), norm(dec(sweep(1300, 800, 0.05), 0.012))]
    j['back'] = [norm(dec(sweep(800, 480, 0.07), 0.02))]
    j['deny'] = [gm(0.05, [(12, 100, '3-:2 2b-:4'), (32, 100, '3--:2 2b--:4')], 0.2)]
    j['paper'] = [S(F, f'paper_0{i}', 1.15, 0.35) for i in (1, 2, 3)]
    j['stamp'] = [mix((S(M, 'wood_slam_01', 0.95, 0.3), 0.8, 0.0), (thump(170, 50, 0.24), 0.9, 0), (S(F, 'paper_02', 1.3, 0.15), 0.25, 0.05)), mix((S(M, 'wood_slam_03', 1.0, 0.3), 0.8, 0), (thump(150, 48, 0.24), 0.9, 0))]
    j['lift'] = [mix((S(F, 'plop_01', 1.35, 0.2), 0.8, 0), (whoosh(0.14, 500, 1400), 0.3, 0))]
    j['drop'] = [mix((S(M, 'wood_hit_02', 1.0, 0.2), 0.6, 0), (S(F, 'plop_02', 1.0, 0.2), 0.6, 0.01), (thump(120, 60, 0.14), 0.5, 0))]
    j['summon'] = [mix((S(F, 'paper_03', 1.4, 0.2), 0.45, 0), (dec(sweep(260, 900, 0.16), 0.09), 0.55, 0.05), (gm(0.045, [(12, 96, f'{a}:1 {b}:1 {c}:3')], 0.4), 0.7, 0.12)) for a, b, c in (('1+', '3+', '5+'), ('5', '1+', '3+'), ('3+', '5+', '1++'))]
    j['merge'] = [verb(mix((whoosh(0.22, 400, 2600, 0.8), 0.45, 0), (S(F, 'plop_01', 0.8, 0.2), 0.5, 0.16), (gm(0.05, [(12, 105, '5:1 1+:1 5+:4'), (9, 74, 'r:2 5+:4')], 0.7), 0.85, 0.18)), 0.5, 0.12)]
    j['jackpot'] = [verb(mix((gm(0.055, [(12, 108, '1:1 3:1 5:1 1+:1 3+:1 5+:1 1++:4'), (9, 90, 'r:3 1+:1 3+:1 5+:1 1++:4'), (61, 92, 'r:6 1/3/5:5')], 1.0), 0.95, 0.05), (S(R, 'item_coins_02', 1.1, 0.6), 0.35, 0.38)), 0.8, 0.15)]
    j['legend'] = [verb(mix((S(F, 'gong_01', 0.9, 2.2), 0.5, 0), (gm(0.09, [(61, 108, '5:2 5:1 5:1 1+:4 6:2 1+:2 3+:8'), (57, 96, '1/5-:4 3/5:4 4/6:4 5/1+:8'), (0, 100, '49:4 r:4 r:4 49:8'), (14, 80, 'r:12 1+/5+:8')], 1.6, 2), 0.95, 0.1)), 1.2, 0.18)]
    j['fuse'] = [verb(mix((S(F, 'gong_02', 1.1, 1.2), 0.5, 0.12), (sweep(180, 1500, 0.2, 'saw') * np.linspace(0, 1, int(0.2 * SR)), 0.2, 0), (thump(190, 42, 0.4), 0.9, 0.18), (gm(0.06, [(14, 100, '1:1 5:1 2+:5')], 0.9), 0.6, 0.2)), 0.8, 0.15)]
    j['relic'] = [verb(mix((S(F, 'wooded_box_open', 1.0, 0.6), 0.7, 0), (S(R, 'item_gem_02', 1.0, 0.6), 0.5, 0.2), (gm(0.07, [(11, 96, '1+:1 5+:1 3+:1 1++:4')], 0.8), 0.8, 0.25)), 0.7, 0.14)]
    j['coin'] = [S(R, f'item_coins_0{i}', 1.15, 0.35) for i in (1, 3, 4)]
    j['door'] = [mix((S(F, 'door_close_02', 1.05, 0.5), 0.9, 0.1), (S(F, 'spring_03', 1.1, 0.5), 0.35, 0.18))]
    j['unlock'] = [mix((S(M, 'lock_open_01', 1.1, 0.5), 0.8, 0), (gm(0.07, [(11, 94, '5:1 1+:3')], 0.5), 0.6, 0.16))]
    j['grudge'] = [verb(mix((S(F, 'gong_02', 1.35, 0.9), 0.45, 0), (gm(0.07, [(107, 108, '6:1 1+:1 2+:1 3+:1 6+:4'), (52, 90, 'r:3 6/3+:6')], 0.9), 0.95, 0.05)), 0.8, 0.15)]
    j['hit'] = [mix((S(F, n, 1.25, 0.12), 0.8, 0), (thump(200, 90, 0.08), 0.5, 0)) for n in ('hit_01', 'hit_02', 'hit_03')] + [mix((S(M, 'wood_hit_05', 1.3, 0.1), 0.6, 0), (thump(210, 90, 0.08), 0.6, 0))]
    j['crit'] = [mix((S(F, 'hit_04', 1.0, 0.2), 0.8, 0), (S(M, 'metal_hit_02', 1.2, 0.25), 0.4, 0), (thump(170, 48, 0.2), 0.8, 0)), mix((S(F, 'hit_02', 0.9, 0.2), 0.8, 0), (S(M, 'metal_hit_04', 1.25, 0.25), 0.4, 0), (thump(180, 48, 0.2), 0.8, 0))]
    j['arrow'] = [mix((dec(sweep(520, 240, 0.09, 'saw'), 0.03), 0.4, 0), (whoosh(0.16, 2600, 900, 0.15), 0.7, 0.01)), mix((dec(sweep(560, 260, 0.09, 'saw'), 0.03), 0.4, 0), (whoosh(0.15, 3000, 1000, 0.15), 0.7, 0.01))]
    j['throw'] = [whoosh(0.22, 500, 1300, 0.5), whoosh(0.2, 600, 1500, 0.5)]
    j['cast'] = [mix((dec(sweep(480, 1300, 0.16), 0.07), 0.7, 0), (dec(bell(1900, 0.3), 0.08), 0.35, 0.03)), mix((dec(sweep(560, 1500, 0.15), 0.07), 0.7, 0), (dec(bell(2200, 0.3), 0.08), 0.35, 0.03))]
    j['slash'] = [mix((S(R, f'blade_0{i}', 1.2, 0.22), 0.5, 0), (whoosh(0.16, 1800, 700, 0.3), 0.7, 0)) for i in (1, 2, 3)]
    j['die'] = [mix((S(C, n, r, 0.3), 0.7, 0), (S(F, 'plop_02', 1.2, 0.18), 0.6, 0.03)) for n, r in (('cute_02', 1.25), ('cute_05', 1.2), ('hurt_02', 1.45), ('cute_08', 1.2))]
    j['bossdie'] = [verb(mix((S(R, 'creature_roar_02', 0.75, 1.6), 0.8, 0), (S(F, 'explosion', 0.85, 1.6), 0.8, 0.5), (S(R, 'stones_02', 0.9, 1.0), 0.45, 0.8), (gm(0.1, [(61, 104, 'r:4 5:1 5:1 1+/3+:6')], 1.0), 0.6, 0.5)), 1.0, 0.15)]
    j['thunder'] = [mix((dec(noise(0.5, 1500), 0.05), 0.8, 0), (S(F, 'explosion', 1.15, 1.1), 0.8, 0.02), (thump(110, 32, 0.6), 0.8, 0.02))]
    j['ice'] = [verb(mix((S(F, 'glass_02', 1.25, 0.6), 0.45, 0.05), (dec(noise(0.5, 5000), 0.16), 0.3, 0), (bell(1568, 0.7), 0.3, 0.02), (bell(2093, 0.7), 0.25, 0.07)), 0.6, 0.18)]
    j['fire'] = [mix((S(R, 'spell_fire_02', 1.0, 0.9), 0.9, 0), (thump(130, 50, 0.2), 0.5, 0)), mix((S(R, 'spell_fire_05', 1.0, 0.9), 0.9, 0), (thump(130, 50, 0.2), 0.5, 0))]
    j['boom'] = [mix((S(F, 'explosion', 1.3, 0.8), 0.9, 0), (thump(150, 38, 0.35), 0.9, 0)), mix((S(F, 'explosion', 1.5, 0.7), 0.9, 0), (thump(165, 40, 0.3), 0.9, 0))]
    j['spin'] = [mix(*[(whoosh(0.18, 900, 2000, 0.5), 0.7, i * 0.1) for i in range(4)])]
    j['beam'] = [verb(mix((dec(sweep(1600, 300, 0.5, 'saw'), 0.2), 0.35, 0), (dec(noise(0.5, 900, 6000), 0.14), 0.5, 0), (thump(200, 60, 0.3), 0.6, 0)), 0.5, 0.15)]
    j['push'] = [mix((S(M, 'metal_slam_01', 0.95, 0.5), 0.5, 0.04), (whoosh(0.3, 300, 900, 0.3), 0.7, 0), (thump(140, 45, 0.3), 0.9, 0.04))]
    j['roar'] = [verb(mix((S(R, 'creature_roar_03', 0.8, 1.3), 0.9, 0), (S(C, 'troll_01', 0.7, 0.8), 0.4, 0.05)), 0.6, 0.12), verb(mix((S(C, 'roar_02', 0.75, 1.2), 0.9, 0), (S(C, 'monster_04', 0.8, 1.0), 0.4, 0.05)), 0.6, 0.12)]
    j['heal'] = [verb(gm(0.07, [(11, 88, '1:1 3:1 5:1 1+:4'), (46, 84, '3:1 5:1 1+:1 3+:4')], 0.7), 0.7, 0.2)]
    j['steam'] = [mix((dec(noise(0.7, 2500), 0.2), 0.8, 0), (S(R, 'spell_fire_01', 1.3, 0.4), 0.3, 0))]
    j['shatter'] = [mix((S(F, 'glass_04', 1.05, 0.7), 0.6, 0), (S(M, 'metal_hit_05', 1.1, 0.4), 0.6, 0), (thump(160, 60, 0.15), 0.6, 0))]
    j['zap'] = [norm(dec(sweep(2400, 500, 0.16, 'saw') * (rng.random(int(0.16 * SR)) > 0.35), 0.06)), norm(dec(sweep(2900, 600, 0.14, 'saw') * (rng.random(int(0.14 * SR)) > 0.35), 0.05))]
    j['wallhit'] = [mix((S(F, 'slam_03', 1.0, 0.4), 0.8, 0), (S(R, 'stones_01', 1.0, 0.5), 0.4, 0.05), (thump(110, 40, 0.3), 0.8, 0)), mix((S(F, 'slam_05', 1.0, 0.4), 0.8, 0), (S(R, 'stones_03', 1.0, 0.5), 0.4, 0.05), (thump(100, 38, 0.3), 0.8, 0))]
    j['warn'] = [gm(0.06, [(56, 104, '1/4#:2 r:1 1/4#:2 r:1 1/4#:4'), (116, 110, '1--:3 1--:3 1--:4')], 0.3)]
    j['gust'] = [mix((whoosh(1.3, 300, 900, 0.45), 0.8, 0), (whoosh(1.0, 700, 1700, 0.5), 0.35, 0.25))]
    j['curse'] = [verb(mix((S(F, 'weird_02', 0.8, 1.0), 0.5, 0), (gm(0.08, [(52, 104, '1-/3b-/5b-:8')], 0.7), 0.7, 0)), 0.8, 0.2)]
    j['horn'] = [gm(0.075, [(60, 104, '5-:2 1:6'), (61, 84, '5--:2 1-:6'), (116, 104, '1--:2 1--:2 1--:4')], 0.7)]
    j['horn2'] = [gm(0.075, [(60, 114, '1:2 1:1 1:1 3b:2 1:2 5b:7'), (57, 104, '1-:2 1-:1 1-:1 3b-:2 1-:2 5b-:7'), (116, 118, '1--:2 1--:1 1--:1 1--:2 1--:2 1--:7')], 0.8, 2)]
    j['boss'] = [verb(mix((S(F, 'gong_01', 0.7, 2.6), 0.6, 0), (gm(0.1, [(57, 116, '1-/5b-:6 1b-/4-:9'), (43, 116, '1--:6 1b--:9'), (52, 108, '1/3b/5b:15'), (47, 118, '1--:1 1--:1 1--:1 1--:1 1--:2 1--:9')], 1.2), 0.95, 0)), 1.0, 0.15)]
    j['win'] = [verb(gm(0.105, [(56, 112, '5:1 5:1 5:1 5:3 6:2 1+:2 6:1 5:1 3+:12'), (57, 100, '3-/5-:3 3-/1:3 4-/1:4 4/6:2 5/1+:12'), (58, 104, '1-:3 1-:3 4--:4 5--:2 1-:12'), (9, 88, 'r:12 5+:1 1++:1 3++:8'), (0, 106, '38:1 38:1 38:1 49:3 38:2 38:2 38:1 38:1 49:12')], 1.8, 2), 1.0, 0.14)]
    j['lose'] = [verb(gm(0.13, [(57, 112, '5-:3 5b-:3 4-:3 3-:10'), (58, 104, '1-:3 7b--:3 6--:3 5--:10'), (71, 84, '3:3 3b:3 2:3 7-:10')], 1.2, 2), 1.0, 0.15)]
    j['pick'] = [mix((S(M, 'wood_slam_02', 1.05, 0.3), 0.6, 0), (thump(160, 50, 0.2), 0.7, 0), (gm(0.06, [(11, 98, '1+:1 3+:1 5+:4')], 0.6), 0.7, 0.05))]
    j['levelup'] = [verb(gm(0.06, [(12, 100, '1:1 3:1 5:1 1+:4'), (61, 92, 'r:3 1/3/5:6'), (0, 92, 'r:3 49:4')], 0.7), 0.6, 0.12)]
    j['build'] = [mix((S(M, 'hammer_01', 1.0, 0.3), 0.8, 0), (S(M, 'hammer_02', 1.05, 0.3), 0.8, 0.22), (S(M, 'hammer_03', 1.0, 0.3), 0.8, 0.44), (gm(0.07, [(12, 96, '1:1 5:1 1+:4')], 0.6), 0.7, 0.6))]
    j['talk'] = [gm(0.055, [(13, 84, t)], 0.15) for t in ('5+:1 3+:1 6+:1 5+:2', '3+:1 5+:1 5+:1 1++:2', '6+:1 5+:1 3+:1 5+:2')]
    j['talk2'] = [gm(0.07, [(70, 100, t)], 0.2) for t in ('1-:1 3b-:1 1-:2', '5--:1 1-:1 5b-:2')]
    return j


LEVEL = dict(tick=0.35, back=0.4, paper=0.5, lift=0.45, drop=0.6, talk=0.4, talk2=0.5, coin=0.55, hit=0.7, slash=0.6, arrow=0.5, cast=0.5, throw=0.45, deny=0.55, heal=0.55, zap=0.45, die=0.6)
def main():
    j = recipes(); sheet = []; idx = {}; at = 0
    for k, vs in j.items():
        idx[k] = []
        for x in vs:
            x = soft(norm(fade(trim(x, -50), 0.001, 0.04), LEVEL.get(k, 0.85))); idx[k].append([round(at / SR, 4), round(len(x) / SR, 4)]); sheet += [x, np.zeros(int(0.06 * SR))]; at += len(x) + int(0.06 * SR)
    os.makedirs(f'{HERE}/../../public/assets/audio', exist_ok=True); save(f'{HERE}/../../public/assets/audio/sfx.ogg', np.concatenate(sheet), '80k')
    with open(f'{HERE}/../../src/data/sfx.gen.ts', 'w') as f: f.write('/** tools/audio/sfx.py가 만든 자리표. [시작 초, 길이 초] */\nexport const SFX: Record<string, [number, number][]> = {\n' + ''.join(f"  {k}: {str([list(v) for v in vs])},\n" for k, vs in idx.items()) + '};\n')
    print(len(idx), '가지,', sum(map(len, idx.values())), '개,', round(at / SR, 1), '초'); print({k: v[0][1] for k, v in idx.items()})
main()
