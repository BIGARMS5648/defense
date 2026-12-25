# 갑옷, 옷, 투구, 무기를 만드는 부품 창고. 좌표는 UAL T자세 (Z가 위, 앞은 -Y, 왼팔은 +X).
import math, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import human as H
UB, UI = H.UB, H.UI; NB = len(UB)
def wt(**k):
    w = np.zeros(NB)
    for n, v in k.items(): w[UI[n]] = v
    return w / w.sum()
def rot(ax, a):
    c, s = math.cos(a), math.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax], float)

class Kit:
    """한 캐릭터를 이루는 조각들의 묶음"""
    def __init__(s, V, seed=1):
        s.V, s.F, s.M, s.W, s.S, s.n = [], [], [], [], [], 0; s.uv = []; s.body = V; s.rng = random.Random(seed); s.hide = np.zeros(len(H.FV), bool); s._bvh = None; s.solid = []
        N = np.zeros_like(V); a = V[H.FV]; fn = np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1])
        for i in range(4): np.add.at(N, H.FV[:, i], fn)
        s.N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); s.fc = a.mean(1)
        s.dom = np.array([UB[i] for i in H.W0.argmax(1)])
    def add(s, V, F, mat, W, sway=0., uv=None, solid=True):
        V = np.asarray(V, float); W = np.asarray(W, float); W = np.tile(W, (len(V), 1)) if W.ndim == 1 else W
        o = s.n; s.V.append(V); s.W.append(W); s.S.append(np.full(len(V), sway) if np.isscalar(sway) else np.asarray(sway, float)); s.n += len(V)
        for i, f in enumerate(F): s.F.append(tuple(int(k) + o for k in f)); s.M.append(mat if isinstance(mat, str) else mat[i]); s.uv.append(None if uv is None else uv[i])
        if solid: s.solid.append((V, [tuple(map(int, f)) for f in F])); s._bvh = None
        return o
    # ── 몸 표면을 따라가는 것
    def bvh(s):
        if s._bvh is None:
            V, F, o = [s.body], [tuple(f) for f in H.FV.tolist()], len(s.body)
            for v, f in s.solid: V.append(v); F += [tuple(k + o for k in q) for q in f]; o += len(v)
            s._bvh = BVHTree.FromPolygons([Vector(v) for v in np.concatenate(V)], F)
        return s._bvh
    def skin(s, mat='skin', drop=None):
        """보이는 살만 남긴다. 옷이 덮은 면은 hide에 표시되어 있다."""
        keep = ~s.hide; f = H.FV[keep]; u = H.FU[keep]; ids, inv = np.unique(f, return_inverse=True); s.add(s.body[ids], inv.reshape(-1, 4), mat, H.W0[ids], uv=[H.UV[k] for k in u], solid=False)
    def shell(s, sel, off, mat, smooth=0, rim=.012, hide=True, shape=None, keep_body=False, top=None):
        """몸의 한 부분을 부풀려 옷이나 갑옷판을 만든다. sel(V)->bool, off는 숫자나 함수"""
        ok = sel(s.body); fk = ok[H.FV].all(1); f = H.FV[fk]
        if hide: s.hide |= ok[H.FV].all(1) if not keep_body else False
        ids, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 4); V = s.body[ids].copy(); n = len(V); E = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]])
        ek = np.sort(E, 1); key, cnt = np.unique(ek[:, 0] * n + ek[:, 1], return_counts=True); bd = E[np.isin(ek[:, 0] * n + ek[:, 1], key[cnt == 1])]; edge = np.zeros(n, bool); edge[bd.ravel()] = True
        for _ in range(smooth):
            A = np.zeros_like(V); c = np.zeros(n); np.add.at(A, E[:, 0], V[E[:, 1]]); np.add.at(A, E[:, 1], V[E[:, 0]]); np.add.at(c, E.ravel(), 1); m = ~edge; V[m] = V[m] * .4 + (A / c[:, None])[m] * .6
        N = np.zeros_like(V); a = V[f]; fn = np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]); [np.add.at(N, f[:, i], fn) for i in range(4)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        o = off(V) if callable(off) else np.full(n, off); V = V + N * o[:, None] + (N * 0 if smooth == 0 else N * .004 * min(smooth, 6) / 2)
        if shape is not None: V = shape(V, N)
        W = H.W0[ids]; F = [tuple(q) for q in f]
        if rim:
            bi = np.nonzero(edge)[0]; mp = {int(b): n + i for i, b in enumerate(bi)}; V = np.concatenate([V, V[bi] - N[bi] * rim]); W = np.concatenate([W, W[bi]]); F += [(int(q), int(p), mp[int(p)], mp[int(q)]) for p, q in bd]
        s.add(V, F, mat, W); return V
    def ring(s, c, nrm, width, off, mat, up=None, n=40, thick=.008, maxr=.6, w=None, arc=None, jitter=0., inner=True):
        """평면으로 자른 몸 둘레를 따라 띠를 두른다. 허리띠, 어깨끈, 팔 끈, 머리띠."""
        c = Vector(c); nrm = Vector(nrm).normalized(); a = nrm.orthogonal().normalized() if up is None else (Vector(up) - nrm * nrm.dot(Vector(up))).normalized(); b = nrm.cross(a); T = s.bvh(); P = []; ang = np.linspace(0, 2 * math.pi, n, endpoint=False) if arc is None else np.linspace(arc[0], arc[1], n)
        for t in ang:
            d = a * math.cos(t) + b * math.sin(t); row = []
            for k in (-.5, .5):
                o = c + nrm * width * k; h = T.ray_cast(o + d * maxr, -d, maxr); r = maxr - h[3] if h[0] is not None else .05; row.append(r)
            P.append((d, max(row)))
        V = []; W = []; cl = arc is None; m = len(ang); r = np.array([p[1] for p in P])
        for _ in range(2): r = (np.roll(r, 1) + r * 2 + np.roll(r, -1)) / 4 if cl else r
        for i, (d, _) in enumerate(P):
            rr = r[i] + off + (s.rng.random() - .5) * jitter
            for k, q in ((-.5, 0), (-.42, thick), (.42, thick), (.5, 0)): V.append(tuple(c + nrm * width * k + d * (rr + q)))
        V = np.array(V); F = []
        for i in range(m if cl else m - 1):
            j = (i + 1) % m
            for k in range(3): F.append((i * 4 + k, j * 4 + k, j * 4 + k + 1, i * 4 + k + 1))
        if w is None: W = s.near(V)
        else: W = w
        s.add(V, s.orient(V, F, np.array(c)), mat, W); return V
    def orient(s, V, F, c):
        f = F[0]; p = V[list(f)]; n = np.cross(p[1] - p[0], p[2] - p[0]); return F if n.dot(p.mean(0) - c) > 0 else [tuple(reversed(q)) for q in F]
    def near(s, V):
        """가장 가까운 몸 정점의 뼈 비중을 베낀다."""
        out = np.zeros((len(V), NB))
        for i in range(0, len(V), 256): d = ((V[i:i + 256, None] - s.body[None]) ** 2).sum(2); j = np.argpartition(d, 6, axis=1)[:, :6]; k = 1 / (np.take_along_axis(d, j, 1) + 1e-5); out[i:i + 256] = (H.W0[j] * k[..., None]).sum(1) / k.sum(1, keepdims=True)
        return out
    # ── 고리를 쌓아 만드는 것 (치마, 망토, 투구, 옷깃)
    def loft(s, rings, mat, W, n=32, cap=(False, False), folds=0., nf=9, sway=None, thick=0., arc=None, phase=0., mats=None):
        """rings: [(cx, cy, z, rx, ry)] 아래에서 위로. arc가 있으면 그 각도만큼만 (0도는 앞)"""
        A = np.linspace(0, 2 * math.pi, n, endpoint=False) if arc is None else np.linspace(math.radians(arc[0]), math.radians(arc[1]), n); m = len(rings); V = []; zz = [r[2] for r in rings]; z0, z1 = min(zz), max(zz)
        for r in rings:
            k = (z1 - r[2]) / max(1e-6, z1 - z0)
            for a in A: q = 1 + folds * k * (math.sin(a * nf + phase) * .6 + math.sin(a * (nf * 1.7) + 1.3 + phase) * .4); V.append((r[0] + math.sin(a) * r[3] * q, r[1] - math.cos(a) * r[4] * q, r[2] + (r[5] * math.cos(a) if len(r) > 5 else 0)))
        V = np.array(V); F = []; L = n if arc is None else n - 1; MM = []
        for i in range(m - 1):
            for j in range(L): k = (j + 1) % n; F.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j)); MM.append(mats[i] if mats else mat)
        if cap[0]: F.append(tuple(reversed(range(n)))); MM.append(MM[0])
        if cap[1]: F.append(tuple(range((m - 1) * n, m * n))); MM.append(MM[-1])
        if thick:
            c = np.array([[r[0], r[1], 0] for r in rings]).repeat(n, 0); d = V - c; d[:, 2] = 0; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); o = len(V); V = np.concatenate([V, V - d * thick]); F2 = [tuple(reversed([k + o for k in f])) for f in F[: (m - 1) * L]]; F += F2; MM += MM[: len(F2)]
            for i, up in ((0, 0), (m - 1, 1)):
                for j in range(L): k = (j + 1) % n; a, b = i * n + j, i * n + k; q = (a, b, b + o, a + o); F.append(q if up else tuple(reversed(q))); MM.append(MM[0] if not up else MM[(m - 2) * L])
            if arc is not None:
                for i in range(m - 1):
                    for j, up in ((0, 0), (n - 1, 1)): a, b = i * n + j, (i + 1) * n + j; q = (a, b, b + o, a + o); F.append(q if up else tuple(reversed(q))); MM.append(MM[i * L])
        w = W(V) if callable(W) else W; s.add(V, F, MM, w, sway=0 if sway is None else np.clip((z1 - V[:, 2]) / max(1e-6, z1 - z0), 0, 1) ** 1.5 * sway); return V
    def leg_w(s, V, soft=.07, knee=True):
        """다리를 따라 갈라지는 치마의 뼈 비중"""
        W = np.zeros((len(V), NB)); x, z = V[:, 0], V[:, 2]; t = np.clip((.98 - z) / .32, 0, 1) * .8; sd = np.clip(x / soft * .5 + .5, 0, 1); c = np.clip((.56 - z) / .2, 0, 1) * .55 * (1 if knee else 0)
        W[:, UI['pelvis']] = 1 - t; W[:, UI['thigh_l']] = t * sd * (1 - c); W[:, UI['thigh_r']] = t * (1 - sd) * (1 - c); W[:, UI['calf_l']] = t * sd * c; W[:, UI['calf_r']] = t * (1 - sd) * c; return W
    # ── 뼈대를 따라 놓는 것
    def tube(s, a, b, r, mat, W, n=14, up=(0, 0, 1), flat=1., cap=True, bend=None):
        """a에서 b까지 굵기 목록 r을 따라 가는 관. 뿔, 자루, 팔 보호대"""
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; u = np.array(up, float); u = u - d * u.dot(d)
        if np.linalg.norm(u) < 1e-3: u = np.array([1., 0, 0]) - d * d[0]
        u /= np.linalg.norm(u); v = np.cross(d, u); V = []; m = len(r)
        for i, q in enumerate(r):
            t, rr = (q if isinstance(q, (tuple, list)) else (i / (m - 1), q)); c = a + d * L * t + (np.array(bend, float) * (t * t) if bend is not None else 0)
            for j in range(n): an = 2 * math.pi * j / n; V.append(c + (u * math.cos(an) + v * math.sin(an) * flat) * rr)
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]
        if cap: F += [tuple(reversed(range(n))), tuple(range((m - 1) * n, m * n))]
        V = np.array(V); s.add(V, F, mat, W(V) if callable(W) else W); return V
    def ball(s, c, r, mat, W, n=14, m=8, R=None, lo=-90, hi=90, solid=True, fn=None):
        r = np.array(r if hasattr(r, '__len__') else (r, r, r), float); V = []; P = np.radians(np.linspace(lo, hi, m))
        for p in P:
            for j in range(n): a = 2 * math.pi * j / n; V.append(np.array([math.cos(p) * math.cos(a), math.cos(p) * math.sin(a), math.sin(p)]))
        V = np.array(V); V = V * r if fn is None else fn(V) * r; V = V @ (np.eye(3) if R is None else R).T + np.array(c, float); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]; s.add(V, F, mat, W, solid=solid); return V
    def box(s, c, d, mat, W, R=None, bev=.18, taper=1.):
        """모서리를 깎은 상자"""
        d = np.array(d, float) / 2; b = min(d) * bev * 2; V = []; F = []
        for z, k in ((-d[2], b), (-d[2] + b, 0), (d[2] - b, 0), (d[2], b)):
            t = 1 if z < 0 else taper; x, y = (d[0] * t - k), (d[1] * t - k); q = b * .8
            for p in ((-x + q, -y), (x - q, -y), (x, -y + q), (x, y - q), (x - q, y), (-x + q, y), (-x, y - q), (-x, -y + q)): V.append((*p, z))
        for i in range(3): F += [(i * 8 + j, i * 8 + (j + 1) % 8, i * 8 + 8 + (j + 1) % 8, i * 8 + 8 + j) for j in range(8)]
        F += [tuple(reversed(range(8))), tuple(range(24, 32))]; V = np.array(V) @ (np.eye(3) if R is None else R).T + np.array(c, float); s.add(V, F, mat, W(V) if callable(W) else W); return V
    def plate(s, poly, t, mat, W, M=None, edge=.35):
        """납작한 도형을 양쪽으로 날이 서게 부풀린다. 칼날, 도끼날, 방패. poly는 (x, z)"""
        p = np.array(poly, float); n = len(p); c = p.mean(0); nxt = np.roll(p, -1, 0); prv = np.roll(p, 1, 0); tn = nxt - prv; nm = np.stack([-tn[:, 1], tn[:, 0]], 1); nm /= np.maximum(np.linalg.norm(nm, axis=1, keepdims=True), 1e-9); ar = np.sum(p[:, 0] * nxt[:, 1] - nxt[:, 0] * p[:, 1]); nm *= np.sign(ar)
        inn = p + nm * edge * min(np.ptp(p[:, 0]), np.ptp(p[:, 1])) * .5; V = np.concatenate([np.c_[p[:, 0], np.zeros(n), p[:, 1]], np.c_[inn[:, 0], np.full(n, -t / 2), inn[:, 1]], np.c_[inn[:, 0], np.full(n, t / 2), inn[:, 1]]]); F = []
        for i in range(n): j = (i + 1) % n; F += [(i, j, n + j, n + i), (j, i, 2 * n + i, 2 * n + j)]
        F += [tuple(range(n, 2 * n)), tuple(reversed(range(2 * n, 3 * n)))]
        if ar < 0: F = [tuple(reversed(f)) for f in F]
        if M is not None: V = V @ np.array(M[0]).T + np.array(M[1])
        s.add(V, F, mat, W); return V
    def tufts(s, pts, dirs, ln, wd, mat, W, spread=.35):
        """털 뭉치. 모피 깃과 갈기"""
        V, F, w = [], [], []; R = s.rng
        for i, (p, d) in enumerate(zip(pts, dirs)):
            p, d = np.array(p, float), np.array(d, float) + np.array([R.uniform(-spread, spread) for _ in range(3)]); d /= np.linalg.norm(d); u = np.cross(d, [R.random() - .5, R.random() - .5, R.random() - .5]); u /= np.linalg.norm(u); v = np.cross(d, u); l = ln * R.uniform(.7, 1.25); b = wd * R.uniform(.7, 1.2); o = len(V)
            V += [p + u * b, p - u * b * .5 + v * b * .87, p - u * b * .5 - v * b * .87, p + d * l * .55 + u * b * .45, p + d * l * .55 - u * b * .22 + v * b * .4, p + d * l * .55 - u * b * .22 - v * b * .4, p + d * l + np.array([0, 0, -l * .22])]
            F += [(o, o + 1, o + 4, o + 3), (o + 1, o + 2, o + 5, o + 4), (o + 2, o, o + 3, o + 5), (o + 3, o + 4, o + 6), (o + 4, o + 5, o + 6), (o + 5, o + 3, o + 6)]
        V = np.array(V); s.add(V, F, mat, s.near(V) if W is None else W, solid=False)
