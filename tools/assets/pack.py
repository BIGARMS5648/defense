# 구운 모델을 색칠하고 하나의 파일로 묶는다: python3 -I pack.py <bake dir> <spec.json> <out dir>
import sys, json, os, io
import numpy as np
from PIL import Image
B, spec, out = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
os.makedirs(out, exist_ok=True)

def hsv(c):
    mx = c.max(1); mn = c.min(1); d = mx - mn; h = np.zeros(len(c)); m = d > 1e-6
    r, g, b = c.T
    i = m & (mx == r); h[i] = ((g - b)[i] / d[i]) % 6
    i = m & (mx == g) & (mx != r); h[i] = (b - r)[i] / d[i] + 2
    i = m & (mx == b) & (mx != r) & (mx != g); h[i] = (r - g)[i] / d[i] + 4
    return h / 6, np.where(mx > 0, d / np.maximum(mx, 1e-6), 0), mx

def rgb(h, s, v):
    h = (h % 1) * 6; i = np.floor(h).astype(int) % 6; f = h - np.floor(h)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    T = np.stack([np.stack(x, 1) for x in ((v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q))])
    return T[i, np.arange(len(h))]

GREEN, BLUE, PURPLE, CAPE = (.38, .52), (.52, .62), (.6, .8), (.88, 1.0)
def cloth(rng, to, s=1.0, v=1.0, smin=.22): return ('hue', rng, to, s, v, smin)
def metal(to, s, v): return ('grey', to, s, v)
BONE = ('bone',)
PAL = {
    'gatekeeper': [metal(.6, .14, 1.2), cloth(CAPE, .985, 1.1, 1.25)],
    'swordmaster': [metal(.61, .3, 1.15), cloth(CAPE, .6, 1.0, 1.35)],
    'arbalist': [cloth(GREEN, .98, .85, 1.7)],
    'chef': [cloth(BLUE, .12, .14, 1.9)],
    'axeman': [cloth(BLUE, .27, 1.0, 1.05)],
    'bandit_boss': [cloth(BLUE, .01, 1.3, 1.05), metal(.07, .22, .95)],
    'pickpocket': [cloth(GREEN, .77, .6, 1.5)],
    'bomber': [cloth(GREEN, .075, .9, 2.0)],
    'debt_knight': [metal(.72, .28, .72)],
    'gambler': [cloth(PURPLE, .975, 1.7, 1.45), cloth(CAPE, .12, 1.0, 1.5)],
    'pawnbroker': [cloth(GREEN, .13, .85, 2.0)],
    'loanshark': [cloth(PURPLE, .7, .35, .62), cloth(CAPE, .125, 1.1, 1.75)],
    'pyro': [cloth(PURPLE, .015, 1.95, 1.75), cloth(CAPE, .11, 1.1, 1.8)],
    'volt': [cloth(PURPLE, .14, 1.9, 2.0)],
    'rune': [metal(.48, .42, 1.2), cloth(CAPE, .47, 1.0, 1.35)],
    'tutor': [cloth(PURPLE, .37, 1.35, 1.35)],
    'hero': [metal(.11, .5, 1.5), cloth(CAPE, .11, .15, 2.0)],
    'bone_king': [BONE, metal(.78, .4, 1.0)],
    'king': [metal(.62, .1, 1.45), cloth(CAPE, .985, 1.1, 1.35)],
    'fortune': [cloth(PURPLE, .86, 1.5, 1.6), cloth(CAPE, .47, .9, 1.3)],
    'bone_guard': [BONE], 'bone_archer': [BONE],
    'bone_mage': [BONE, cloth(CAPE, .76, .9, 1.4)],
    'bone_blade': [BONE, cloth(CAPE, .02, 1.1, 1.3)],
}
TEX = {'chicken': [('all', None, 1.35, 1.25)], 'deer': [('all', .46, 1.0, 1.3)], 'ghost': [('all', None, 1.0, 1.15)], 'pig': [('all', .94, 1.15, 1.35)], 'penguin': [('grey', .61, .42, 1.25)], 'crab': [('all', .02, 1.0, 1.25)], 'demon': [('all', None, .95, 1.3)], 'tree': [('all', None, 1.0, 1.35)], 'cthulhu': [('all', None, .95, 1.3)], 'bat': [('all', .72, 1.5, 1.45)], 'greendemon': [('all', None, .95, 1.15)], 'alien': [('all', None, .85, 1.35)], 'drake': [('all', .09, 1.0, 1.2)]}

def recolor(c, ops):
    c = c.copy()
    for o in ops:
        h, s, v = hsv(c)
        if o[0] == 'hue':
            _, (a, b), to, sm, vm, smin = o; m = (h >= a) & (h <= b) & (s >= smin)
            c[m] = rgb(np.full(m.sum(), to), np.clip(s[m] * sm, 0, 1), np.clip(v[m] * vm, 0, 1))
        elif o[0] == 'grey':
            _, to, sa, vm = o; m = (s < .22) & (v > .16)
            c[m] = rgb(np.full(m.sum(), to), np.full(m.sum(), sa), np.clip(v[m] * vm, 0, 1))
        elif o[0] == 'bone':
            m = (h > .04) & (h < .14) & (v > .6) & (s < .52)
            c[m] = rgb(np.full(m.sum(), .11), s[m] * .42, np.clip(v[m] * 1.12, 0, 1))
        elif o[0] == 'all':
            _, to, sm, vm = o
            c = rgb(h if to is None else np.where(s > .12, to, h), np.clip(s * sm, 0, 1), np.clip(v * vm, 0, 1))
    return np.clip(c, 0, 1)

blob = io.BytesIO(); index = {}
def put(a):
    while blob.tell() % 4: blob.write(b'\0')
    o = blob.tell(); blob.write(a.tobytes()); return [o, int(a.size)]
def i8(n): return np.clip(np.round(np.c_[n, np.zeros(len(n))] * 127), -127, 127).astype(np.int8)

for name, s in spec.items():
    d = np.load(f'{B}/{name}.npz'); info = json.load(open(f'{B}/{name}.json'))
    P, N, SN, U, C, J, W, M = (d[k] for k in 'PNSUCJWM')
    stat = bool(s.get('static')); textured = bool(s.get('textured'))
    C = recolor(C, PAL.get(name, []))
    if not textured:
        h, sa, v = hsv(C); C = rgb(h, np.clip(sa * 1.12, 0, 1), np.clip(v * (1.12 if not stat else 1.1), 0, 1))
    w = np.round(W * 255).astype(int); w[:, 0] += 255 - w.sum(1)
    cols = [P.astype(np.float16), i8(N), i8(SN), np.c_[np.round(C * 255), np.full(len(C), 255)].astype(np.uint8)]
    if textured: cols.append(U.astype(np.float16))
    if not stat: cols += [J.astype(np.uint8), w.astype(np.uint8)]
    raw = np.concatenate([np.ascontiguousarray(c).view(np.uint8).reshape(len(P), -1) for c in cols], 1)
    _, first, inv = np.unique(raw, axis=0, return_index=True, return_inverse=True)
    order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); first = first[order]
    idx = rank[inv.reshape(-1)].astype(np.uint16 if len(first) < 65536 else np.uint32)
    e = dict(n=len(first), pos=put(np.c_[P[first], np.ones(len(first))].astype(np.float16)), nor=put(cols[1][first]), smo=put(cols[2][first]), col=put(cols[3][first]), idx=put(idx), i32=int(idx.dtype == np.uint32), size=[round(x, 3) for x in info['size']],
             min=[round(float(x), 3) for x in P.min(0)], max=[round(float(x), 3) for x in P.max(0)])
    if textured:
        e['uv'] = put(U[first].astype(np.float16)); im = Image.open(s['tex']).convert('RGB').resize((256, 256), Image.LANCZOS)
        a = np.asarray(im, dtype=np.float32).reshape(-1, 3) / 255
        a = recolor(a, [('all', None, 1.28, 1.42)] + TEX.get(name, [])); a = np.clip(np.power(a, .86), 0, 1)
        Image.fromarray((a.reshape(256, 256, 3) * 255).astype(np.uint8)).save(f'{out}/t_{name}.webp', quality=88); e['tex'] = f't_{name}.webp'
    if not stat:
        e['ji'] = put(J[first].astype(np.uint8)); e['jw'] = put(w[first].astype(np.uint8))
        f, b = M.shape[:2]; e['bones'] = b; e['frames'] = f; e['anim'] = put(M.reshape(f, b * 12).astype(np.float16)); e['clips'] = info['clips']
    index[name] = e
open(f'{out}/models.bin', 'wb').write(blob.getvalue())
json.dump(index, open(f'{out}/models.json', 'w'), separators=(',', ':'))
print('packed', len(index), 'models', round(blob.tell() / 1e6, 2), 'MB')
