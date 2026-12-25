# 조립한 캐릭터를 게임용으로 줄이고 색과 재질과 그늘을 정점에 굽는다.
# blender -b -P bake_human.py -- 출력폴더 이름,이름 [삼각형수]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy, math, time, numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
import assemble, mats, human as H
from cast import CAST
from PIL import Image
out, names = sys.argv[-2], sys.argv[-1].split(','); bpy.ops.wm.read_factory_settings(use_empty=True); _tex = {}
def fib(n): i = np.arange(n) + .5; p = np.arccos(1 - 2 * i / n); t = math.pi * (1 + 5 ** .5) * i; return np.stack([np.cos(t) * np.sin(p), np.sin(t) * np.sin(p), np.cos(p)], 1)
DIRS = fib(56)
def basis(o):
    me = o.data; V = np.zeros((len(me.vertices), 3), np.float32); me.vertices.foreach_get('co', V.ravel()); return V
def skin_tex(n):
    if n not in _tex: _tex[n] = np.asarray(Image.open(f"{H.SRC}/mh/textures/{n if n.startswith('skin') else 'skin_' + n}.jpg").convert('RGB').resize((1024, 1024)), np.float32) / 255
    return _tex[n]
def rays(T, P, N, D, far):
    """면 바깥쪽으로 쏜 빛 가운데 막히지 않은 비율"""
    R = np.zeros(len(P)); 
    for i in range(len(P)):
        d = D[D @ N[i] > .08]; p = Vector(P[i] + N[i] * .0035); k = 0
        for q in d: k += T.ray_cast(p, Vector(q), far)[0] is None
        R[i] = k / max(1, len(d))
    return R
for name in names:
    t0 = time.time(); c = CAST[name]; goal = c.get('tris') or (5600 if c.get('boss') else 2600 if c.get('foe') else 3800 if c.get('legend') else 3200); o = assemble.build(name, None); me = o.data; Tm = mats.table(c['pal'])
    V = basis(o); T = BVHTree.FromPolygons([Vector(v) for v in V], [tuple(p.vertices) for p in me.polygons]); fc = np.zeros((len(me.polygons), 3), np.float32); me.polygons.foreach_get('center', fc.ravel()); fn = np.zeros_like(fc); me.polygons.foreach_get('normal', fn.ravel())
    vis = rays(T, fc, fn, DIRS[::2], 1.2); hid = vis < .012; vs = np.zeros(len(V), bool)
    # 살색은 원본 피부 그림에서 읽어 둔다
    mi = np.zeros(len(me.polygons), int); me.polygons.foreach_get('material_index', mi); mn = [m.name.split('|')[0] for m in me.materials]; col = me.attributes.new('skin', 'FLOAT_COLOR', 'CORNER'); uvs = np.zeros((len(me.loops), 2), np.float32); me.uv_layers['uv'].data.foreach_get('uv', uvs.ravel()); tx = skin_tex(c['body']['skin']); C = np.ones((len(me.loops), 4), np.float32); C[:, :3] = tx[np.clip(((1 - uvs[:, 1]) * 1023).astype(int), 0, 1023), np.clip((uvs[:, 0] * 1023).astype(int), 0, 1023)]; col.data.foreach_set('color', C.ravel())
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(hid)[0]], context='FACES'); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); n0 = len(me.polygons)
    if n0 > goal: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = goal / n0; d.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m2; me = m2
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(42); me.calc_normals_split(); nl = len(me.loops); lv = np.zeros(nl, int); me.loops.foreach_get('vertex_index', lv); ln = np.zeros((nl, 3), np.float32); me.loops.foreach_get('normal', ln.ravel()); V = basis(o); mi = np.zeros(len(me.polygons), int); me.polygons.foreach_get('material_index', mi); lm = mi.repeat(3); sk = np.zeros((nl, 4), np.float32); me.attributes['skin'].data.foreach_get('color', sk.ravel()); sw = np.zeros(len(V), np.float32); me.attributes['sway'].data.foreach_get('value', sw)
    W = np.zeros((len(V), len(H.UB)), np.float32)
    for v in me.vertices:
        for g in v.groups: W[v.index, g.group] = g.weight
    N = np.zeros_like(V); np.add.at(N, lv, ln); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); ao = rays(T, V, N, DIRS, .55) ** .85
    # 튀어나온 모서리는 닳아 밝고, 오목한 곳은 때가 낀다
    E = np.concatenate([lv.reshape(-1, 3)[:, [0, 1]], lv.reshape(-1, 3)[:, [1, 2]], lv.reshape(-1, 3)[:, [2, 0]]]); dv = V[E[:, 1]] - V[E[:, 0]]; L = np.maximum(np.linalg.norm(dv, axis=1), 1e-5); cv = np.zeros(len(V)); cn = np.zeros(len(V)); np.add.at(cv, E[:, 0], -(dv * N[E[:, 0]]).sum(1) / L); np.add.at(cv, E[:, 1], (dv * N[E[:, 1]]).sum(1) / L); np.add.at(cn, E.ravel(), 1); cv /= np.maximum(cn, 1)
    ns = np.array([noise.fractal(Vector(v * 9), 1, 2, 4) for v in V]); ns = np.clip(ns * .5 + .5, 0, 1); zg = np.clip(V[:, 2] / .55, 0, 1)
    rgb = np.zeros((nl, 3)); mat = np.zeros((nl, 3))
    for i, m in enumerate(mn):
        q = lm == i
        if not q.any(): continue
        kind, h, ro, metal, em = Tm[m]; b = np.array(mats.rgb(h)); vv = lv[q]; n_, e_ = ns[vv], np.clip(cv[vv] * 3.2, -1, 1)
        if kind == 'skin': base = sk[q, :3] * (np.array(mats.rgb(Tm['skin'][1])) / np.array(mats.rgb(mats.BASE['skin'][1])) if 'skin' in c['pal'] else 1) * [.82, .76, .72] * (1 - .22 * (1 - n_[:, None]))
        elif kind in ('void', 'glow', 'glass'): base = np.tile(b, (q.sum(), 1))
        else:
            w = {'metal': .55, 'mail': .3, 'leather': .4, 'bone': .3, 'wood': .35, 'rust': .3}.get(kind, .12); base = b * (.72 + .5 * n_[:, None]); base = base * (1 + w * np.clip(e_, 0, 1)[:, None]) + (.10 if kind == 'metal' else .02) * np.clip(e_, 0, 1)[:, None]; base *= 1 - .38 * np.clip(-e_, 0, 1)[:, None]
        if kind not in ('glow', 'void'): base = base * (.72 + .28 * zg[vv][:, None])
        rgb[q] = np.clip(base, 0, 1); mat[q] = np.stack([np.clip(ro + (.5 - n_) * .3, .12, 1), np.full(q.sum(), metal), np.full(q.sum(), em)], 1)
    jw = np.argsort(-W, 1)[:, :4]; ww = np.take_along_axis(W, jw, 1); ww[ww < .02] = 0; ww /= np.maximum(ww.sum(1, keepdims=True), 1e-6); sc = c['body']['scale']
    # 앞은 게임에서 +Z, 위는 +Y: (x, y, z) -> (x, z, -y)
    ax = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); key = np.round(np.concatenate([lv[:, None], np.round(ln * 24), np.round(rgb * 40), lm[:, None]], 1), 0); _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); k = lv[idx]
    np.savez_compressed(f'{out}/{name}.npz', P=ax(V[k]).astype(np.float32), N=ax(ln[idx]).astype(np.float32), C=np.c_[rgb[idx], ao[k]].astype(np.float32), M=np.c_[mat[idx], np.clip(sw[k], 0, 1)].astype(np.float32), J=jw[k].astype(np.uint8), W=ww[k].astype(np.float32), I=inv.reshape(-1).astype(np.uint32), S=sc)
    print('BAKED', name, n0, '->', nl // 3, 'tris', len(idx), 'verts', round(time.time() - t0, 1), 's'); bpy.data.objects.remove(o)
