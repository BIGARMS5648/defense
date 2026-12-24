# Blender 안에서 돈다: blender -b --disable-autoexec -P bake.py -- spec.json outdir name...
# 모델 하나를 정점 묶음 + 프레임별 뼈 행렬로 굽는다. 축은 Y가 위, 키는 1로 맞춘다.
import bpy, sys, os, json, math
import numpy as np
from mathutils import Matrix, Vector
a = sys.argv[sys.argv.index('--') + 1:]
spec = json.load(open(a[0])); out = a[1]; names = a[2:]
C0 = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); C = C0
FPS = 20
imgcache = {}

def pixels(img):
    if img.name not in imgcache:
        w, h = img.size
        px = np.empty(w * h * 4, dtype=np.float32); img.pixels.foreach_get(px)
        imgcache[img.name] = px.reshape(h, w, 4)
    return imgcache[img.name]

def matinfo(m):
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.size[0]:
                return ('img', n.image)
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                return ('col', tuple(n.inputs['Base Color'].default_value)[:3])
    return ('col', tuple(m.diffuse_color)[:3] if m else (1, 1, 1))

def srgb(c):
    c = np.clip(np.asarray(c, dtype=np.float32), 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)

def load(path):
    if path.endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=path)
    else: bpy.ops.import_scene.gltf(filepath=path)

def extract(objs, arm, bones, attach, textured):
    """objs: [(object, world matrix, bone or None)]"""
    P, N, U, CL, J, W = [], [], [], [], [], []
    for o, mw, bone in objs:
        me = o.data; me.calc_normals_split(); me.calc_loop_triangles()
        uvl = me.uv_layers.active.data if me.uv_layers.active else None
        infos = [matinfo(s.material) for s in o.material_slots] or [('col', (1, 1, 1))]
        nm = mw.to_3x3().inverted().transposed(); flip = mw.determinant() < 0
        groups = {g.index: g.name for g in o.vertex_groups}
        vw = {}
        for v in me.vertices:
            ws = sorted(((g.weight, groups.get(g.group)) for g in v.groups if groups.get(g.group) in bones), reverse=True)[:4]
            if bone: ws = [(1.0, bone)]
            if not ws: ws = [(1.0, FALL if FALL in bones else bones[0] if bones else None)]
            t = sum(w for w, _ in ws) or 1
            vw[v.index] = [(w / t, bones.index(b) if b in bones else 0) for w, b in ws]
        for t in me.loop_triangles:
            loops = list(t.loops)
            if flip: loops.reverse()
            kind, val = infos[min(t.material_index, len(infos) - 1)]
            for li in loops:
                l = me.loops[li]; v = me.vertices[l.vertex_index]
                P.append((C @ (mw @ v.co))[:]); N.append((C.to_3x3() @ (nm @ l.normal)).normalized()[:])
                uv = uvl[li].uv if uvl else (0, 0); U.append((uv[0], uv[1]))
                if kind == 'img' and not textured:
                    px = pixels(val); h, w = px.shape[:2]
                    # 면 가운데 쪽으로 살짝 당겨 색판 경계가 번지지 않게 한다
                    cu = sum(uvl[k].uv[0] for k in loops) / 3; cv = sum(uvl[k].uv[1] for k in loops) / 3
                    uu = uv[0] * .94 + cu * .06; vv = uv[1] * .94 + cv * .06
                    CL.append(tuple(px[int((vv % 1) * h) % h, int((uu % 1) * w) % w, :3]))
                elif kind == 'img': CL.append((1, 1, 1))
                else: CL.append(tuple(srgb(val)))
                ws = vw[v.index] + [(0, 0)] * 4
                W.append([x[0] for x in ws[:4]]); J.append([x[1] for x in ws[:4]])
    return [np.asarray(x, dtype=np.float32) for x in (P, N, U, CL, J, W)]

def smooth(P, N):
    key = np.round(P * 500).astype(np.int64); d = {}
    fn = np.cross(P[1::3] - P[0::3], P[2::3] - P[0::3]).repeat(3, axis=0)
    for i, k in enumerate(map(tuple, key)): d[k] = d.get(k, 0) + fn[i]
    S = np.array([d[tuple(k)] for k in key]); l = np.linalg.norm(S, axis=1, keepdims=True); l[l < 1e-9] = 1
    S = S / l; bad = (np.abs(S).sum(1) < 1e-3); S[bad] = N[bad]
    return S

for name in names:
    s = spec[name]; C = Matrix.Rotation(math.radians(s.get('yaw', 0)), 4, 'Y') @ C0; FALL = s.get('fallback'); bpy.ops.wm.read_factory_settings(use_empty=True); imgcache.clear()
    load(s['src'])
    arm = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None) if not s.get('static') else None
    if s.get('armature'): arm = bpy.data.objects[s['armature']]
    for o in bpy.data.objects:
        if o.type == 'ARMATURE': o.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    want = s.get('parts'); skip = s.get('skip', [])
    objs = []
    for o in bpy.data.objects:
        if o.type != 'MESH' or not len(o.data.polygons): continue
        base = o.name.split('.0')[0]
        if o.name in ('Icosphere',) and arm: continue
        if want is not None and o.name not in want and base not in want: continue
        if o.name in skip: continue
        objs.append((o, o.matrix_world.copy(), o.parent_bone if o.parent_type == 'BONE' else None))
    slots = {o.name: o.matrix_world.copy() for o in bpy.data.objects if o.type == 'MESH' and o.parent_type == 'BONE'}
    for x in s.get('attach', []):
        if 'crown' in x:
            r, h = x['crown']; vs, fs = [], []; n = 10
            for i in range(n * 2):
                an = math.pi * i / n; cx, cy = math.cos(an), math.sin(an); top = h if i % 2 == 0 else h * .5
                for rr, zz in ((r, 0), (r * 1.14, top), (r * 1.02, top), (r * .88, 0)): vs.append((cx * rr, cy * rr, zz + x['z']))
            for i in range(n * 2):
                j = (i + 1) % (n * 2)
                for q in range(4): fs.append((i * 4 + q, j * 4 + q, j * 4 + (q + 1) % 4, i * 4 + (q + 1) % 4))
            me = bpy.data.meshes.new('Crown'); me.from_pydata(vs, [], fs); me.update()
            mt = bpy.data.materials.new('Gold'); mt.diffuse_color = (1, .52, .05, 1); me.materials.append(mt)
            o = bpy.data.objects.new('Crown', me); bpy.context.collection.objects.link(o); objs.append((o, Matrix(), x['bone'])); continue
        before = set(bpy.data.objects); load(x['src'])
        for o in set(bpy.data.objects) - before:
            if o.type != 'MESH': continue
            m = Matrix([list(r) for r in x['matrix']]) if 'matrix' in x else slots[x['like']]
            bpy.context.view_layer.update()
            objs.append((o, m @ o.matrix_world, x['bone']))
    if s.get('dumpslots'):
        json.dump({k: [list(r) for r in v] for k, v in slots.items()}, open(os.path.join(out, name + '.slots.json'), 'w'))
    used = []
    if arm:
        bn = {b.name for b in arm.data.bones}
        for o, m, b in objs:
            if b: used.append(b); continue
            g = {x.index: x.name for x in o.vertex_groups}
            for v in o.data.vertices:
                for e in v.groups:
                    if e.weight > 0.001 and g.get(e.group) in bn: used.append(g[e.group])
        used = [b.name for b in arm.data.bones if b.name in set(used)]
    P, N, U, CL, J, W = extract(objs, arm, used, None, s.get('textured', False))
    body = P
    lo, hi = body.min(0), body.max(0)
    k = 1.0 if s.get('raw') else 1.0 / (s.get('height') or (hi[1] - lo[1]))
    off = np.array([0 if s.get('keepx') else -(lo[0] + hi[0]) / 2 if s.get('static') else 0, -lo[1], -(lo[2] + hi[2]) / 2 if s.get('static') else 0], dtype=np.float32)
    P = (P + off) * k; SN = smooth(P, N)
    clips = {}; mats = []
    if arm:
        T = Matrix.Diagonal((k, k, k, 1)) @ Matrix.Translation(off.tolist()) @ C
        Ti = T.inverted(); AW = arm.matrix_world.copy(); AWi = AW.inverted()
        rest = {b: arm.data.bones[b].matrix_local.inverted() for b in used}
        arm.data.pose_position = 'POSE'
        if not arm.animation_data: arm.animation_data_create()
        for tr in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(tr)
        acts = {}
        for ac in bpy.data.actions: acts.setdefault(ac.name.split('|')[-1], ac)
        f = 0
        for cn, an in s['clips'].items():
            speed = 1
            if isinstance(an, list): an, speed = an
            ac = acts.get(an) or next((acts[x] for x in acts if x.startswith(an)), None)
            if ac is None: print('MISSING', name, cn, an, sorted(acts)); continue
            for pb in arm.pose.bones: pb.matrix_basis = Matrix()
            arm.animation_data.action = ac
            f0, f1 = ac.frame_range; dur = max(1, f1 - f0) / bpy.context.scene.render.fps
            n = max(2, int(round(dur * FPS))); start = f
            for i in range(n):
                fr = f0 + (f1 - f0) * (i / n if cn in ('idle', 'walk', 'dance') else i / (n - 1))
                bpy.context.scene.frame_set(int(math.floor(fr)), subframe=fr % 1)
                row = []
                for b in used:
                    M = T @ (AW @ arm.pose.bones[b].matrix @ rest[b] @ AWi) @ Ti
                    row.append([list(M[0]), list(M[1]), list(M[2])])
                mats.append(row); f += 1
            clips[cn] = [start, n, round(dur / speed, 3)]
    tex = None
    if s.get('textured'):
        tex = name
    np.savez_compressed(os.path.join(out, name + '.npz'), P=P, N=N, S=SN, U=U, C=CL, J=J, W=W, M=np.asarray(mats, dtype=np.float32))
    json.dump(dict(clips=clips, bones=len(used), names=used, size=((hi - lo) * k).tolist()), open(os.path.join(out, name + '.json'), 'w'))
    print('BAKED', name, len(P) // 3, 'tris', len(used), 'bones', len(mats), 'frames')
