# 전장 소품: blender -b --disable-autoexec -P props.py -- 출력폴더. 게임 축(x 오른쪽, y 위, z 앞)과 게임 단위로 바로 만든다.
import sys, os, math, random; sys.dont_write_bytecode = True
import numpy as np, bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
out = sys.argv[sys.argv.index('--') + 1]; os.makedirs(out, exist_ok=True); only = sys.argv[sys.argv.index('--') + 2].split(',') if len(sys.argv) > sys.argv.index('--') + 2 else None
MUD, DIRT, GRASS, BURN, COAST, COB, COBO, SNOW, CRACK, TRAIL, VOLC, SLATE, RUBB, WOOD, BARK, ROCK, NONE = range(17)
hx = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
STONE, STONE2, DARKST, WD, WD2, IRON, BONE, LEAF, CLOTH = '6d6a66', '585654', '3b3a3c', '5a4632', '41342a', '34363b', 'b3a68c', '2f3a26', '6b1f1c'
def nz(p, s=1., o=0): return noise.noise(Vector((p[0] * s + o, p[1] * s + 31.7, p[2] * s - 7.3)))
def rotm(ax, a):
    c, s = math.cos(a), math.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
class M:
    def __init__(s, seed=1): s.parts = []; s.r = random.Random(seed); s.sd = seed
    def add(s, V, F, col, lay=NONE, rough=.85, metal=0., glow=0., sway=0., ang=40, var=.12, top=None):
        V = np.asarray(V, float); T = []
        for f in F: T += [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)]
        c = hx(col) if isinstance(col, str) else np.asarray(col); C = np.tile(c, (len(V), 1)) if c.ndim == 1 else c.copy()
        if var: C *= np.array([1 + var * nz(v, 2.3, s.sd) * 1.4 + var * nz(v, 9, s.sd) for v in V])[:, None]
        s.parts.append((V, np.array(T), C, lay, rough, metal, glow, np.broadcast_to(np.asarray(sway, float), (len(V),)), ang)); return s
    def box(s, c, d, col, lay=NONE, R=None, jit=.0, bev=.06, seg=1, **k):
        # 모서리를 깎은 상자. jit로 돌처럼 울퉁불퉁하게
        d = np.array(d, float) / 2; b = min(bev, d.min() * .45); V, F, idx = [], [], {}
        def vid(p):
            key = tuple(np.round(p, 5)); 
            if key not in idx: idx[key] = len(V); V.append(p)
            return idx[key]
        g = [np.concatenate([[-d[a]], np.linspace(-d[a] + b, d[a] - b, seg + 1), [d[a]]]) for a in range(3)]
        for a in range(3):
            u, v = (a + 1) % 3, (a + 2) % 3
            for sg in (-1, 1):
                for i in range(seg + 2):
                    for j in range(seg + 2):
                        q = []
                        for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)):
                            p = np.zeros(3); p[u], p[v] = g[u][i + di], g[v][j + dj]; e = sum((abs(abs(p[w]) - d[w]) < 1e-9) for w in (u, v)); p[a] = sg * (d[a] - (b if e else 0))
                            q.append(vid(p))
                        q = q if sg > 0 else q[::-1]
                        if len(set(q)) == 4: F.append(q)
        V = np.array(V); c = np.array(c, float)
        if jit: V = V + np.array([[nz(v + c, 3.1, i * 17 + s.sd) for i in range(3)] for v in V]) * jit
        if R is not None: V = V @ np.asarray(R).T
        return s.add(V + c, F, col, lay, **k)
    def tube(s, pts, rad, col, lay=NONE, n=8, cap=True, jit=0., flat=1., sway=None, **k):
        pts = np.array(pts, float); rad = np.broadcast_to(np.asarray(rad, float), (len(pts),)); V, F, w = [], [], []; up = np.array([.13, .2, 1.])
        for i, p in enumerate(pts):
            t = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; t = t / (np.linalg.norm(t) + 1e-9); a = np.cross(t, up); a /= np.linalg.norm(a) + 1e-9; b = np.cross(t, a)
            for j in range(n): th = j * 2 * math.pi / n; q = p + (a * math.cos(th) + b * math.sin(th) * flat) * rad[i]; q = q + (np.array([nz(q, 5, 3 + z * 9 + s.sd) for z in range(3)]) * jit * rad[i] if jit else 0); V.append(q); w.append(0 if sway is None else sway[i])
        for i in range(len(pts) - 1):
            for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)[::-1])
        if cap: F += [tuple(range(n)), tuple(range((len(pts) - 1) * n, len(pts) * n))[::-1]]
        return s.add(V, F, col, lay, sway=np.array(w), **k)
    def lathe(s, prof, col, lay=NONE, n=14, c=(0, 0, 0), jit=0., **k):
        V, F = [], []
        for r, y in prof:
            for j in range(n): a = j * 2 * math.pi / n; p = np.array([r * math.cos(a), y, r * math.sin(a)]); V.append(p + c + (np.array([nz(p, 4, 5 + z * 7 + s.sd) for z in range(3)]) * jit if jit else 0))
        for i in range(len(prof) - 1):
            for j in range(n): F.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
        F += [tuple(range(n)), tuple(range((len(prof) - 1) * n, len(prof) * n))[::-1]]; return s.add(V, F, col, lay, **k)
    def rock(s, c, r, col=STONE2, lay=ROCK, sub=2, sq=(1, .75, 1), cuts=9, rough=.9, sink=.25, ang=34, **k):
        import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); V = np.array([v.co[:] for v in bm.verts]); F = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
        for _ in range(cuts): n = np.array([s.r.gauss(0, 1) for _ in range(3)]); n /= np.linalg.norm(n); h = s.r.uniform(.55, .88); d = V @ n; V = V - np.outer(np.maximum(0, d - h), n)
        V = V * (1 + np.array([nz(v, 1.6, s.sd + c[0] * 3) * .25 + nz(v, 5, s.sd) * .07 for v in V])[:, None]); V = V * np.array(sq) * r; V[:, 1] += r * sq[1] * (1 - sink); return s.add(V + np.array(c), F, col, lay, rough=rough, ang=ang, **k)
    def sheet(s, f, nu, nv, col, lay=NONE, sway=None, two=True, **k):
        V = np.array([f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)], float); F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]; w = np.array([sway(i / nu, j / nv) if sway else 0 for j in range(nv + 1) for i in range(nu + 1)]); return s.add(V, F, col, lay, sway=w, ang=70, **k)
    def save(s, name, ao_r=1.1, tint=.0):
        P, N, C, MT, L, I, at = [], [], [], [], [], [], 0
        for V, T, c, lay, ro, me, gl, sw, ang in s.parts:
            fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fa = np.linalg.norm(fn, axis=1, keepdims=True); ok = fa[:, 0] > 1e-10; T, fn, fa = T[ok], fn[ok], fa[ok]; fu = fn / fa; by = {}
            for t, tri in enumerate(T):
                for v in tri: by.setdefault(int(v), []).append(t)
            cs = math.cos(math.radians(ang)); key = {}
            for t, tri in enumerate(T):
                for v in tri:
                    g = [q for q in by[int(v)] if fu[q] @ fu[t] > cs]; n = fn[g].sum(0); n /= np.linalg.norm(n) + 1e-12; k = (int(v), *np.round(n, 2)); 
                    if k not in key: key[k] = at + len(key); P.append(V[v]); N.append(n); C.append(c[v]); MT.append((ro, me, gl, sw[v])); L.append(lay)
                    I.append(key[k])
            at += len(key)
        P, N, C, MT, I = np.array(P), np.array(N), np.clip(np.array(C), 0, 1), np.array(MT), np.array(I); tr = I.reshape(-1, 3)
        base = [(-40, -.02, -40), (40, -.02, -40), (40, -.02, 40), (-40, -.02, 40)]; bvh = BVHTree.FromPolygons([Vector(p) for p in P] + [Vector(b) for b in base], [tuple(map(int, t)) for t in tr] + [(len(P), len(P) + 1, len(P) + 2, len(P) + 3)])
        i_ = np.arange(32) + .5; ph = np.arccos(1 - 2 * i_ / 32); th = math.pi * (1 + 5 ** .5) * i_; D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); ao = np.ones(len(P))
        for v in range(len(P)): dd = D[D @ N[v] > .08]; o = Vector(P[v] + N[v] * .012); ao[v] = sum(bvh.ray_cast(o, Vector(x), ao_r)[0] is None for x in dd) / max(1, len(dd))
        ao = np.where(MT[:, 2] > 0, 1, ao ** .9); np.savez_compressed(f'{out}/{name}.npz', P=P.astype(np.float32), N=N.astype(np.float32), C=np.c_[C, ao].astype(np.float32), M=MT.astype(np.float32), L=np.array(L, np.uint8), I=I.astype(np.uint32), S=1.); print('PROP', name, len(tr), len(P), np.round(np.ptp(P, 0), 2))
PROPS = {}
def prop(f): PROPS[f.__name__] = f; return f
def merlon(m, x, y, z, w=.34, h=.3, d=.26, col=STONE): m.box((x, y + h / 2, z), (w, h, d), col, SLATE, jit=.03, bev=.03, seg=2)
def wall(m, dmg=0):
    # 길이 2(x), 바깥이 -z
    h = 1.0; r = m.r; m.box((0, h / 2, 0), (2.02, h, .7), STONE, SLATE, jit=.05, bev=.04, seg=5); m.box((0, .14, -.06), (2.02, .28, .92), STONE2, SLATE, jit=.05, bev=.07, seg=5); m.box((0, h + .02, 0), (2.02, .07, .82), STONE, SLATE, jit=.02, bev=.02, seg=3)
    for i, x in enumerate((-.75, -.25, .25, .75)):
        if dmg and i in (1, 2): m.rock((x + r.uniform(-.1, .1), 0, -.55 + r.uniform(-.1, .05)), .16, STONE, SLATE); continue
        merlon(m, x, h + .05, -.24, w=.3)
    for x in (-.5, .5): m.box((x, .55, -.36), (.05, .32, .06), '141210', NONE, bev=.01)
    if dmg: [m.rock((r.uniform(-.8, .8), 0, r.uniform(-.75, -.45)), r.uniform(.07, .17), STONE, SLATE, sub=1) for _ in range(7)]
@prop
def wall_a(): m = M(3); wall(m); return m
@prop
def wall_b(): m = M(4); wall(m, 1); return m
@prop
def wall_c():
    m = M(5); r = m.r; m.box((0, .16, -.02), (2.02, .34, .8), STONE2, SLATE, jit=.12, bev=.06, seg=5); [m.box((x, .3 + h / 2, 0), (.42, h, .6), STONE, SLATE, jit=.12, bev=.05, seg=3) for x, h in ((-.82, .55), (-.4, .2), (.85, .36))]; [m.rock((r.uniform(-.9, .9), .1 * r.random(), r.uniform(-.8, .5)), r.uniform(.08, .24), STONE, SLATE, sub=1 if i % 2 else 2) for i in range(16)]; return m
@prop
def tower():
    m = M(6); m.lathe([(1.02, 0), (.98, .25), (.82, .4), (.78, 1.9), (.8, 2.0), (.98, 2.2), (1., 2.45), (.8, 2.45), (.8, 2.32), (0.01, 2.32)], STONE, SLATE, n=20, jit=.05, ang=35); [m.box((.9 * math.cos(a), 2.6, .9 * math.sin(a)), (.18, .32, .34), STONE, SLATE, R=rotm('y', -a), jit=.03, bev=.03, seg=2) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
    [m.box((.8 * math.cos(a), 1.35, .8 * math.sin(a)), (.12, .42, .09), '120f0d', NONE, R=rotm('y', -a), bev=.01) for a in (0, 1.57, 3.14, 4.71)]; return m
@prop
def gate():
    m = M(7); [m.box((x, .95, 0), (.5, 1.9, .95), STONE, SLATE, jit=.05, bev=.05, seg=4) for x in (-.95, .95)]; m.box((0, 1.75, 0), (1.5, .42, .85), STONE, SLATE, jit=.04, bev=.04, seg=4); [merlon(m, x, 1.95, -.3) for x in (-.95, -.45, .05, .55, 1.0)]; m.box((0, .78, -.1), (1.42, 1.56, .12), WD2, WOOD, bev=.02, seg=3); [m.box((0, y, -.18), (1.42, .1, .05), IRON, NONE, metal=.8, rough=.5, bev=.01) for y in (.35, .8, 1.25)]; [m.tube([(x, y, -.2), (x, y, -.27)], [.035, .01], IRON, n=6, metal=.8, rough=.4) for x in (-.55, -.2, .2, .55) for y in (.35, .8, 1.25)]; return m
def branch(m, p, d, ln, r, depth, col=WD2, twist=.5, lay=BARK, leaf=None, droop=0.):
    n = 5; pts, rad = [np.array(p, float)], [r]; d = np.array(d, float); d /= np.linalg.norm(d)
    for i in range(n): d = d + np.array([m.r.gauss(0, twist) * .28, m.r.gauss(.06 - droop, twist * .2), m.r.gauss(0, twist) * .28]); d /= np.linalg.norm(d); pts.append(pts[-1] + d * ln / n); rad.append(r * (1 - .82 * (i + 1) / n) + .004)
    m.tube(pts, rad, col, lay, n=max(4, 9 - (3 - depth) * 2 if depth < 3 else 9), jit=.35 if depth > 1 else .1, ang=60)
    if depth > 0:
        for i in range(2, n + 1):
            for _ in range(m.r.choice((1, 2)) if i < n else 1):
                q = np.array([m.r.gauss(0, 1), m.r.uniform(-.1, .9), m.r.gauss(0, 1)]); branch(m, pts[i], d * .5 + q * .8, ln * m.r.uniform(.4, .62), rad[i] * .8 + .006, depth - 1, col, twist, lay, leaf, droop)
    elif leaf: leaf(m, pts[-1])
def roots(m, r, n=5):
    for i in range(n): a = i * 6.28 / n + m.r.uniform(-.3, .3); m.tube([(0, r * 1.4, 0), (math.cos(a) * r * 1.3, r * .7, math.sin(a) * r * 1.3), (math.cos(a) * r * 3.2, -.03, math.sin(a) * r * 3.2)], [r * .5, r * .42, r * .08], WD2, BARK, n=6, jit=.3)
def tree(seed, h=2.4, r=.13, d=2, **k): m = M(seed); roots(m, r); branch(m, (0, -.05, 0), (m.r.uniform(-.2, .2), 1, m.r.uniform(-.2, .2)), h, r, d, **k); return m
@prop
def dead1(): return tree(11)
@prop
def dead2(): return tree(12, 2.9, .16, twist=.8)
@prop
def dead3(): return tree(19, 1.9, .1, twist=1.)
@prop
def stump(): m = M(14); roots(m, .17, 6); m.lathe([(.22, 0), (.18, .2), (.17, .42), (.12, .5), (.02, .44)], WD2, BARK, n=11, jit=.08); return m
def pine(seed, h, rr, col='26311f', rows=8):
    m = M(seed); m.tube([(0, -.05, 0), (0, h * .5, 0), (.02, h, 0)], [.09 * h / 2.6, .06 * h / 2.6, .01], WD2, BARK, n=7, jit=.2)
    for k in range(rows):
        t = k / (rows - 1); y = h * (.16 + .78 * t); R = rr * (1 - t) ** .8 + .07; nb = int(11 - 5 * t)
        for i in range(nb):
            a = i * 6.283 / nb + k * .7 + m.r.uniform(-.2, .2); L = R * m.r.uniform(.75, 1.12); q = np.array([math.cos(a), 0, math.sin(a)]); s = np.array([-q[2], 0, q[0]]); w = .13 + L * .2
            V = [q * .02 + [0, y + .05, 0], q * L * .45 + s * w + [0, y - .03 * h * .5, 0], q * L * .45 - s * w + [0, y - .03 * h * .5, 0], q * L * .5 + [0, y + .05, 0], q * L + [0, y - .13 * h * .5 * (1.1 - t), 0], q * L * .8 + s * w * .6 + [0, y - .1 * h * .5, 0], q * L * .8 - s * w * .6 + [0, y - .1 * h * .5, 0]]
            m.add(V, [(0, 1, 3), (0, 3, 2), (1, 5, 3), (3, 5, 4), (2, 3, 6), (3, 4, 6)], hx(col) * m.r.uniform(.7, 1.25), NONE, rough=.95, sway=[0, .1, .1, .1, .4, .3, .3], ang=30, var=.2)
    return m
@prop
def pine1(): return pine(21, 3.0, .85)
@prop
def pine2(): return pine(22, 2.2, .7, rows=7)
def blades(m, n, h, w, col, R=.22, lean=.35, tip=None, sway=.5):
    for i in range(n): a = m.r.uniform(0, 6.28); r = R * math.sqrt(m.r.random()); p = np.array([math.cos(a) * r, 0, math.sin(a) * r]); b = m.r.uniform(0, 6.28); d = np.array([math.cos(b), 0, math.sin(b)]); s = np.array([-d[2], 0, d[0]]); H = h * m.r.uniform(.6, 1.15); l = lean * H * m.r.uniform(.3, 1.2); c = hx(col) * m.r.uniform(.7, 1.3); C = np.stack([c * .55, c * .55, c, c, c * 1.25 if tip is None else hx(tip)]); m.add([p - s * w, p + s * w, p + d * l * .35 + s * w * .7 + [0, H * .55, 0], p + d * l * .35 - s * w * .7 + [0, H * .55, 0], p + d * l + [0, H, 0]], [(0, 1, 2, 3), (3, 2, 4)], C, NONE, rough=.95, sway=[0, 0, .35 * sway, .35 * sway, sway], var=0)
@prop
def grass1(): m = M(31); blades(m, 22, .26, .013, '5a5a34'); return m
@prop
def grass2(): m = M(32); blades(m, 16, .42, .014, '6a6040', lean=.5, R=.16); return m
@prop
def reeds(): m = M(33); blades(m, 14, .85, .016, '5a6238', lean=.25, R=.25); [m.tube([(x, 0, z), (x * 1.2, .75, z * 1.2), (x * 1.22, .92, z * 1.22)], [.007, .007, .02], '3e2c1c', n=5, sway=[0, .5, .6]) for x, z in ((.1, .05), (-.08, .12), (.02, -.14))]; return m
@prop
def fern():
    m = M(34)
    for i in range(9):
        a = i * .7 + m.r.uniform(-.2, .2); q = np.array([math.cos(a), 0, math.sin(a)]); s = np.array([-q[2], 0, q[0]]); L = m.r.uniform(.3, .5); pts = [q * L * t + np.array([0, math.sin(t * 2.3) * L * .7, 0]) for t in np.linspace(0, 1, 6)]
        V, F = [], []
        for k, p in enumerate(pts): w = .09 * math.sin((k + .7) / 6.2 * math.pi); V += [p - s * w + [0, -w * .4, 0], p, p + s * w + [0, -w * .4, 0]]
        for k in range(5): F += [(k * 3, k * 3 + 1, k * 3 + 4, k * 3 + 3), (k * 3 + 1, k * 3 + 2, k * 3 + 5, k * 3 + 4)]
        m.add(V, F, hx('3c4a2a') * m.r.uniform(.7, 1.2), NONE, rough=.9, sway=np.repeat(np.linspace(0, .4, 6), 3), ang=20)
    return m
@prop
def thornbush():
    m = M(35)
    for i in range(9): a = i * .7; branch(m, (0, 0, 0), (math.cos(a), m.r.uniform(.5, 1.2), math.sin(a)), m.r.uniform(.4, .75), .022, 1, col='3a2b22', twist=1.1)
    return m
@prop
def mush1():
    m = M(36); 
    for x, z, h, r in ((0, 0, 1.15, .52), (.42, .2, .62, .3), (-.3, .32, .42, .22)): m.tube([(x, 0, z), (x + .03, h * .5, z), (x + .06, h, z)], [r * .24, r * .16, r * .2], '9a8a72', n=9, jit=.2); m.lathe([(.02, .2 * r / .5), (r * .45, .17 * r / .5), (r * .85, .05), (r, -.06), (r * .92, -.09), (r * .5, -.03), (r * .15, .0)], '5d3340', COAST, n=16, c=(x + .06, h, z), jit=.05, glow=0.); m.lathe([(r * .86, -.075), (r * .5, -.028), (r * .2, -.01)], '7fd0a0', n=16, c=(x + .06, h - .02, z), glow=.35)
    return m
@prop
def mush2(): m = M(37); [(m.tube([(x, 0, z), (x, h, z)], [.03, .022], '9a8a72', n=6), m.lathe([(.005, .07), (r * .6, .05), (r, -.02), (r * .4, -.01)], '6a4a35', n=9, c=(x, h, z), jit=.02)) for x, z, h, r in [(m.r.uniform(-.25, .25), m.r.uniform(-.25, .25), m.r.uniform(.08, .26), m.r.uniform(.05, .12)) for _ in range(9)]]; return m
for i, (s, r, q) in enumerate(((41, .34, (1, .8, .85)), (42, .55, (1.1, .9, .9)), (43, .9, (1, 1.15, .8)), (44, .24, (1.3, .6, 1))), 1): PROPS[f'rock{i}'] = (lambda s=s, r=r, q=q: (lambda m: (m.rock((0, 0, 0), r, STONE2, ROCK, sub=3, sq=q), [m.rock((math.cos(a) * r * 1.1, 0, math.sin(a) * r), r * m.r.uniform(.2, .45), STONE2, ROCK) for a in (1, 2.6, 4.4)], m)[-1])(M(s)))
@prop
def cliff(): m = M(45); [m.rock((x, -.3, z), r, STONE2, ROCK, sub=3, sq=(1, h, .8), cuts=12) for x, z, r, h in ((0, 0, 1.3, 1.6), (1.5, .3, 1., 1.2), (-1.4, .2, 1.1, 1.05), (.6, .9, .7, .8), (-2.4, .5, .7, .7))]; return m
@prop
def spire(): m = M(46); [m.rock((x, -.1, z), r, STONE2, ROCK, sub=3, sq=(.6, h, .6), cuts=11) for x, z, r, h in ((0, 0, .8, 2.6), (.5, .3, .55, 1.7), (-.45, .3, .5, 1.3))]; return m
@prop
def icerock(): m = M(47); [m.tube([(x, -.1, z), (x + dx * .5, h * .6, z + dz * .5), (x + dx, h, z + dz)], [r, r * .8, .01], '9fc4d8', n=5, rough=.12, jit=.15, ang=20, glow=.03) for x, z, dx, dz, h, r in ((0, 0, .1, 0, 1.3, .2), (.25, .1, .3, .1, .8, .14), (-.2, .1, -.25, .05, .95, .15), (0, .25, 0, .25, .55, .11), (-.1, -.2, -.1, -.2, .7, .12))]; return m
@prop
def crystal(): m = M(48); [m.tube([(x, -.1, z), (x + dx * .55, h * .75, z + dz * .55), (x + dx * .7, h, z + dz * .7)], [r * .75, r, .01], '7a3bd0', n=6, rough=.15, ang=20, glow=.55) for x, z, dx, dz, h, r in ((0, 0, .08, 0, 1.0, .13), (.2, .1, .3, .1, .62, .09), (-.18, .1, -.25, .05, .75, .1), (0, .2, 0, .25, .42, .07))]; m.rock((0, 0, 0), .26, DARKST, ROCK, sq=(1.2, .5, 1.1)); return m
@prop
def lavarock(): m = M(49); m.rock((0, 0, 0), .5, '2a2424', VOLC, sub=3); m.rock((.05, .0, .05), .47, 'ff6a1c', NONE, sub=2, glow=.9); m.rock((.5, 0, .3), .22, '2a2424', VOLC); return m
def pillar(m, h, brk=False, r=.24): m.box((0, .1, 0), (.72, .2, .72), STONE, RUBB, jit=.03, bev=.03, seg=2); m.lathe([(r * 1.3, .2), (r * 1.25, .3), (r, .36), (r * .96, h - .1), (r, h)] + ([(.02, h + .12)] if brk else []), STONE, RUBB, n=14, jit=.05 if not brk else .09); (not brk) and m.box((0, h + .09, 0), (.66, .18, .66), STONE, RUBB, jit=.03, bev=.03, seg=2)
@prop
def pillar_a(): m = M(51); pillar(m, 2.1); return m
@prop
def pillar_b(): m = M(52); pillar(m, .9, True); m.lathe([(.23, 0), (.24, .9), (.05, .98)], STONE, RUBB, n=12, jit=.05); V, *r = m.parts[-1]; m.parts[-1] = (V @ rotm('x', 1.5).T @ rotm('y', .7).T + [.55, .22, .1], *r); return m
@prop
def arch():
    m = M(53); [m.box((x, .95, 0), (.42, 1.9, .5), STONE, SLATE, jit=.06, bev=.05, seg=4) for x in (-.95, .95)]
    for i in range(7):
        a = math.pi * (i + .5) / 9; m.box((-.95 * math.cos(a), 1.9 + .85 * math.sin(a), 0), (.36, .34, .48), STONE, SLATE, R=rotm('z', math.pi / 2 - a), jit=.05, bev=.04, seg=2)
    [m.rock((x, 0, z), r, STONE, SLATE) for x, z, r in ((.7, .5, .2), (1.2, .6, .15), (.4, .4, .12))]; return m
@prop
def ruin(): m = M(54); [m.box((x, h / 2, 0), (.62, h, .34), STONE, RUBB, jit=.09, bev=.05, seg=3) for x, h in ((-1.2, 1.7), (-.6, 1.35), (0, .75), (.6, .95), (1.2, .5))]; m.box((-1.42, .8, .7), (.32, 1.6, 1.4), STONE, RUBB, jit=.09, bev=.05, seg=4); [m.rock((m.r.uniform(-1, 1.5), 0, m.r.uniform(.3, 1.2)), m.r.uniform(.08, .24), STONE, RUBB) for _ in range(9)]; return m
def slab(m, w, h, d, top='round', x=0, z=0, t=0., y=0.):
    n = 9; poly = [(-w / 2, 0), (w / 2, 0)] + ([(w / 2 * math.cos(a), h - w / 2 + w / 2 * math.sin(a)) for a in np.linspace(0, math.pi, n)] if top == 'round' else [(w / 2, h * .8), (0, h), (-w / 2, h * .8)] if top == 'point' else [(w / 2, h), (-w / 2, h * .86)]); k = len(poly); V = [(px, py, s * d / 2) for s in (1, -1) for px, py in poly]; F = [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(i, i + k, (i + 1) % k + k, (i + 1) % k)[::1] for i in range(k)]; V = np.array(V) @ rotm('z', t).T @ rotm('x', -.06).T + [x, y - .04, z]; m.add(V, F, STONE2, RUBB, ang=30)
@prop
def grave1(): m = M(61); m.box((0, .05, 0), (.52, .1, .24), STONE2, RUBB, jit=.03); slab(m, .42, .72, .1); return m
@prop
def grave2(): m = M(62); slab(m, .4, .62, .1, 'flat', t=.14); m.rock((.3, 0, .1), .1, STONE2, RUBB); return m
@prop
def grave3(): m = M(63); m.box((0, .5, 0), (.11, 1.05, .1), STONE2, RUBB, R=rotm('z', .07), jit=.02, seg=3); m.box((-.03, .74, 0), (.5, .11, .1), STONE2, RUBB, R=rotm('z', .07), jit=.02, seg=2); m.box((0, .06, 0), (.42, .14, .36), STONE2, RUBB, jit=.03, seg=2); return m
@prop
def crypt():
    m = M(64); m.box((0, .75, 0), (1.9, 1.5, 1.7), STONE2, SLATE, jit=.04, bev=.05, seg=5); m.box((0, .1, 0), (2.2, .2, 2.), STONE2, SLATE, jit=.03, seg=3); V = [(-1.15, 1.5, 1.05), (1.15, 1.5, 1.05), (0, 2.25, 1.05), (-1.15, 1.5, -1.05), (1.15, 1.5, -1.05), (0, 2.25, -1.05)]; m.add(V, [(0, 1, 2), (4, 3, 5), (0, 2, 5, 3), (2, 1, 4, 5), (1, 0, 3, 4)], STONE2, RUBB, ang=10); m.box((0, .62, .86), (.72, 1.1, .08), '15110f', NONE, bev=.01); [m.tube([(x, .1, .9), (x, 1.15, .9)], .018, IRON, n=5, metal=.7, rough=.5) for x in np.linspace(-.3, .3, 6)]; [m.lathe([(.12, .2), (.1, .3), (.09, 1.35), (.13, 1.45)], STONE, RUBB, n=10, c=(x, 0, 1.0)) for x in (-.75, .75)]; return m
@prop
def ironfence(): m = M(65); [m.tube([(x, 0, 0), (x + m.r.uniform(-.02, .02), .74, m.r.uniform(-.03, .03)), (x, .86, 0)], [.014, .014, .002], IRON, n=5, metal=.7, rough=.55) for x in np.linspace(-.9, .9, 10)]; [m.tube([(-.98, y, 0), (.98, y, 0)], .014, IRON, n=5, metal=.7, rough=.55) for y in (.18, .62)]; [m.box((x, .5, 0), (.09, 1., .09), IRON, metal=.7, rough=.55, bev=.02) for x in (-1, 1)]; return m
@prop
def gallows():
    m = M(66); m.box((0, 1.3, 0), (.14, 2.6, .14), WD, WOOD, bev=.02, seg=3); m.box((.5, 2.5, 0), (1.2, .13, .13), WD, WOOD, bev=.02, seg=3); m.box((.25, 2.2, 0), (.07, .8, .07), WD, WOOD, R=rotm('z', -.8), bev=.02); m.tube([(.95, 2.45, 0), (.95, 1.95, 0)], .016, '8a7a5a', n=5, sway=[0, .2]); t = np.linspace(0, 6.28, 11); m.tube([(.95 + .09 * math.sin(a), 1.83 - .12 * math.cos(a), 0) for a in t], .016, '8a7a5a', n=5, cap=False, sway=[.3] * 11); m.box((0, .06, 0), (.7, .12, .7), WD2, WOOD, bev=.02); return m
@prop
def gibbet():
    m = M(67); m.box((0, 1.25, 0), (.13, 2.5, .13), WD, WOOD, bev=.02, seg=3); m.box((.35, 2.4, 0), (.9, .11, .11), WD, WOOD, bev=.02); m.tube([(.7, 2.36, 0), (.7, 2.0, 0)], .014, IRON, n=5, metal=.7)
    for a in np.linspace(0, 6.28, 9)[:-1]: m.tube([(.7, 2.02, 0), (.7 + .17 * math.cos(a), 1.85, .17 * math.sin(a)), (.7 + .17 * math.cos(a), 1.2, .17 * math.sin(a)), (.7, 1.08, 0)], .011, IRON, n=4, metal=.7, rough=.6)
    [m.tube([(.7 + .17 * math.cos(a), y, .17 * math.sin(a)) for a in np.linspace(0, 6.28, 13)], .011, IRON, n=4, metal=.7, cap=False) for y in (1.22, 1.55, 1.84)]; m.rock((.7, 1.55, .02), .075, BONE, NONE, sq=(.9, 1.1, 1), sink=0); [m.tube([(.7 + x, 1.12, .02), (.7 + x * .5, 1.45, 0)], .018, BONE, n=5) for x in (-.05, .05)]; return m
@prop
def palisade(): m = M(68); [m.tube([(x, -.05, m.r.uniform(-.03, .03)), (x + m.r.uniform(-.04, .04), h, m.r.uniform(-.04, .04)), (x, h + .2, 0)], [.09, .085, .008], WD, BARK, n=7, jit=.15) for x, h in [(i * .175 - .79, m.r.uniform(.85, 1.15)) for i in range(10)]]; m.tube([(-.9, .55, .1), (.9, .6, .1)], .035, WD2, BARK, n=6); return m
def stake(m, a, b, r=.05): a, b = np.array(a, float), np.array(b, float); m.tube([a, a + (b - a) * .72, b], [r, r * .9, .004], WD, BARK, n=6, jit=.12)
@prop
def spikes(): m = M(69); [stake(m, (x, 0, .3), (x + m.r.uniform(-.06, .06), .62, -.42)) for x in np.linspace(-.7, .7, 6)]; [stake(m, (x, 0, -.3), (x, .5, .3), .04) for x in (-.55, .1, .6)]; m.tube([(-.85, .27, 0), (.85, .29, 0)], .05, WD2, BARK, n=6); return m
def coals(m, y, r): [m.rock((math.cos(a) * d, y, math.sin(a) * d), .07, c, NONE, sub=1, glow=g, sink=0) for a, d, c, g in [(m.r.uniform(0, 6.28), r * math.sqrt(m.r.random()), m.r.choice(('ff7a20', 'ff5a10', '2a1a14')), m.r.choice((1, .8, .05))) for _ in range(12)]]
@prop
def brazier(): m = M(70); m.lathe([(.05, .62), (.2, .66), (.28, .82), (.3, .86), (.26, .86), (.18, .74), (.02, .74)], IRON, n=12, metal=.75, rough=.5); [m.tube([(.05 * math.cos(a), .66, .05 * math.sin(a)), (.1 * math.cos(a), .4, .1 * math.sin(a)), (.26 * math.cos(a), 0, .26 * math.sin(a))], [.024, .02, .024], IRON, n=5, metal=.75, rough=.5) for a in (.5, 2.6, 4.7)]; coals(m, .8, .2); return m
@prop
def torch(): m = M(71); m.tube([(0, 0, 0), (.02, 1.1, 0)], [.035, .03], WD, BARK, n=6); m.lathe([(.04, 1.0), (.085, 1.1), (.09, 1.2), (.03, 1.2)], IRON, n=9, metal=.7, rough=.5); m.rock((.02, 1.17, 0), .07, 'ff7a20', NONE, sub=1, glow=1); return m
@prop
def lamp(): m = M(72); m.tube([(0, 0, 0), (0, 1.75, 0), (.1, 1.95, 0), (.32, 1.95, 0)], [.045, .035, .03, .02], IRON, n=6, metal=.7, rough=.5); m.lathe([(.12, 0), (.12, .05), (.02, .05)], IRON, n=8, metal=.7); m.box((.32, 1.72, 0), (.15, .22, .15), 'ffb050', NONE, bev=.02, glow=.75); [m.box((.32 + x, 1.72, z), (.02, .26, .02), IRON, metal=.7) for x in (-.08, .08) for z in (-.08, .08)]; m.lathe([(.14, 0), (.02, .12)], IRON, n=4, c=(.32, 1.84, 0), metal=.7); return m
@prop
def obelisk(): m = M(73); m.box((0, .12, 0), (.8, .24, .8), DARKST, RUBB, jit=.04, seg=2); V = [(x * w, y, z * w) for y, w in ((.24, .26), (1.75, .17), (2.05, .0)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; m.add(V, [(i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4) for i in range(4)] + [(i + 4, i + 8, (i + 1) % 4 + 4) for i in range(4)], DARKST, RUBB, ang=10); [m.box((0, y, s * (.262 - (y - .24) * .0596)), (.07 if k % 2 else .15, .035, .015), 'ff4a30', NONE, bev=.004, glow=.9) for k, y in enumerate((.6, .72, .85, 1.0, 1.15, 1.32, 1.45)) for s in (1, -1)]; return m
@prop
def ribs():
    m = M(74); m.tube([(0, .06, z) for z in np.linspace(-1, 1, 9)], .07, BONE, n=6, jit=.5)
    for i, z in enumerate(np.linspace(-.8, .8, 7)):
        s = .75 * math.sin((i + 1.2) / 8.4 * math.pi); [m.tube([(0, .08, z), (sg * s * .75, .28 * s + .1, z + .05), (sg * s * .85, .85 * s + .1, z + .1), (sg * s * .35, 1.3 * s + .1, z + .14)], [.05, .045, .035, .008], BONE, n=5, jit=.2) for sg in (-1, 1)]
    return m
@prop
def skulls(): m = M(75); [(m.rock((x, y, z), .09, BONE, NONE, sq=(.85, .95, 1.1), sub=2, sink=.1, cuts=3), [m.box((x + e * .032, y + .085, z + .085), (.03, .03, .03), '17120e', bev=.006) for e in (-1, 1)]) for x, y, z in ((0, 0, 0), (.17, 0, .04), (-.16, 0, .06), (.07, 0, .18), (-.06, 0, -.15), (.03, .12, .04), (-.08, .11, .06))]; [m.tube([(x, .03, z), (x + dx, .04, z + dz)], [.025, .018], BONE, n=5) for x, z, dx, dz in ((.2, -.1, .25, .1), (-.3, .1, -.2, .2), (.1, .3, .3, 0))]; return m
@prop
def warbanner():
    m = M(76); m.tube([(0, 0, 0), (0, 2.3, 0)], [.03, .022], WD2, BARK, n=6); m.tube([(-.36, 2.1, 0), (.36, 2.1, 0)], .018, WD2, BARK, n=5); m.lathe([(.01, 2.28), (.04, 2.34), (.005, 2.52)], IRON, n=6, metal=.7)
    m.sheet(lambda u, v: ((u - .5) * .64 * (1 - .12 * v), 2.08 - 1.25 * v - (.14 * abs(math.sin(u * 9.5)) if v == 1 else 0), .035 * math.sin(u * 7 + v * 3) * v), 10, 9, CLOTH, sway=lambda u, v: v * .9, rough=.95); m.sheet(lambda u, v: ((u - .5) * .2, 1.75 - .5 * v, .02 + .035 * math.sin((.35 + u * .3) * 7 + (.26 + v * .4) * 3) * (.26 + v * .4)), 3, 5, 'a88a4a', sway=lambda u, v: (.26 + v * .4) * .9, rough=.8); return m
@prop
def tent(): m = M(77); m.sheet(lambda u, v: ((u - .5) * 1.7, 1.15 - 1.15 * abs(v * 2 - 1) ** .9 + .03 * math.sin(u * 12), (v - .5) * 1.7), 8, 12, '5c5040', rough=.95); [m.tube([(x, 0, z), (x, 1.22, -z * .06)], .025, WD, BARK, n=5) for x in (-.84, .84) for z in (-.75, .75)]; m.tube([(-.95, 1.17, 0), (.95, 1.17, 0)], .025, WD, BARK, n=5); return m
def wheel(m, c, r, w=.07): m.tube([(c[0], c[1] + r * math.cos(a), c[2] + r * math.sin(a)) for a in np.linspace(0, 6.283, 17)], w * .6, WD2, WOOD, n=6, cap=False); [m.tube([(c[0], c[1], c[2]), (c[0], c[1] + r * math.cos(a), c[2] + r * math.sin(a))], w * .32, WD, WOOD, n=5) for a in np.linspace(0, 6.283, 9)[:-1]]; m.lathe([(.06, -.07), (.06, .07)], IRON, n=8); V, *q = m.parts[-1]; m.parts[-1] = (V @ rotm('z', 1.571).T + c, *q)
@prop
def cartwreck(): m = M(78); m.box((0, .36, 0), (.75, .07, 1.35), WD, WOOD, R=rotm('z', .28), bev=.02, seg=2); [m.box((x, .52 + x * .28, 0), (.05, .26, 1.35), WD, WOOD, R=rotm('z', .28), bev=.015) for x in (-.36, .36)]; wheel(m, (-.46, .3, .3), .3); wheel(m, (.62, .06, .4), .3); V, *q = m.parts[-1]; m.tube([(0, .34, .65), (.05, .1, 1.3)], .03, WD, WOOD, n=5); return m
@prop
def ram():
    m = M(79); [wheel(m, (x, .3, z), .3, .09) for x in (-.55, .55) for z in (-.65, .65)]; [m.box((x, .5, 0), (.12, .14, 1.9), WD, WOOD, bev=.02, seg=2) for x in (-.42, .42)]; [m.box((x, .95, z), (.1, .95, .1), WD, WOOD, bev=.02) for x in (-.42, .42) for z in (-.75, .75)]
    m.add([(-.75, 1.2, -1.05), (0, 1.72, -1.05), (.75, 1.2, -1.05), (-.75, 1.2, 1.05), (0, 1.72, 1.05), (.75, 1.2, 1.05)], [(0, 3, 4, 1), (1, 4, 5, 2), (3, 0, 1, 4), (4, 1, 2, 5)], WD2, WOOD, ang=10); m.tube([(0, .8, -1.1), (0, .8, .95), (0, .8, 1.25)], [.16, .16, .15], WD, BARK, n=10, jit=.1); m.tube([(0, .8, 1.15), (0, .8, 1.4), (0, .8, 1.62)], [.19, .17, .03], IRON, n=8, metal=.8, rough=.45); [m.tube([(x, 1.35, z), (0, .92, z)], .014, '8a7a5a', n=4) for x in (-.35, .35) for z in (-.6, .6)]; return m
@prop
def ballista():
    m = M(80); m.box((0, .25, 0), (.8, .12, .8), WD, WOOD, bev=.02); m.lathe([(.16, .3), (.13, .7), (.2, .78), (.02, .8)], WD2, WOOD, n=10); m.box((0, .9, -.05), (.16, .16, 1.45), WD, WOOD, bev=.02, seg=2)
    for s in (-1, 1): m.tube([(s * .08, .95, -.55), (s * .45, .97, -.62), (s * .8, .97, -.4)], [.06, .045, .02], WD2, WOOD, n=6); m.tube([(s * .8, .97, -.4), (0, .99, .35)], .01, 'b0a080', n=4)
    m.box((0, .95, -.55), (.3, .28, .12), IRON, metal=.75, rough=.5, bev=.02); m.tube([(0, 1.0, .35), (0, 1.0, -.95), (0, 1.0, -1.12)], [.025, .025, .003], IRON, n=5, metal=.7, rough=.4); [m.box((x, .1, z), (.12, .3, .12), WD, WOOD) for x in (-.33, .33) for z in (-.33, .33)]; return m
@prop
def thorns(): m = M(81); [m.tube([(x, -.03, z), (x + m.r.uniform(-.08, .08), h, z + m.r.uniform(-.08, .08))], [.03, .003], IRON, n=5, metal=.85, rough=.35) for x, z, h in [(m.r.uniform(-.85, .85), m.r.uniform(-.55, .55), m.r.uniform(.22, .42)) for _ in range(34)]]; m.box((0, .02, 0), (1.9, .05, 1.25), WD2, WOOD, jit=.02, bev=.01, seg=3); return m
@prop
def oilpit(): m = M(82); [m.rock((math.cos(a) * .85, 0, math.sin(a) * .6), m.r.uniform(.1, .17), STONE2, ROCK, sub=1) for a in np.linspace(0, 6.28, 15)[:-1]]; m.lathe([(.82, .03), (.4, .045), (.02, .045)], '0c0a08', n=18, rough=.06, ang=70, var=0); V, *q = m.parts[-1]; m.parts[-1] = (V * [1, 1, .72], *q); return m
@prop
def beacon(): m = M(83); m.lathe([(.55, 0), (.5, .2), (.4, .3), (.38, 1.15), (.52, 1.3), (.54, 1.42), (.42, 1.42), (.3, 1.32), (.02, 1.32)], STONE, SLATE, n=14, jit=.04); coals(m, 1.36, .3); [m.tube([(.3 * math.cos(a), 1.32, .3 * math.sin(a)), (.08 * math.cos(a + .4), 1.85, .08 * math.sin(a + .4))], [.04, .02], WD2, BARK, n=5) for a in np.linspace(0, 6.28, 7)[:-1]]; return m
@prop
def bell(): m = M(84); [m.box((x, .85, 0), (.13, 1.7, .13), WD, WOOD, bev=.02, seg=2) for x in (-.5, .5)]; m.box((0, 1.72, 0), (1.35, .14, .16), WD, WOOD, bev=.02, seg=2); m.lathe([(.02, .62), (.13, .6), (.19, .5), (.21, .25), (.27, .06), (.33, 0), (.28, 0), (.2, .1), (.02, .4)], '8a6a30', n=18, c=(0, .95, 0), metal=.85, rough=.35); m.box((0, .06, 0), (1.4, .12, .6), STONE2, RUBB, jit=.03, seg=2); return m
@prop
def abyssgate():
    m = M(85)
    for s in (-1, 1): [m.rock((s * x, y, 0), r, DARKST, VOLC, sub=3, sq=(.7, 1.3, .8), cuts=12, sink=.4) for x, y, r in ((1.5, 0, .75), (1.75, 1.0, .6), (1.6, 1.9, .5), (1.1, 2.6, .45), (.45, 2.95, .42))]
    m.sheet(lambda u, v: ((u - .5) * 2.9, .05 + 2.9 * v, -.08 - .25 * math.sin(u * 3.14) * math.sin(v * 3.14)), 14, 14, '5a1fb0', glow=.55, rough=.4); return m
@prop
def ironmaiden(): m = M(86); m.lathe([(.3, 0), (.34, .3), (.36, .9), (.3, 1.25), (.14, 1.4), (.17, 1.55), (.12, 1.72), (.02, 1.76)], IRON, n=12, metal=.8, rough=.5, jit=.02); m.box((0, .75, .345), (.02, 1.2, .03), '101012'); [m.box((s * .16, .75, .31), (.2, .06, .04), '4a3a2a', metal=.6, rough=.5) for s in (-1, 1)]; return m
@prop
def altar(): m = M(87); m.box((0, .1, 0), (1.6, .2, 1.1), DARKST, RUBB, jit=.03, seg=3); m.box((0, .45, 0), (1.05, .5, .6), DARKST, RUBB, jit=.03, seg=2); m.box((0, .76, 0), (1.35, .13, .8), DARKST, RUBB, jit=.02, seg=3); m.box((.1, .83, 0), (.7, .012, .5), '5a0d0a', rough=.15, bev=.004); [(m.tube([(x, .82, z), (x, .82 + h, z)], [.035, .03], 'c9b48a', n=6), m.rock((x, .82 + h, z), .025, 'ffa040', sub=1, glow=1)) for x, z, h in ((-.55, .2, .2), (-.5, -.2, .13), (.56, -.2, .22), (.52, .22, .12))]; return m
@prop
def chaincol(): m = M(88); pillar(m, 1.7, r=.2); [m.tube([(math.cos(a + k) * .24, y + .1 * a / 6.28 + .05 * math.sin(a * 2), math.sin(a + k) * .24) for a in np.linspace(0, 6.28, 15)], .022, IRON, n=5, metal=.8, rough=.45, cap=False) for y, k in ((.7, 0), (.95, 1), (1.2, 2))]; return m
@prop
def wagon_spears(): m = M(89); [m.tube([(x, 0, z), (x + dx, h, z + dz), (x + dx * 1.12, h * 1.13, z + dz * 1.12)], [.017, .015, .002], WD if i % 2 else WD2, BARK, n=5) for i, (x, z, dx, dz, h) in enumerate([(m.r.uniform(-.3, .3), m.r.uniform(-.3, .3), m.r.uniform(-.4, .4), m.r.uniform(-.4, .4), m.r.uniform(.8, 1.3)) for _ in range(7)])]; m.rock((0, 0, 0), .2, STONE2, ROCK, sq=(1.3, .5, 1.2)); return m
# 다른 사람이 만든 소품 꾸러미(Quaternius, CC0). 그림에서 색을 옮겨 온다.
KIT = dict(Barrel=.75, Crate_Wooden=.62, Crate_Metal=.6, Cage_Small=.7, Cauldron=.7, WeaponStand=1.0, Stall_Cart_Empty=1.5, Chest_Wood=.55, CandleStick_Triple=1.1, Anvil_Log=.75, Dummy=1.35, Bag=.42, Vase_Rubble_Medium=.42, Barrel_Holder=.8, Workbench=.85, Coin_Pile_2=.3, Bucket_Wooden_1=.36, Shield_Wooden=.8, Banner_2=1.6)
def kit(n, h):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=f'/home/user/assets-src/kit/Exports/glTF/{n}.gltf'); m = M(9); img = {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        me = o.data; me.calc_loop_triangles(); W = np.array(o.matrix_world); V = (np.c_[np.array([v.co[:] for v in me.vertices]), np.ones(len(me.vertices))] @ W.T)[:, :3]; V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); uvl = me.uv_layers.active
        for si, sl in enumerate(o.material_slots):
            mt = sl.material; tx = [x for x in mt.node_tree.nodes if x.type == 'TEX_IMAGE' and x.image] if mt and mt.use_nodes else []; bs = next((x for x in mt.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None); im = next((l.from_node.image for l in mt.node_tree.links if l.to_socket == bs.inputs['Base Color'] and l.from_node.type == 'TEX_IMAGE'), None) or (tx[0].image if tx else None)
            if im is not None and im.name not in img: a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); img[im.name] = a.reshape(im.size[1], im.size[0], 4)
            T = [t for t in me.loop_triangles if t.material_index == si]; metal = 'metal' in mt.name.lower() or 'iron' in mt.name.lower() or 'gold' in mt.name.lower(); wood = 'wood' in mt.name.lower(); 
            if not T: continue
            lv, F, C = [], [], []; seen = {}
            for t in T:
                f = []
                for l, v in zip(t.loops, t.vertices):
                    if im is not None and uvl: uv = np.array(uvl.data[l].uv); a = img[im.name]; H, Wd = a.shape[:2]; x, y = int((uv[0] % 1) * Wd) % Wd, int((uv[1] % 1) * H) % H; k = max(1, Wd // 128); c = a[max(0, y - k):y + k + 1, max(0, x - k):x + k + 1, :3].mean((0, 1))
                    else: c = np.array(bs.inputs['Base Color'].default_value[:3]) ** .4545
                    key = (v, *np.round(c, 2)); 
                    if key not in seen: seen[key] = len(lv); lv.append(V[v]); C.append(c)
                    f.append(seen[key])
                F.append(f)
            C = np.array(C); g = C.mean(1, keepdims=True); C = (g + (C - g) * .7) * .72; m.add(lv, F, C, WOOD if wood else NONE, metal=.7 if metal else 0., rough=.5 if metal else .85, ang=40, var=.1)
    allp = np.concatenate([p[0] for p in m.parts]); lo, hi = allp.min(0), allp.max(0); s = h / (hi[1] - lo[1]); ctr = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; m.parts = [((p[0] - ctr) * s, *p[1:]) for p in m.parts]; return m
for n, f in PROPS.items():
    if not only or n in only: f().save(n)
for n, h in KIT.items():
    if not only or 'kit' in only: kit(n, h).save('k_' + n.lower())
