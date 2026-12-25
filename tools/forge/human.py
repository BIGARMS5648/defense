# 공용 인체: MakeHuman CC0 신체를 원하는 체형으로 만들고 Quaternius UAL 골격(CC0)의 T자세에 맞춘다.
# 그래서 모든 인간형이 같은 골격과 같은 동작을 그대로 함께 쓴다.
import struct, json, gzip, os, math
import numpy as np
SRC = os.environ.get('FORGE_SRC', '/home/user/assets-src')

def pack(path):
    b = open(path, 'rb').read()
    if b[:2] == b'\x1f\x8b': b = gzip.decompress(b)
    n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n
    T = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint8Array': 'u1', 'Uint16Array': '<u2'}
    return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], o + a['offset']) for a in h['arrays']}

META, B = pack(f'{SRC}/mh/base.pack'); TM, T = pack(f'{SRC}/mh/targets.pack'); TM = TM['targets']
BASE = B['positions'].reshape(-1, 3).astype(np.float64); BN = [b['name'] for b in META['bones']]
def target(name):
    """체형 변화량. 번호와 좌표 모두 앞 값과의 차이로 적혀 있다(16비트에서 돌아 넘어감)."""
    o, n, s = TM[name]
    def f(k): v = np.cumsum(T[k + 'lo'][o:o + n].astype(np.int64) | (T[k + 'hi'][o:o + n].astype(np.int64) << 8)) & 65535; return (v ^ 0x8000) - 0x8000
    return np.cumsum(T['idx'][o:o + n].astype(np.int64)), np.stack([f('x'), f('y'), f('z')], 1) * s

# UAL 골격의 관절 자리 (Z가 위, 앞은 -Y)
UAL = dict(pelvis=(0, .05, .917), spine_01=(0, .016, 1.051), spine_02=(0, 0, 1.174), spine_03=(0, .005, 1.315), neck_01=(0, .011, 1.488), Head=(0, -.005, 1.569),
           clavicle=(.019, -.071, 1.458), upperarm=(.192, .065, 1.441), lowerarm=(.466, .07, 1.441), hand=(.739, .065, 1.441), thigh=(.089, -.001, .932), calf=(.089, .001, .532), foot=(.089, .036, .104), ball=(.089, -.113, .015))
FING = {'1': 'thumb', '2': 'index', '3': 'middle', '4': 'ring', '5': 'pinky'}
def ual_bone(n):
    """MakeHuman 뼈 이름을 UAL 뼈로"""
    s = '_l' if n.endswith('.L') else '_r' if n.endswith('.R') else ''; k = n.split('.')[0]
    if k in ('root', 'spine05', 'pelvis'): return 'pelvis'
    if k == 'spine04': return 'spine_01'
    if k == 'spine03': return 'spine_02'
    if k in ('spine02', 'spine01', 'breast'): return 'spine_03'
    if k.startswith('neck'): return 'neck_01'
    if k in ('clavicle', 'shoulder01'): return 'clavicle' + s
    if k.startswith('upperarm'): return 'upperarm' + s
    if k.startswith('lowerarm'): return 'lowerarm' + s
    if k == 'wrist' or k.startswith('metacarpal'): return 'hand' + s
    if k.startswith('finger'): f, j = k[6:].split('-'); return f'{FING[f]}_0{j}{s}'
    if k.startswith('upperleg'): return 'thigh' + s
    if k.startswith('lowerleg'): return 'calf' + s
    if k == 'foot': return 'foot' + s
    if k.startswith('toe'): return 'ball' + s
    return 'Head'
UB = sorted({ual_bone(n) for n in BN}); UI = {n: i for i, n in enumerate(UB)}
def weights():
    W = np.zeros((len(BASE), len(UB))); vi = np.repeat(np.arange(len(BASE)), np.diff(B['wOff'].astype(np.int64)))
    m = np.array([UI[ual_bone(n)] for n in BN]); np.add.at(W, (vi, m[B['wBone'].astype(int)]), B['wVal']); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); return W
WF, UBF = weights(), UB
# 손가락 뼈는 자세를 미리 굽혀 두고 손 뼈 하나로 합친다. 그래서 골격이 22개로 줄어 모든 인간형이 한 동작 표를 함께 쓴다.
UB = [b for b in UBF if b.split('_')[0] not in FING.values()]; UI = {n: i for i, n in enumerate(UB)}; W0 = np.zeros((len(BASE), len(UB)))
for _i, _b in enumerate(UBF): W0[:, UI[_b if _b in UI else 'hand' + _b[-2:]]] += WF[:, _i]

def shape(sex='male', age='young', muscle=0., weight=0., extra=()):
    """muscle, weight: -1(적음) ~ 1(많음)"""
    V = BASE.copy()
    def add(n, k):
        if n in TM and k: i, d = target(n); V[i] += d * k
    add(f'macrodetails/caucasian-{sex}-{age}', 1)
    ms = [('averagemuscle', 1 - abs(muscle)), ('maxmuscle' if muscle > 0 else 'minmuscle', abs(muscle))]; ws = [('averageweight', 1 - abs(weight)), ('maxweight' if weight > 0 else 'minweight', abs(weight))]
    for m, a in ms:
        for w, b in ws: add(f'macrodetails/universal-{sex}-{age}-{m}-{w}', a * b)
        if sex == 'female':
            for w, b in ws: add(f'breast/female-{age}-{m}-{w}-averagecup-averagefirmness', a * b)
    for n, k in extra: add(n, k)
    return V
def joint(V, n): return V[META['joints'][n]].mean(0)

def conform(V):
    """MakeHuman 자세(팔이 비스듬함)를 UAL의 T자세 관절 자리로 옮긴다. 결과는 Z가 위, 미터 단위."""
    P = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); J = {k: P[i].mean(0) for k, i in META['joints'].items()}
    hip, sh, hd = J['upperleg01.L____head'], J['upperarm01.L____head'], J['head____head']; U = {k: np.array(v, float) for k, v in UAL.items()}
    s = (U['upperarm'][2] - U['thigh'][2]) / (sh[2] - hip[2]); zs = [hip[2] - 3, hip[2], sh[2], hd[2], hd[2] + 3]; hs = s * 1.0
    zt = [U['thigh'][2] - 3 * s, U['thigh'][2], U['upperarm'][2], U['Head'][2], U['Head'][2] + 3 * hs]
    z = np.interp(P[:, 2], zs, zt); shift = np.interp(P[:, 2], [hip[2], sh[2]], [U['thigh'][1] - hip[1] * s, U['upperarm'][1] - .035 - sh[1] * s])
    body = np.stack([P[:, 0] * s, P[:, 1] * s + shift, z], 1); out = np.zeros_like(P); used = np.zeros(len(P))
    chains = {'arm': (['upperarm01', 'lowerarm01', 'wrist'], ['upperarm', 'lowerarm', 'hand']), 'leg': (['upperleg01', 'lowerleg01', 'foot', 'toe1-1'], ['thigh', 'calf', 'foot', 'ball'])}
    for S, sg in (('L', 1), ('R', -1)):
        def frame(a, b, side):
            x = (b - a) / np.linalg.norm(b - a); y = side - x * side.dot(x); y /= np.linalg.norm(y); return np.stack([x, y, np.cross(x, y)], 1)
        fw = np.array([0, -1., 0]); M = {}
        for k, (mh, ua) in chains.items():
            mj = [J[f'{n}.{S}____head'] for n in mh]; uj = [U[n] * [sg, 1, 1] for n in ua]
            if k == 'arm': mj.append(J[f'finger3-1.{S}____head']); uj.append(uj[-1] + np.array([sg * np.linalg.norm(mj[3] - mj[2]) * s, 0, 0]))
            for i in range(len(mj) - 1):
                side = np.array([0, 0, 1.]) if k == 'leg' and i == 2 else fw
                A = frame(mj[i], mj[i + 1], side); C = frame(uj[i], uj[i + 1], side); L = np.linalg.norm(uj[i + 1] - uj[i]) / np.linalg.norm(mj[i + 1] - mj[i])
                M[ua[i]] = (mj[i], C @ np.diag([L, s, s]) @ A.T, uj[i])
            if k == 'leg': M['ball'] = (mj[-1], M['foot'][1], uj[-1])
        for ub in UB:
            if not ub.endswith('_l' if S == 'L' else '_r'): continue
            r = ub[:-2]; r = 'hand' if r[:-3] in FING.values() else r
            if r not in M: continue
            a, R, t = M[r]; w = W0[:, UI[ub]]; i = w > 0; out[i] += w[i, None] * ((P[i] - a) @ R.T + t); used += w
    return out + body * (1 - used)[:, None]
F = np.split(B['faceVerts'].astype(np.int64), len(B['faceVerts']) // 4); FV = B['faceVerts'].astype(np.int64).reshape(-1, 4); FU = B['faceUVs'].astype(np.int64).reshape(-1, 4); UV = B['uvs'].reshape(-1, 2)
def curl(P, side, kind='grip'):
    """T자세의 손을 쥐거나 편다. kind: grip(무기 쥠) open(살짝 폄) fist"""
    P = P.copy(); S = {'l': 'L', 'r': 'R'}[side]; sg = 1 if side == 'l' else -1; A = {'grip': (62, 78, 45), 'fist': (75, 85, 55), 'open': (14, 22, 18)}[kind]; J = lambda n: P[META['joints'][n]].mean(0)
    for f, nm in FING.items():
        js = [J(f'finger{f}-{i}.{S}____head') for i in (1, 2, 3)]; M = [np.eye(3), np.zeros(3)]
        for i in range(3):
            a = math.radians(A[i] * (.45 if f == '1' else 1)) * sg; ax = np.array([0, 1., 0]) if f != '1' else np.array([sg * .75, .25, -.6 * sg]) * 1.; ax = ax / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); aa = a if f != '1' else abs(a) * (1 if side == 'l' else -1); R = np.eye(3) + math.sin(aa) * K + (1 - math.cos(aa)) * K @ K
            p = M[0] @ js[i] + M[1]; R2 = R @ M[0]; M = [R2, p - R2 @ js[i]]; w = WF[:, UBF.index(f'{nm}_0{i + 1}_{side}')][:, None]
            if i == 0: base, acc = P.copy(), np.zeros_like(P); tot = np.zeros((len(P), 1))
            acc += w * (P @ M[0].T + M[1]); tot += w
        P = np.where(tot > 0, acc + base * (1 - tot), base)
    return P
BODY = 13380  # 이 번호 앞이 몸이고 뒤는 옷 만들기용 보조 면
