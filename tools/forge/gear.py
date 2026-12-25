# 부품 창고(parts.Kit)로 만드는 장비들. 캐릭터는 이 함수들의 조합이다.
import math
import numpy as np
import human as H
from parts import Kit, wt, rot, UI, NB
HC = np.array([0, -.012, 1.665]); HR = np.array([.093, .122, .128])
HEAD = wt(Head=1); NECK = wt(neck_01=.6, spine_03=.4); CH = wt(spine_03=1); PEL = wt(pelvis=1)
def sd(s): return 1 if s == 'l' else -1
z_in = lambda a, b: (lambda V: (V[:, 2] >= a) & (V[:, 2] <= b))
def dom(k, *names): m = np.array([any(d.startswith(n) for n in names) for d in k.dom]); return lambda V: m
def both(*f): return lambda V: np.logical_and.reduce([g(V) for g in f])
def mir(f):
    for s in 'lr': f(s)
# ───────── 옷
def tunic(k, mat='cloth1', off=.012, sleeve=.45, lo=.86):
    k.shell(both(z_in(lo, 1.5), lambda V: np.abs(V[:, 0]) < sleeve), lambda V: off + .006 * np.sin(V[:, 2] * 60 + V[:, 0] * 25), mat, smooth=3)
def sleeves(k, mat='cloth1', off=.01, a=.18, b=.76): k.shell(lambda V: (np.abs(V[:, 0]) > a) & (np.abs(V[:, 0]) < b) & (V[:, 2] > 1.3), lambda V: off + .005 * np.sin(np.abs(V[:, 0]) * 70), mat, smooth=2)
def pants(k, mat='cloth2', off=.01, lo=.2): k.shell(both(z_in(lo, 1.0), lambda V: np.abs(V[:, 0]) < .3), lambda V: off + .006 * np.sin(V[:, 2] * 55), mat, smooth=2)
def boots(k, mat='leather', hi=.42, off=.014, cuff=True):
    k.shell(z_in(.07, hi), lambda V: off + .004 * np.sin(V[:, 2] * 80), mat, smooth=2); k.hide |= k.body[H.FV][:, :, 2].max(1) < .1
    for s in 'lr': shoe(k, s, mat)
    if cuff: mir(lambda s: legring(k, s, hi - .02, .05, mat, off + .008))
def shoe(k, s, mat, z=1., toe=0.):
    """신발 몸통. 발목에서 앞코까지 단면을 이어 만든다."""
    q = sd(s); V = []; F = []; n = 14; R = [(.115, .0, .02), (.1, .036, .05), (.06, .046, .085), (.0, .05, .1), (-.05, .05, .078), (-.1, .053, .058), (-.15, .046, .044), (-.185 - toe, .02, .03 + toe * .3)]
    for i, (y, w, h) in enumerate(R):
        for j in range(n): a = 2 * math.pi * j / n; V.append((q * (.108 + max(0, -y) * .1) + math.sin(a) * w, y, max(0.004, h * .5 + math.cos(a) * h * .55 * z)))
    m = len(R); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]; F += [tuple(reversed(range(n))), tuple(range((m - 1) * n, m * n))]; V = np.array(V); t = np.clip((-.09 - V[:, 1]) / .05, 0, 1)[:, None]; W = wt(**{f'foot_{s}': 1}) * (1 - t) + wt(**{f'ball_{s}': 1}) * t
    k.add(V, F, mat, W); k.box((q * .117, -.03, .008), (.104, .29, .02), 'sole', W[:1].repeat(32, 0) * 0 + wt(**{f'foot_{s}': .75, f'ball_{s}': .25}))
def legring(k, s, z, w, mat, off=.012, thick=.008): x = sd(s) * .092; k.ring((x, .02, z), (0, 0, 1), w, off, mat, n=22, thick=thick, maxr=.125 if z < .6 else .16, w=wt(**{f'calf_{s}' if z < .53 else f'thigh_{s}': 1}))
def gloves(k, mat='leather', off=.006, a=.72): k.shell(lambda V: np.abs(V[:, 0]) > a, off, mat, smooth=0)
def armring(k, s, x, w, mat, off=.01, thick=.008): k.ring((sd(s) * x, .068, 1.438), (1, 0, 0), w, off, mat, n=18, thick=thick, maxr=.12, w=wt(**{f'upperarm_{s}' if x < .46 else f'lowerarm_{s}': 1}))
def torso_ring(k, z, w, mat, off=.004, thick=.01, tilt=0., n=44, wts=None): return k.ring((0, .0, z), (math.sin(tilt), 0, math.cos(tilt)), w, off, mat, n=n, thick=thick, maxr=.34, w=wts)
def belt(k, mat='leather', z=1.0, w=.055, buckle='brass', pouch=1, off=.012):
    V = torso_ring(k, z, w, mat, off, wts=PEL); y = V[:, 1].min()
    if buckle: k.box((0, y - .004, z), (.07, .02, w * 1.25), buckle, PEL); k.box((0, y - .012, z), (.036, .016, w * .7), 'void', PEL)
    for i in range(pouch): sx = [1, -1, 1][i]; k.box((sx * (.15 - .02 * i), -.07 + .05 * i, z - .045), (.07, .06, .085), 'leather2', PEL, R=rot('z', sx * .9)); k.box((sx * (.15 - .02 * i), -.07 + .05 * i, z - .012), (.078, .068, .03), mat, PEL, R=rot('z', sx * .9))
def baldric(k, mat='leather', w=.045, side=1, z=1.24, off=.012):
    k.ring((0, .0, z), (side * .62, 0, .78), w, off, mat, n=44, thick=.009, maxr=.4)
def skirt(k, mat='cloth1', top=.99, hem=.52, flare=1.35, folds=.09, nf=9, arc=None, rx=.18, ry=.165, sway=.5, cy=-.02, thick=0.):
    n = 7; R = [(0, cy, top - (top - hem) * (1 - i / (n - 1)), rx * (1 + (flare - 1) * (1 - i / (n - 1)) ** .8), ry * (1 + (flare - 1) * (1 - i / (n - 1)) ** .8)) for i in range(n)]
    k.loft(R, mat, k.leg_w, n=48 if arc is None else 16, folds=folds, nf=nf, arc=arc, sway=sway, thick=thick, phase=k.rng.random() * 6)
def tabard(k, mat='cloth1', top=1.0, hem=.45, w=26, back=True, trim=None, flare=1.25):
    for a in ((-w, w),) + (((180 - w, 180 + w),) if back else ()): skirt(k, mat, top, hem, flare, .05, 7, arc=a, rx=.185, ry=.18, thick=.006); 
    if trim:
        for a in ((-w - .5, w + .5),) + (((179.5 - w, 180.5 + w),) if back else ()): skirt(k, trim, hem + .035, hem - .004, 1.012, .0, 7, arc=a, rx=.185 * flare * 1.01, ry=.18 * flare * 1.02, thick=.01)
def robe(k, mat='cloth1', trim=None, hem=.06, flare=1.75):
    if not k.hide.any(): boots(k, 'leather2', .3, cuff=False)
    skirt(k, mat, 1.06, hem, flare, .1, 11, rx=.17, ry=.155, sway=.35)
    if trim: skirt(k, trim, hem + .05, hem - .005, 1.02, .0, 11, rx=.17 * flare * 1.05, ry=.155 * flare * 1.05, sway=.35)
def wide_sleeves(k, mat='cloth1', r=.12, trim=None):
    def f(s):
        q = sd(s); k.tube((q * .2, .066, 1.44), (q * .74, .066, 1.425), [(0, .075), (.3, .07), (.6, .085), (1, r)], mat, lambda V: np.array([(lambda t: wt(**{f'upperarm_{s}': 1 - t, f'lowerarm_{s}': t + 1e-6}))(min(1, max(0, (abs(v[0]) - .4) / .13))) for v in V]), n=20, cap=False, flat=1.0, bend=(0, 0, -.045))
        if trim: k.tube((q * .725, .066, 1.38), (q * .75, .066, 1.378), [r * .99, r * 1.03], trim, wt(**{f'lowerarm_{s}': 1}), n=20, cap=False)
    mir(f)
def cape(k, mat='cloth2', hem=.28, w=78, flare=1.9, fold=.1, ragged=0., y0=.02, sway=1., rx=.215):
    R = []; n = 11
    for i in range(n): t = i / (n - 1); z = hem + (1.475 - hem) * t; f = 1 + (flare - 1) * (1 - t) ** .9; R.append((0, y0 + .02 * (1 - t), z, rx * min(f, 1.35) * (1 if t < .93 else .8), .16 * f * (1 if t < .93 else .72)))
    o = len(k.V); V = k.loft(R, mat, lambda V: cape_w(V), n=26, folds=fold, nf=9, arc=(180 - w, 180 + w), sway=sway, phase=k.rng.random() * 6, thick=.008)
    if ragged: i = V[:, 2] < hem + .12; k.V[o][i, 2] += ragged * np.abs(np.sin(V[i, 0] * 61 + V[i, 1] * 37)) * np.clip((hem + .12 - V[i, 2]) / .12, 0, 1)
def cape_w(V):
    W = np.zeros((len(V), NB)); t = np.clip((1.42 - V[:, 2]) / .45, 0, 1); q = np.clip((.95 - V[:, 2]) / .5, 0, 1) * .35; sdx = np.clip(V[:, 0] * 4 + .5, 0, 1); W[:, UI['spine_03']] = 1 - t; W[:, UI['spine_01']] = t * (1 - t) ; W[:, UI['pelvis']] = t * t * (1 - q); W[:, UI['thigh_l']] = t * t * q * sdx; W[:, UI['thigh_r']] = t * t * q * (1 - sdx); return W / W.sum(1, keepdims=True)
def cowl(k, mat='cloth2', lo=1.36, r=1.12, top=1.545): k.loft([(0, .035, lo, .25 * r, .165 * r), (0, .035, lo + .05, .235 * r, .165 * r), (0, .025, lo + .105, .17 * r, .14 * r), (0, .012, top - .02, .105 * r, .115 * r), (0, .005, top + .02, .1 * r, .118 * r)], mat, lambda V: np.where((V[:, 2] > 1.5)[:, None], NECK, CH), n=36, folds=.05, nf=7, sway=0)
def scarf(k, mat='cloth3', tail=True):
    for i, (z, q) in enumerate(((1.495, 1.12), (1.53, 1.0))): k.loft([(0, -.002, z - .03, .105 * q, .12 * q), (0, -.004, z - .01, .125 * q, .142 * q), (0, -.004, z + .012, .122 * q, .138 * q), (0, -.002, z + .032, .1 * q, .114 * q)], mat, NECK, n=26, folds=.05, nf=5)
    if tail: V = k.loft([(.09, -.015, 1.02, .04, .15), (.085, -.02, 1.2, .045, .15), (.07, -.02, 1.4, .045, .14), (.05, -.01, 1.5, .04, .13)], mat, CH, n=8, arc=(-30, 30), thick=.01, sway=.7, folds=.05)
# ───────── 판금
def cuirass(k, mat='steel', off=.026, lo=1.0, keel=.02, trim=None, back=True, sleeve=.17, belly=None):
    def shp(V, N): f = np.clip(-N[:, 1], 0, 1) * np.exp(-(V[:, 0] / .05) ** 2); V = V.copy(); V[:, 1] -= keel * f * np.clip((V[:, 2] - lo) / .15, 0, 1); return V
    k.shell(both(z_in(lo, 1.475), lambda V: np.abs(V[:, 0]) < sleeve + .4 * np.clip(1.36 - V[:, 2], 0, .1)), off, mat, smooth=7, shape=shp, rim=.02)
    if belly: k.shell(both(z_in(lo - .05, 1.2), lambda V: np.abs(V[:, 0]) < .3), off - .008, belly, smooth=5)
    if trim: torso_ring(k, lo + .012, .028, trim, .001, .008, wts=wt(spine_01=1))
def gorget(k, mat='steel', trim=None, hi=1.56): k.loft([(0, .02, 1.435, .165, .15), (0, .015, 1.47, .14, .142), (0, .004, 1.505, .108, .124), (0, 0, hi, .112, .13)], mat, NECK, n=32, thick=.008); trim and k.loft([(0, 0, hi - .006, .115, .133), (0, 0, hi + .012, .116, .134)], trim, NECK, n=32, thick=.01)
def fauld(k, mat='steel', n=3, z=1.0, trim=None, step=.052, flare=1.09):
    for i in range(n): a = z - i * step; q = flare ** i; k.loft([(0, -.02, a - step * 1.25, .196 * q * flare, .18 * q * flare), (0, -.02, a, .188 * q, .172 * q)], mat, lambda V: k.leg_w(V) * .5 + PEL * .5, n=36, thick=.007); trim and k.loft([(0, -.02, a - step * 1.3, .198 * q * flare, .182 * q * flare), (0, -.02, a - step * 1.05, .197 * q * flare, .181 * q * flare)], trim, lambda V: k.leg_w(V) * .5 + PEL * .5, n=36, thick=.009)
def tassets(k, mat='steel', z=.95, trim=None, ln=.24, w=.13):
    for s in 'lr':
        for a in (28, 78): skirt(k, mat, z, z - ln, 1.13, 0, arc=((a - 24) * sd(s), (a + 24) * sd(s)) if s == 'l' else (-(a + 24), -(a - 24)), rx=.205, ry=.19, thick=.01, sway=0); 
def pauldron(k, s, mat='steel', n=3, size=1., trim=None, spike=0, up=.0, flare=1.0, spmat='bone'):
    q = sd(s); c = np.array([q * .195, .055, 1.44 + up]); W0 = wt(**{f'upperarm_{s}': .55, f'clavicle_{s}': .45})
    for i in range(n):
        t = i / max(1, n - 1); r0, r1 = (.118 + .006 * i) * size, (.112 + .012 * i * flare) * size; x0, x1 = -.055 + i * .055, .025 + i * .058; m = 5; V = []; F = []; an = np.radians(np.linspace(-118, 118, 17))
        for j in range(m):
            u = j / (m - 1); x = (x0 + (x1 - x0) * u) * size; r = (r0 + (r1 - r0) * u) * (math.sqrt(max(.05, 1 - (max(0, .55 - u) * 1.35) ** 2)) if i == 0 else 1)
            for a in an: V.append(c + np.array([q * x, math.sin(a) * r * .98, math.cos(a) * r * (1 - .1 * abs(math.sin(a)))]))
        L = len(an); F = [(j * L + i2, j * L + i2 + 1, (j + 1) * L + i2 + 1, (j + 1) * L + i2) for j in range(m - 1) for i2 in range(L - 1)]; F = F if q > 0 else [tuple(reversed(f)) for f in F]
        V = np.array(V); inn = V - (V - (c + np.array([0, 0, -.02]))) * .06; o = len(V); G = [tuple(reversed([x + o for x in f])) for f in F]; e = [(m - 1) * L + i2 for i2 in range(L)]; G += [((e[a], e[a + 1], e[a + 1] + o, e[a] + o) if q > 0 else (e[a + 1], e[a], e[a] + o, e[a + 1] + o)) for a in range(L - 1)]
        k.add(np.concatenate([V, inn]), F + G, mat, W0 if i < 2 else wt(**{f'upperarm_{s}': 1}))
        if trim:
            rr = r1 * 1.015; Vt = []
            for x in (x1 * size - .012, x1 * size + .006):
                for a in an: Vt.append(c + np.array([q * x, math.sin(a) * rr * .98, math.cos(a) * rr * (1 - .1 * abs(math.sin(a)))]))
            Ft = [(j, j + 1, L + j + 1, L + j) for j in range(L - 1)]; Ft = Ft if q > 0 else [tuple(reversed(f)) for f in Ft]; k.add(np.array(Vt), Ft + [tuple(reversed(f)) for f in Ft], trim, W0 if i < 2 else wt(**{f'upperarm_{s}': 1}))
    for i in range(spike): a = math.radians((-38, 5, 48)[i % 3]); d = np.array([q * .45, math.sin(a), math.cos(a)]); d /= np.linalg.norm(d); p = c + np.array([q * .03, math.sin(a) * .105 * size, math.cos(a) * .105 * size]); k.tube(p, p + d * .15 * size, [.024, .018, .009, .001], spmat, W0, n=8)
def vambrace(k, mat='steel', trim=None, flare=1.25):
    def f(s): q = sd(s); W = wt(**{f'lowerarm_{s}': 1}); k.tube((q * .49, .068, 1.44), (q * .735, .066, 1.438), [(0, .062 * flare), (.12, .06), (.5, .056), (1, .046)], mat, W, n=16, cap=False); trim and [k.tube((q * x, .067, 1.44), (q * (x + .018), .067, 1.44), [r, r], trim, W, n=16, cap=False) for x, r in ((.488, .064 * flare), (.72, .05))]; k.ball((q * .468, .1, 1.44), (.05, .045, .055), mat, W, n=10, m=6)
    mir(f)
def rerebrace(k, mat='steel'): mir(lambda s: k.tube((sd(s) * .29, .066, 1.44), (sd(s) * .44, .068, 1.44), [.072, .07, .064], mat, wt(**{f'upperarm_{s}': 1}), n=14, cap=False))
def gauntlet(k, mat='steel'):
    gloves(k, 'leather'); mir(lambda s: (k.tube((sd(s) * .72, .066, 1.44), (sd(s) * .77, .066, 1.44), [.062, .044], mat, wt(**{f'hand_{s}': 1}), n=14, cap=False), k.box((sd(s) * .805, .068, 1.462), (.09, .098, .022), mat, wt(**{f'hand_{s}': 1}))))
def greaves(k, mat='steel', trim=None, knee=True, thigh=True):
    def f(s):
        x = sd(s) * .092; C, T = wt(**{f'calf_{s}': 1}), wt(**{f'thigh_{s}': 1}); k.tube((x * 1.25, .022, .1), (x, .012, .5), [(0, .062), (.25, .066), (.62, .083), (1, .078)], mat, C, n=16, cap=False)
        if knee: k.ball((x, -.055, .53), (.066, .05, .072), mat, wt(**{f'calf_{s}': .5, f'thigh_{s}': .5}), n=12, m=8); k.tube((x + sd(s) * .05, .0, .53), (x + sd(s) * .1, .02, .55), [.045, .012], mat, wt(**{f'calf_{s}': .5, f'thigh_{s}': .5}), n=8)
        if thigh: k.tube((x, .0, .58), (x * 1.12, -.01, .86), [(0, .092), (.5, .104), (1, .114)], mat, T, n=18, cap=False)
        if trim: k.tube((x, .012, .47), (x, .012, .49), [.086, .086], trim, C, n=16, cap=False)
    mir(f); mir(lambda s: (k.box((sd(s) * .118, -.055, .055), (.105, .2, .06), mat, wt(**{f'foot_{s}': .8, f'ball_{s}': .2}), bev=.3), k.box((sd(s) * .118, -.135, .036), (.095, .09, .045), mat, wt(**{f'ball_{s}': 1}), bev=.35)))
# ───────── 머리
def dome(k, mat, z0, z1, rx, ry, W=HEAD, n=40, m=14, prof=None, cut=None, thick=.008, cy=-.012, shape=None):
    """투구 껍데기. prof(t)는 높이별 굵기, cut(a, t)은 뚫린 자리 (a: 앞이 0도, t: 아래 0 위 1)"""
    prof = prof or (lambda t: math.sqrt(max(0, 1 - max(0, (t - .35) / .65) ** 2.2))); V = []; F = []
    for i in range(m):
        t = i / (m - 1); r = max(.02, prof(t))
        for j in range(n): a = 2 * math.pi * j / n; p = np.array([math.sin(a) * rx * r, cy - math.cos(a) * ry * r, z0 + (z1 - z0) * t]); V.append(shape(p, a, t) if shape else p)
    for i in range(m - 1):
        for j in range(n):
            a = math.degrees(2 * math.pi * (j + .5) / n); a = a - 360 if a > 180 else a
            if cut and cut(a, (i + .5) / (m - 1)): continue
            F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    F.append(tuple((m - 1) * n + j for j in range(n))); V = np.array(V); o = len(V); c = np.array([0, cy, (z0 + z1) / 2]); inn = V - (V - c) / np.linalg.norm(V - c, axis=1, keepdims=True) * thick
    E = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): E[(a, b)] = 1
    R = [(b, a, a + o, b + o) for a, b in E if (b, a) not in E]; k.add(np.concatenate([V, inn]), F + [tuple(reversed([x + o for x in f])) for f in F] + R, mat, W); return V
def shell_open(k, mat, z0, z1, rx, ry, half, prof, n=40, m=20, thick=.014, cy=-.012, shape=None, W=HEAD):
    V = []; 
    for i in range(m):
        t = i / (m - 1); r = max(.02, prof(t)); h = math.radians(half(t))
        for j in range(n): a = h + (2 * math.pi - 2 * h) * j / (n - 1); p = np.array([math.sin(a) * rx * r, cy - math.cos(a) * ry * r, z0 + (z1 - z0) * t]); V.append(shape(p, a, t) if shape else p)
    V = np.array(V); F = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(m - 1) for j in range(n - 1)]; c = np.array([0, cy, (z0 + z1) / 2]); inn = V - (V - c) / np.linalg.norm(V - c, axis=1, keepdims=True) * thick; o = len(V)
    E = [(i * n, (i + 1) * n) for i in range(m - 1)] + [((i + 1) * n + n - 1, i * n + n - 1) for i in range(m - 1)] + [(j + 1, j) for j in range(n - 1)]; k.add(np.concatenate([V, inn]), F + [tuple(reversed([x + o for x in f])) for f in F] + [(a, b, b + o, a + o) for a, b in E] + [tuple((m - 1) * n + j for j in range(n))], mat, W)
def hollow(k): k.hide |= (k.body[H.FV][:, :, 2].min(1) > 1.535); k.ball(HC + [0, .004, -.012], (.082, .106, .12), 'void', HEAD, n=16, m=10)
def slit(k, z=1.672, w=.15, h=.012, y=-.142, mat='void', bend=.03):
    for i in range(6): a = (i - 2.5) / 6 * w; k.box((a, y + (a / w * 2) ** 2 * bend, z), (w / 6 * 1.15, .016, h), mat, HEAD)
def eyes(k, mat='glow', z=1.675, x=.032, y=-.118, r=.009): mir(lambda s: k.ball((sd(s) * x, y, z), (r * 1.5, r * .8, r), mat, HEAD, n=8, m=6))
def greathelm(k, mat='steel', trim='brass', horn=0, crown=False, flat=.55):
    hollow(k); dome(k, mat, 1.525, 1.815, .115, .14, prof=lambda t: 1 - .05 * t if t < .72 else (1 - .036) * (1 - (t - .72) / .28 * (1 - flat)), m=12); slit(k, y=-.146)
    if trim: k.box((0, -.15, 1.64), (.02, .018, .2), trim, HEAD); k.box((0, -.146, 1.688), (.15, .012, .012), trim, HEAD)
    for i in range(6): k.box(((-.045 if i % 2 else .045), -.142, 1.63 - i // 2 * .022), (.018, .01, .008), 'void', HEAD)
    horn and horns(k, 'bone', horn); crown and crownring(k, trim or 'gold', 1.76, .112)
def barbute(k, mat='steel', trim=None, plume=None, face=True):
    if not face: hollow(k)
    dome(k, mat, 1.535, 1.815, .11, .14, cut=lambda a, t: (abs(a) < 13 and t < .62) or (abs(a) < 42 and .4 < t < .56), m=17, n=44, shape=lambda p, a, t: p + [0, -.012 * math.cos(a) * (1 - t), 0]); trim and k.box((0, -.142, 1.755), (.022, .02, .07), trim, HEAD); plume and crest(k, plume)
def sallet(k, mat='steel', face=True): dome(k, mat, 1.6, 1.81, .112, .145, m=12, cut=lambda a, t: abs(a) < 62 and t < .28, shape=lambda p, a, t: p + [0, max(0, -math.cos(a)) * .05 * (1 - t) ** 2, -max(0, -math.cos(a)) * .03 * (1 - t)])
def kettle(k, mat='steel', brim=.075): dome(k, mat, 1.685, 1.82, .112, .138, m=9, prof=lambda t: math.sqrt(max(0, 1 - t ** 2.4))); k.loft([(0, -.012, 1.672, .112 + brim, .138 + brim, .008), (0, -.012, 1.69, .11, .137)], mat, HEAD, n=36, thick=.006)
def hounskull(k, mat='steel', trim=None):
    hollow(k); dome(k, mat, 1.535, 1.825, .112, .14, prof=lambda t: 1 if t < .4 else math.sqrt(max(0, 1 - ((t - .4) / .6) ** 1.8)), m=14); k.tube((0, -.105, 1.665), (0, -.245, 1.625), [(0, .085), (.45, .062), (.85, .024), (1, .008)], mat, HEAD, n=16, flat=.95); mir(lambda s: k.box((sd(s) * .045, -.152, 1.695), (.052, .02, .012), 'void', HEAD, R=rot('z', -sd(s) * .5))); mir(lambda s: k.ball((sd(s) * .112, -.02, 1.69), (.012, .022, .022), trim or mat, HEAD, n=10, m=6))
def crest(k, mat='cloth3', h=.09): 
    for i in range(12): a = math.radians(-35 + i * 15); c = HC + np.array([0, -math.cos(a) * .0 + math.sin(a - .6) * .15, math.cos(a - .6) * .15]); d = np.array([0, math.sin(a - .6), math.cos(a - .6)]); k.tufts([c + [x, 0, 0] for x in (-.01, 0, .01)], [d] * 3, h, .016, mat, HEAD, spread=.12)
def horns(k, mat='bone', size=1, curl=.12, up=.5, out=.12): mir(lambda s: k.tube((sd(s) * .09, -.01, 1.74), (sd(s) * (.09 + out * size), -.02, 1.74 + .1 * size * up * 2), [(0, .032 * size ** .5), (.3, .027 * size ** .5), (.65, .017), (1, .002)], mat, HEAD, n=10, bend=(-sd(s) * .02 * size, -.05 * size, curl * size)))
def antlers(k, mat='bone', size=1.): 
    def f(s): q = sd(s); a = np.array([q * .06, 0, 1.77]); b = a + np.array([q * .17, .04, .24]) * size; k.tube(a, b, [.017, .014, .01, .004], mat, HEAD, n=7, bend=(q * .05, 0, .05)); [k.tube(a + (b - a) * t + [q * .05 * t * t, 0, .05 * t * t], a + (b - a) * t + np.array(d) * size, [.011, .007, .002], mat, HEAD, n=6) for t, d in ((.35, (q * .02, -.12, .1)), (.6, (q * .14, -.05, .08)), (.8, (-q * .02, -.08, .13)))]
    mir(f)
def crownring(k, mat='gold', z=1.735, r=.104, n=9, h=.06):
    k.loft([(0, -.012, z - .012, r, r * 1.22), (0, -.012, z + .018, r * 1.03, r * 1.25)], mat, HEAD, n=36, thick=.007)
    for i in range(n): a = 2 * math.pi * i / n; d = np.array([math.sin(a), -math.cos(a) * 1.22, 0]); p = np.array([0, -.012, z + .012]) + d * r * 1.02; k.tube(p, p + np.array([d[0] * .02, d[1] * .02, h * (1.35 if i == 0 else 1 if i % 2 == 0 else .65)]), [.012, .008, .002], mat, HEAD, n=6)
def hood(k, mat='cloth2', peak=.06, dark=False, cowled=True, r=1.0, lean=0.):
    if dark: hollow(k)
    else: k.hide |= (k.body[H.FV][:, :, 1].min(1) > .02) & (k.body[H.FV][:, :, 2].min(1) > 1.56)
    def shp(p, a, t): q = max(0, -math.cos(a)); f = max(0, math.cos(a)); return p + np.array([0, q * peak * t * t * 1.6 - f * .012, -q * .02 * t + f * .012 * (t > .55)])
    shell_open(k, mat, 1.5, 1.84, .12 * r, .146 * r, lambda t: 46 * math.sqrt(max(0, 1 - ((t - .42) / .47) ** 2)) + (14 if t < .25 else 0) + .5, lambda t: (.95 + .05 * math.sin(t * 3.14)) if t < .5 else math.sqrt(max(0, 1 - ((t - .5) / .5) ** 2.3)), shape=shp); cowled and cowl(k, mat)
def hat(k, mat='leather', brim=.15, h=.15, cone=.6, band='cloth3', droop=.02): k.loft([(0, -.012, 1.715 - droop, .1 + brim, .13 + brim, .012), (0, -.012, 1.722, .11 + brim * .5, .135 + brim * .5, .005), (0, -.012, 1.728, .1, .128)], mat, HEAD, n=40, thick=.006); dome(k, mat, 1.722, 1.722 + h, .101, .13, m=9, prof=lambda t: 1 - (1 - cone) * t if t < .85 else (1 - (1 - cone) * .85) * (1 - (t - .85) * 2.2)); band and k.loft([(0, -.012, 1.73, .104, .133), (0, -.012, 1.758, .101, .13)], band, HEAD, n=36)
def beak(k, mat='leather'): 
    k.shell(both(z_in(1.565, 1.74), lambda V: V[:, 1] < -.03), .009, mat, smooth=2); k.tube((0, -.115, 1.64), (0, -.29, 1.575), [(0, .046), (.3, .037), (.7, .02), (1, .003)], mat, HEAD, n=14, bend=(0, 0, -.03)); mir(lambda s: (k.tube((sd(s) * .034, -.12, 1.685), (sd(s) * .037, -.142, 1.687), [.023, .023], 'brass', HEAD, n=14), k.tube((sd(s) * .035, -.14, 1.686), (sd(s) * .037, -.147, 1.687), [.017, .015], 'glass', HEAD, n=12)))
def facemask(k, mat='steel', lo=1.56, hi=1.76, cuts=True, off=.012, eye='void'):
    k.shell(both(z_in(lo, hi), lambda V: V[:, 1] < -.045), off, mat, smooth=6, keep_body=True); cuts and mir(lambda s: k.box((sd(s) * .033, -.137, 1.686), (.034, .02, .011), eye, HEAD, R=rot('y', sd(s) * .22)))
def skullmask(k, mat='bone'): facemask(k, mat, cuts=False, off=.014); mir(lambda s: k.ball((sd(s) * .033, -.134, 1.685), (.02, .012, .018), 'void', HEAD, n=12, m=6)); k.ball((0, -.146, 1.655), (.01, .01, .014), 'void', HEAD, n=8, m=5); [k.box((x * .011, -.143 + abs(x) * .003, 1.618), (.008, .01, .022), 'void' if x % 2 else mat, HEAD) for x in range(-3, 4)]
def blindfold(k, mat='cloth3', z=1.688): k.ring((0, -.012, z), (0, .05, 1), .042, .003, mat, n=30, thick=.005, maxr=.2, w=HEAD); k.tufts([(0, .125, z)] * 2, [(.3, .5, -1), (-.3, .5, -1)], .2, .014, mat, HEAD, spread=.1)
def halo(k, mat='gold', r=.17, y=.13, z=1.76, spikes=16): 
    n = 40; V = []; 
    for i in range(n): a = 2 * math.pi * i / n; [V.append((math.sin(a) * q, y + dy, z + math.cos(a) * q)) for q, dy in ((r, 0), (r + .014, .006), (r + .014, -.006))]
    k.add(np.array(V), [(i * 3 + p, i * 3 + (p + 1) % 3, ((i + 1) % n) * 3 + (p + 1) % 3, ((i + 1) % n) * 3 + p) for i in range(n) for p in range(3)], mat, HEAD); [k.tube((math.sin(a) * r, y, z + math.cos(a) * r), (math.sin(a) * (r + l), y, z + math.cos(a) * (r + l)), [.008, .001], mat, HEAD, n=5) for a, l in ((2 * math.pi * i / spikes, .07 if i % 2 else .035) for i in range(spikes))]
def hair(k, name='short02', mat='hair'):
    meta, A = H.pack(f'{H.SRC}/mh/proxies/hair_{name}.pack'); r = A['refs'].reshape(-1, 3); w = A['weights'].reshape(-1, 3); V = (k.body[r] * w[..., None]).sum(1); o = A['offsets'].reshape(-1, 3); V = V + np.stack([o[:, 0], -o[:, 2], o[:, 1]], 1) * .1; sz = A['faceSizes'].astype(int); st = np.r_[0, np.cumsum(sz)[:-1]]; F = [tuple(A['faceVerts'][a:a + n]) for a, n in zip(st, sz)]; U = A['uvs'].reshape(-1, 2); k.add(V, F, mat, np.where((V[:, 2] < 1.5)[:, None], CH, HEAD), uv=[U[A['faceUVs'][a:a + n]] for a, n in zip(st, sz)], solid=False, sway=np.clip((1.5 - V[:, 2]) * 2, 0, .5))
def beard(k, mat='hair', ln=.08, full=1.):
    m = both(z_in(1.555, 1.63 + .015 * full), lambda V: V[:, 1] < -.02)(k.body) & (np.abs(k.body[:, 0]) < .09); i = np.nonzero(m & ~((np.abs(k.body[:, 0]) < .028) & (k.body[:, 2] > 1.606) & (k.body[:, 2] < 1.63)))[0]; i = i[i < 13380][::7]; k.tufts(k.body[i], [k.N[j] * .45 + np.array([0, -.15, -1]) for j in i], ln, .013, mat, HEAD, spread=.18)
def mane(k, mat='fur', n=70, ln=.13, z=1.45, front=True, rx=.2, ry=.15, wd=.026):
    P, D = [], []
    for i in range(n * 2):
        a = k.rng.uniform(-math.pi, math.pi)
        if not front and abs(a) < 1.: continue
        t = k.rng.random(); q = .62 + .45 * t; P.append((math.sin(a) * rx * q, .03 - math.cos(a) * ry * q, z + .06 - .07 * t)); D.append((math.sin(a) * .8, -math.cos(a) * .8, -.45 - .3 * t))
    k.tufts(P, D, ln, wd, mat, None, .3)
def beasthead(k, mat='fur', skull='bone'):
    """짐승 머리 가죽을 투구처럼 뒤집어쓴다."""
    k.ball((0, .0, 1.765), (.112, .145, .07), mat, HEAD, n=18, m=8, lo=-30); k.tube((0, -.09, 1.785), (0, -.235, 1.745), [(0, .075), (.4, .05), (.85, .036), (1, .02)], mat, HEAD, n=14, flat=1.15); k.ball((0, -.238, 1.752), (.018, .014, .014), 'void', HEAD, n=8, m=6); mir(lambda s: (k.tube((sd(s) * .07, .0, 1.82), (sd(s) * .1, .02, 1.92), [.034, .022, .002], mat, HEAD, n=7, flat=.5), k.ball((sd(s) * .05, -.13, 1.806), (.011, .008, .008), 'glow', HEAD, n=8, m=6), [k.tube((sd(s) * .03, -.14 - i * .035, 1.725), (sd(s) * .03, -.145 - i * .035, 1.69), [.008, .001], skull, HEAD, n=5) for i in range(3)])); k.tufts([(math.sin(a) * .1, .04 + math.cos(a) * .1, 1.74 - .06 * t) for a in np.linspace(-1.9, 1.9, 13) for t in (0, 1, 2)], [(math.sin(a) * .5, math.cos(a) * .6, -.7) for a in np.linspace(-1.9, 1.9, 13) for t in (0, 1, 2)], .11, .024, mat, HEAD, .3)
# ───────── 무기. 칼끝이 +Z, 날이 +X인 자리에서 만들어 손에 쥐여 준다.
def grip(s): q = sd(s); return (np.array([[q, 0, 0], [0, 0, -1], [0, q, 0]]).astype(float), np.array([q * .83, .062, 1.405]))
class Held:
    def __init__(s, k, hand='r', bone=None, M=None): s.k, s.W = k, wt(**{bone or f'hand_{hand}': 1}); s.R, s.t = M or grip(hand)
    def _m(s, p): return np.asarray(p, float) @ s.R.T + s.t
    def plate(s, poly, t, mat, y=0., edge=.35, off=(0, 0, 0)): return s.k.plate(poly, t, mat, s.W, M=(s.R, s.t + s.R @ (np.array([0, y, 0.]) + off)), edge=edge)
    def tube(s, a, b, r, mat, n=10, **o): b2 = o.pop('bend', None); return s.k.tube(s._m(a), s._m(b), r, mat, s.W, n=n, up=tuple(s.R[:, 0]), bend=None if b2 is None else s.R @ np.array(b2, float), **o)
    def box(s, c, d, mat, R=None, **o): return s.k.box(s._m(c), d, mat, s.W, R=s.R @ (np.eye(3) if R is None else R), **o)
    def ball(s, c, r, mat, **o): return s.k.ball(s._m(c), r, mat, s.W, R=s.R, **o)
def blade(L, w, tip=.18, wv=0., base=.0, flare=0.): 
    n = 9; R = [(w * (1 + flare * (i / n) ** 2) + (wv * math.sin(i * 2.2)), base + (L - tip) * i / n) for i in range(n + 1)]; return R + [(0, base + L)] + [(-x, z) for x, z in reversed(R)]
def sword(k, h='r', L=.82, w=.027, mat='steel', guard='brass', wrap='leather', wv=0., glow=None, gw=.12, grip_l=.12, flare=0., pommel=True):
    s = Held(k, h); s.plate(blade(L, w, wv=wv, base=.1, flare=flare), .012, mat, edge=.5); s.box((0, 0, .092), (gw * 2, .03, .022), guard); s.tube((0, 0, -grip_l * .5), (0, 0, .085), [.014, .016, .014], wrap); pommel and s.ball((0, 0, -grip_l * .5 - .012), .022, guard, n=10, m=6); glow and s.box((0, 0, .1 + L * .42), (.012, .015, L * .68), glow); return s
def greatsword(k, h='r', L=1.25, w=.045, **o): return sword(k, h, L=L, w=w, gw=.15, grip_l=.3, **o)
def dagger(k, h='r', L=.32, w=.02, mat='steel', guard='dark', curve=0.): return sword(k, h, L=L, w=w, mat=mat, guard=guard, gw=.045, grip_l=.1)
def scimitar(k, h='r', L=.75, mat='steel', guard='brass'):
    s = Held(k, h); n = 10; c = lambda t: .16 * t * t - .02; s.plate([(c(i / n) * -1 + .03 * (1 + .5 * i / n), .1 + L * i / n) for i in range(n)] + [(-c(1), .1 + L * 1.03)] + [(c(i / n) * -1 - .022, .1 + L * i / n) for i in reversed(range(n))], .011, mat, edge=.45); s.box((0, 0, .092), (.15, .03, .02), guard); s.tube((0, 0, -.06), (0, 0, .085), [.014, .016, .014], 'leather'); s.ball((0, 0, -.07), .02, guard, n=8, m=6)
def axehead(s, z, sz, mat, both_=False, spike=True, beard_=.0):
    for q in ((1, -1) if both_ else (1,)): s.plate([(q * .015, z - .045 * sz), (q * .07 * sz, z - .07 * sz), (q * .15 * sz, z - (.15 + beard_) * sz), (q * .185 * sz, z - .06 * sz), (q * .195 * sz, z + .02 * sz), (q * .18 * sz, z + .1 * sz), (q * .145 * sz, z + .16 * sz), (q * .07 * sz, z + .06 * sz), (q * .015, z + .045 * sz)], .022 * sz, mat, edge=.3)
    if spike and not both_: s.tube((-.01, 0, z), (-.13 * sz, 0, z + .01), [.022, .013, .002], mat, n=6)
    s.box((0, 0, z), (.052, .05, .12 * sz), 'dark')
def axe(k, h='r', L=.62, sz=.95, mat='steel', two=False): s = Held(k, h); s.tube((0, 0, -.14), (0, 0, L), [.015, .016, .015], 'wood'); axehead(s, L - .06, sz, mat, two); s.tube((0, 0, -.05), (0, 0, .07), [.019, .019], 'leather'); return s
def greataxe(k, h='r', L=1.05, sz=1.5, mat='steel', two=True): s = Held(k, h); s.tube((0, 0, -.42), (0, 0, L), [.018, .019, .018], 'wood'); axehead(s, L - .14, sz, mat, two); s.tube((0, 0, L), (0, 0, L + .13), [.02, .002], mat, n=6); s.tube((0, 0, -.44), (0, 0, -.4), [.024, .024], 'dark'); return s
def mace(k, h='r', L=.62, mat='steel', spikes=True): 
    s = Held(k, h); s.tube((0, 0, -.12), (0, 0, L), [.015, .016, .016], 'dark'); s.ball((0, 0, L), .05, mat, n=12, m=8)
    for i in range(8): a = i * math.pi / 4; s.plate([(.03, L - .07), (.1, L - .02), (.1, L + .03), (.03, L + .07)], .016, mat) if False else s.tube((math.cos(a) * .04, math.sin(a) * .04, L), (math.cos(a) * .1, math.sin(a) * .1, L + .01), [.02, .002] if spikes else [.022, .02], mat, n=6)
    s.tube((0, 0, L + .04), (0, 0, L + .11), [.02, .002], mat, n=6); s.tube((0, 0, -.05), (0, 0, .07), [.019, .019], 'leather')
def flail(k, h='r', mat='steel'):
    s = Held(k, h); s.tube((0, 0, -.12), (0, 0, .42), [.016, .017, .016], 'wood'); [s.ball((.012 * (i % 2), 0, .44 + i * .035), (.014, .008, .02) if i % 2 else (.008, .014, .02), 'dark', n=6, m=5) for i in range(7)]; c = np.array([0, 0, .74]); s.ball(c, .062, mat, n=12, m=8); [s.tube(c + np.array(d) * .05, c + np.array(d) * .115, [.018, .001], mat, n=5) for d in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (.6, .6, -.5), (-.6, .6, -.5), (.6, -.6, -.5), (-.6, -.6, -.5)]]
def hammer(k, h='r', L=.95, sz=1., mat='steel', trim='brass'): s = Held(k, h); s.tube((0, 0, -.35), (0, 0, L), [.018, .02, .018], 'wood'); s.box((0, 0, L), (.3 * sz, .15 * sz, .15 * sz), mat, bev=.22); mir(lambda q: s.box((sd(q) * .13 * sz, 0, L), (.03, .17 * sz, .17 * sz), trim)); s.tube((0, 0, L + .06), (0, 0, L + .18), [.02, .002], mat, n=6); s.tube((0, 0, -.1), (0, 0, .1), [.022, .022], 'leather')
def spear(k, h='r', L=1.25, mat='steel', flag=None, w=.035, back=.75): s = Held(k, h); s.tube((0, 0, -back), (0, 0, L), [.014, .015, .014], 'wood'); s.plate([(.012, L - .02), (w, L + .08), (w * .6, L + .17), (0, L + .28), (-w * .6, L + .17), (-w, L + .08), (-.012, L - .02)], .018, mat, edge=.6); s.tube((0, 0, L - .07), (0, 0, L + .01), [.02, .016], 'dark'); return s
def halberd(k, h='r', L=1.2, mat='steel'): s = spear(k, h, L, mat, w=.028); axehead(s, L - .06, 1.05, mat); return s
def scythe(k, h='r', L=1.1, mat='steel', sz=1.): s = Held(k, h); s.tube((0, 0, -.7), (0, 0, L), [.016, .018, .016], 'wood', bend=(-.05, 0, 0)); n = 9; pts = [(.02 + .62 * sz * (i / n), L - .02 + .1 * sz * math.sin(i / n * 2.6) - .22 * sz * (i / n) ** 2) for i in range(n + 1)]; inn = [(x * .97, z - .085 * sz * (1 - (i / n) ** 2) - .004) for i, (x, z) in enumerate(pts)]; s.plate([(x - .05, z) for x, z in pts] + [(x - .05, z) for x, z in reversed(inn[:-1])], .014, mat, edge=.25); s.box((-.05, 0, L - .04), (.06, .05, .09), 'dark'); return s
def staff(k, h='r', L=1.05, mat='wood', head='gem', gem='glow', back=.72):
    s = Held(k, h); s.tube((0, 0, -back), (0, 0, L), [.017, .015, .017], mat); z = L
    if head == 'gem': [s.tube((math.cos(a) * .014, math.sin(a) * .014, z - .03), (math.cos(a) * .03, math.sin(a) * .03, z + .17), [.014, .011, .003], mat, n=6, bend=(math.cos(a) * -.02, math.sin(a) * -.02, 0)) for a in (0, 1.57, 3.14, 4.71)]; s.ball((0, 0, z + .08), (.034, .034, .055), gem, n=8, m=6)
    if head == 'skull': s.ball((0, 0, z + .07), (.055, .066, .065), 'bone', n=14, m=9); s.box((0, -.03, z + .02), (.06, .06, .05), 'bone'); mir(lambda q: s.ball((sd(q) * .022, -.056, z + .075), (.015, .012, .015), gem, n=8, m=6)); mir(lambda q: s.tube((sd(q) * .045, 0, z + .1), (sd(q) * .13, 0, z + .2), [.018, .012, .001], 'bone', n=7, bend=(-sd(q) * .05, 0, .04)))
    if head == 'ring': [s.tube((math.sin(a) * .1, 0, z + .1 + math.cos(a) * .1), (math.sin(a + .35) * .1, 0, z + .1 + math.cos(a + .35) * .1), [.013, .013], 'brass', n=6) for a in np.arange(0, 6.28, .349)]; s.ball((0, 0, z + .1), .035, gem, n=8, m=6)
    if head == 'crook': [s.tube((-.09 + math.cos(a) * .09, 0, z + math.sin(a) * .11), (-.09 + math.cos(a + .4) * .09, 0, z + math.sin(a + .4) * .11), [.016, .015], mat, n=6) for a in np.arange(0, 3.8, .39)]; s.ball((-.09, 0, z - .02), .026, gem, n=8, m=6)
    if head == 'fire': s.tube((0, 0, z), (0, 0, z + .1), [.03, .06, .065], 'dark', n=8, cap=False); [s.tube((math.cos(a) * .02, math.sin(a) * .02, z + .05), (math.cos(a) * .03, math.sin(a) * .03, z + .2 + .05 * (i % 3)), [.03, .024, .002], gem, n=5) for i, a in enumerate(np.arange(0, 6.2, 1.05))]
    return s
def bow(k, h='l', L=.72, mat='wood', w=.02, horn=False):
    s = Held(k, h); n = 9
    for q in (1, -1):
        P = [np.array([.03 + .1 * math.sin(i / n * 2.4) - .2 * (i / n) ** 2, 0, q * L * i / n * (1 - .04 * i / n)]) for i in range(n + 1)]
        for i in range(n): s.tube(P[i], P[i + 1], [w * (1 - .6 * i / n), w * (1 - .6 * (i + 1) / n)], mat, n=7)
        if q > 0: top = P[-1]
        else: bot = P[-1]
    s.tube(bot, top, [.0025, .0025], 'cloth3', n=4); s.tube((.03, 0, -.06), (.03, 0, .06), [w * 1.3, w * 1.3], 'leather', n=8)
def crossbow(k, h='r', mat='wood', lim='steel', sz=1.):
    q = sd(h); s = Held(k, h, M=(np.array([[0, -1, 0], [0, 0, 1], [-1, 0, 0]], float).T @ np.eye(3), grip(h)[1])); s.R = np.array([[0, 0, q], [1, 0, 0], [0, q, 0]], float) if False else np.stack([np.array([0, 1., 0]), np.array([0, 0, q * 1.]), np.array([q * 1., 0, 0])], 1)
    s.box((0, .03, .12), (.045, .05, .62 * sz), mat); s.tube((0, .03, .4 * sz), (.3 * sz, .03, .3 * sz), [.02, .015, .008], lim, n=8, bend=(0, 0, -.05)); s.tube((0, .03, .4 * sz), (-.3 * sz, .03, .3 * sz), [.02, .015, .008], lim, n=8, bend=(0, 0, -.05)); s.tube((-.3 * sz, .03, .25 * sz), (0, .045, .05), [.003, .003], 'cloth3', n=4); s.tube((.3 * sz, .03, .25 * sz), (0, .045, .05), [.003, .003], 'cloth3', n=4); s.tube((0, .062, .0), (0, .062, .44 * sz), [.007, .007], 'wood', n=6); s.tube((0, .062, .44 * sz), (0, .062, .5 * sz), [.014, .001], 'steel', n=6)
def quiver(k, mat='leather', n=7, fl='cloth3'): k.tube((-.1, .19, 1.08), (.12, .19, 1.47), [.05, .055, .058], mat, CH, n=12); k.tube((.105, .19, 1.45), (.125, .19, 1.485), [.062, .062], 'brass', CH, n=12); [k.tube((.11 + math.cos(i * 2.4) * .028, .19 + math.sin(i * 2.4) * .028, 1.45), (.16 + math.cos(i * 2.4) * .035, .19 + math.sin(i * 2.4) * .035, 1.6 + .02 * (i % 3)), [.005, .005, .014, .012], ['wood', 'wood', fl][0] if False else fl, CH, n=5) for i in range(n)]
SH = lambda s='l': (np.array([[0, 0, -1.], [1, 0, 0], [0, 1, 0]]).T if False else np.stack([np.array([1., 0, 0]), np.array([0, 0, -1.]), np.array([0, -1., 0])], 1), np.array([.63, .15, 1.51]))
def shield(k, kind='heater', mat='steel', trim='dark', boss='steel', emblem=None, sz=1.):
    R, t = SH(); s = Held(k, 'l', bone='lowerarm_l', M=(R, t)); 
    P = {'heater': [(-.24, .3), (-.12, .325), (0, .33), (.12, .325), (.24, .3), (.245, .1), (.21, -.1), (.12, -.29), (0, -.4), (-.12, -.29), (-.21, -.1), (-.245, .1)], 'kite': [(-.2, .36), (-.1, .43), (0, .45), (.1, .43), (.2, .36), (.22, .18), (.17, -.1), (.09, -.36), (0, -.55), (-.09, -.36), (-.17, -.1), (-.22, .18)], 'tower': [(-.27, .5), (0, .54), (.27, .5), (.28, 0), (.27, -.5), (0, -.53), (-.27, -.5), (-.28, 0)], 'round': [(math.cos(a) * .3, math.sin(a) * .3) for a in np.linspace(0, 2 * math.pi, 24, endpoint=False)], 'small': [(math.cos(a) * .19, math.sin(a) * .19) for a in np.linspace(0, 2 * math.pi, 18, endpoint=False)]}[kind]; P = [(x * sz, z * sz) for x, z in P]; n = len(P)
    def bow_(x, r=.55): return x * x / r
    def layer(q, y0, y1, m):
        V = [(x * q, y0 + bow_(x * q), z * q) for x, z in P] + [(0, y0 - .012, .0)]; V2 = [(x, y1 + (y - y0), z) for x, y, z in V]; F = [(i, (i + 1) % n, n) for i in range(n)]; F2 = [((i + 1) % n + n + 1, i + n + 1, 2 * n + 1) for i in range(n)]; E = [((i + 1) % n, i, i + n + 1, (i + 1) % n + n + 1) for i in range(n)]; VV = s._m(np.array(V + V2)); f = F + F2 + E; p = VV[list(f[0])]; 
        if np.cross(p[1] - p[0], p[2] - p[0]).dot(R[:, 1]) > 0: f = [tuple(reversed(a)) for a in f]
        k.add(VV, f, m, s.W)
    layer(1., -.012, .014, trim); layer(.9, -.024, .0, mat); boss and s.ball((0, -.03, 0), (.055 * sz, .035, .055 * sz), boss, n=14, m=8)
    if emblem == 'cross': s.box((0, -.036, .02), (.04, .012, .5 * sz), trim); s.box((0, -.03, .08), (.34 * sz, .012, .04), trim)
    if emblem == 'spikes': [s.tube((x * sz, -.02, z * sz), (x * sz, -.14, z * sz), [.024, .001], 'steel', n=6) for x, z in ((0, .2), (.12, .08), (-.12, .08), (0, -.2), (.1, -.08), (-.1, -.08))]
    if emblem == 'skull': s.ball((0, -.045, .06), (.075, .04, .085), 'bone', n=14, m=9); s.box((0, -.05, -.03), (.08, .04, .06), 'bone'); mir(lambda q: s.ball((sd(q) * .03, -.078, .06), (.02, .014, .022), 'void', n=8, m=6))
def orb(k, h='l', mat='glow', r=.05): s = Held(k, h); s.ball((.05, .1, 0), r, mat, n=14, m=9)
def tome(k, h='l', mat='leather', page='bone'): s = Held(k, h); s.box((.02, .07, 0), (.2, .05, .26), mat); s.box((.028, .07, 0), (.2, .036, .245), page); s.box((.02, .042, 0), (.05, .012, .05), 'brass')
def lantern(k, h='l', gl='glow'): s = Held(k, h); [s.tube((x, 0, -.1), (x, 0, -.27), [.006, .006], 'dark', n=5) for x in ()]; s.box((0, 0, 0), (.02, .02, .02), 'dark'); c = grip(h)[1]; W = wt(**{f'hand_{h}': 1}); q = sd(h); k.tube(c + [0, 0, 0], c + [q * .16, 0, 0], [.004, .004], 'dark', W, n=5); k.tube(c + [q * .16, 0, 0], c + [q * .19, 0, 0], [.02, .055], 'dark', W, n=8); k.tube(c + [q * .19, 0, 0], c + [q * .3, 0, 0], [.04, .045, .04], gl, W, n=8); k.tube(c + [q * .3, 0, 0], c + [q * .325, 0, 0], [.055, .055], 'dark', W, n=8); [k.tube(c + [q * .19, math.cos(a) * .046, math.sin(a) * .046], c + [q * .3, math.cos(a) * .046, math.sin(a) * .046], [.005, .005], 'dark', W, n=4) for a in (0, 1.57, 3.14, 4.71)]
def bomb(k, h='r', mat='dark'): s = Held(k, h); s.ball((.03, 0, .06), .068, mat, n=14, m=9); s.tube((.03, 0, .12), (.03, 0, .15), [.02, .02], 'brass', n=8); s.tube((.03, 0, .15), (.05, 0, .2), [.005, .004], 'cloth3', n=4); s.ball((.055, 0, .205), .013, 'glow', n=6, m=5)
def banner(k, h='r', mat='cloth1', L=1.55, trim='brass', emblem='brass'): 
    s = Held(k, h); s.tube((0, 0, -.7), (0, 0, L), [.016, .016, .015], 'wood'); s.tube((-.3, 0, L - .08), (.3, 0, L - .08), [.011, .011], 'wood', n=6); s.ball((0, 0, L + .02), .03, trim, n=8, m=6); n, m = 9, 8; V = [((x / (n - 1) - .5) * .54, -.02 + .018 * math.sin(x * 1.3 + z * .7), L - .09 - z / (m - 1) * (.72 - .16 * abs(x / (n - 1) - .5) * -2 - .16)) for z in range(m) for x in range(n)]; V2 = [(x, y + .01, z) for x, y, z in V]; F = [(z * n + x, z * n + x + 1, (z + 1) * n + x + 1, (z + 1) * n + x) for z in range(m - 1) for x in range(n - 1)]; o = len(V); k.add(s._m(np.array(V + V2)), F + [tuple(reversed([i + o for i in f])) for f in F], mat, s.W, sway=[.4 * (z / (m - 1)) for z in range(m) for x in range(n)] * 2); s.box((0, -.03, L - .36), (.05, .012, .3), emblem); s.box((0, -.03, L - .3), (.2, .012, .045), emblem)
def spine_trophies(k, n=3): [k.ball((-.12 + i * .12, .2, 1.2 - .05 * (i % 2)), (.05, .055, .055), 'bone', CH, n=10, m=7) for i in range(n)]
def chains(k, z=1.2, mat='dark'): 
    for q in (1, -1): baldric(k, mat, .02, q, z, .02)
def skulls(k, n=3, z=.93): 
    for i in range(n): a = math.radians((-30, 30, 0, -70, 70)[i]); c = (math.sin(a) * .2, -.02 - math.cos(a) * .2, z); k.ball(c, (.032, .035, .036), 'bone', PEL, n=10, m=7); k.box((c[0] * 1.02, c[1] * 1.02, z - .03), (.034, .03, .025), 'bone', PEL)
def paper(k, n=4, mat='bone'): 
    for i in range(n): a = math.radians(-50 + i * 33 + k.rng.uniform(-6, 6)); z = 1.2 - .06 * (i % 2); s_ = (math.sin(a) * .2, -.0 - math.cos(a) * .185, z); k.box(s_, (.05, .008, .16), mat, CH, R=rot('z', a) @ rot('x', -.06)); k.ball((s_[0], s_[1] - .004, z + .07), .016, 'wax', CH, n=8, m=5)
