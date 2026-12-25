# 내려받은 괴물을 게임용으로 굽는다: blender -b -P bake_beast.py -- 출력폴더 이름,이름
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy, math, time, numpy as np
from mathutils import Matrix, Vector
from beasts import B
SRC = '/home/user/assets-src'; out, names = sys.argv[-2], sys.argv[-1].split(',')
def find(n):
    c = [d for d in os.listdir(f'{SRC}/sf') if d.startswith(B[n]['uid'][:8])]; return f'{SRC}/sf/{c[0]}'
# 이름 꼬리로 뼈를 사람 뼈대에 맞춘다
MAPS = dict(mixamo={'Hips': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head', **{f'{S}{a}': f'{b}_{s}' for S, s in (('Left', 'l'), ('Right', 'r')) for a, b in (('Shoulder', 'clavicle'), ('Arm', 'upperarm'), ('ForeArm', 'lowerarm'), ('Hand', 'hand'), ('UpLeg', 'thigh'), ('Leg', 'calf'), ('Foot', 'foot'), ('ToeBase', 'ball'))}},
 cc={'Hip': 'pelvis', 'Waist': 'spine_01', 'Spine01': 'spine_02', 'Spine02': 'spine_03', 'NeckTwist01': 'neck_01', 'Head': 'Head', **{f'{S}_{a}': f'{b}_{s}' for S, s in (('L', 'l'), ('R', 'r')) for a, b in (('Clavicle', 'clavicle'), ('Upperarm', 'upperarm'), ('Forearm', 'lowerarm'), ('Hand', 'hand'), ('Thigh', 'thigh'), ('Calf', 'calf'), ('Foot', 'foot'), ('ToeBase', 'ball'))}},
 biped={'Pelvis': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head', **{f'{S} {a}': f'{b}_{s}' for S, s in (('L', 'l'), ('R', 'r')) for a, b in (('Clavicle', 'clavicle'), ('UpperArm', 'upperarm'), ('Forearm', 'lowerarm'), ('Hand', 'hand'), ('Thigh', 'thigh'), ('Calf', 'calf'), ('Foot', 'foot'), ('Toe0', 'ball'))}})
RT = dict(idle='Zombie_Idle_Loop', walk='Zombie_Walk_Fwd_Loop', attack='Zombie_Scratch', attack2='Sword_Attack', die='Death01', roar='cheer')
def short(kind, n):
    import re; n = re.sub(r'_\d+(_scaleCompensation)?$', '', n)
    if 'scaleCompensation' in n: return ''
    return n.split(':')[-1].replace('Spine02', 'Spine').replace('Spine01', 'Spine1') if kind == 'mixamo' else n.replace('mixamorig', '').replace('CC_Base_', '') if kind == 'cc' else n.replace('Bip001 ', '').replace('Base Human', '')
def align(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if c < -.9999: return np.diag([1., -1., -1.])
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def retarget(kind, bones, heads, tails, parent):
    """사람 동작의 뼈 회전을 괴물 뼈대로 옮긴다. 돌려주는 것은 정지 자세 기준 변환."""
    import pose, clipset; m = MAPS[kind]; K = {i: pose.UI[m[short(kind, n)]] for i, n in enumerate(bones) if short(kind, n) in m}; inv = {v: k for k, v in K.items()}; UP = [pose.UI[pose.PAR[b]] if b in pose.PAR else -1 for b in pose.UB]; J = pose.J; A = {}
    for i, u in K.items():
        ch = [c for c in range(len(UP)) if UP[c] == u and c in inv and not pose.UB[c].startswith(('clavicle', 'thigh')) ] if not pose.UB[u].startswith('pelvis') else []
        if ch: A[i] = align(heads[inv[ch[0]]] - heads[i], J[ch[0]] - J[u])
    pel = inv[pose.UI['pelvis']]; low = min(heads[i][2] for i in K); sc = (heads[pel][2] - low) / J[pose.UI['pelvis']][2]; C = clipset.build(); src = dict(idle=C['i_zombie'], walk=C['w_zombie'], run=C['w_jog'], attack=C['a_scratch'], attack2=C['a_hook'], die=C['die'], hit=C['hit'], roar=C['cheer']); res = {}
    order = sorted(range(len(bones)), key=lambda i: depth(parent, i))
    for cn, (R, T) in src.items():
        M = []
        for f in range(0, len(R), 1):
            W = np.zeros((len(bones), 3, 3)); P = np.zeros((len(bones), 3))
            for i in order:
                p = parent[i]; W[i] = R[f][K[i]] @ (A.get(i) if i in A else (np.linalg.inv(R[f][UP[K[i]]]) @ W[p] if p >= 0 and K[i] not in (pose.UI['pelvis'],) and UP[K[i]] in inv else np.eye(3))) if i in K else (W[p] if p >= 0 else np.eye(3))
                if i == pel: P[i] = heads[i] + T[f] * sc
                else: P[i] = P[p] + W[p] @ (heads[i] - heads[p]) if p >= 0 else heads[i]
            X = np.zeros((len(bones), 3, 4)); X[:, :, :3] = W; X[:, :, 3] = P - np.einsum('bij,bj->bi', W, heads); M.append(X)
        M = np.stack(M); 
        for f in range(len(M)):  # 발이 땅에 닿게
            z = min((M[f][i][:, :3] @ heads[i] + M[f][i][:, 3])[2] for i in K); M[f][:, 2, 3] -= z - low
        res[cn] = M[::1] if len(M) < 50 else M[np.linspace(0, len(M) - 1, 45).astype(int)]
    return res
def depth(p, i):
    d = 0
    while p[i] >= 0: i = p[i]; d += 1
    return d
for name in names:
    t0 = time.time(); c = B[name]; bpy.ops.wm.read_factory_settings(use_empty=True); d = find(name); bpy.ops.import_scene.gltf(filepath=d + '/m.glb'); sc = bpy.context.scene; sc.render.fps = 24
    arm = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None); ms = [o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.polygons) and not o.name.startswith('Icosphere') and not any(x in o.name for x in c['drop'])]; acts = list(bpy.data.actions)
    if '--list' in sys.argv: print(name, [o.name for o in ms], [a.name for a in acts]); continue
    dg = lambda: bpy.context.evaluated_depsgraph_get(); sc.frame_set(0)
    bones = [b.name for b in arm.data.bones]; bi = {n: i for i, n in enumerate(bones)}; par = [bi[b.parent.name] if b.parent else -1 for b in arm.data.bones]; rigid = [o for o in ms if not any(m.type == 'ARMATURE' for m in o.modifiers)]; A0 = np.array(arm.matrix_world); R0 = np.stack([np.array(b.matrix_local) for b in arm.data.bones]); nb = len(bones) + len(rigid)
    # 정지 자세의 정점, 그림 좌표, 가중치
    arm.data.pose_position = 'REST'; bpy.context.view_layer.update(); O0 = {o.name: np.array(o.matrix_world) for o in rigid}; mats, tiles = [], []
    def base_img(m):
        if not m or not m.use_nodes: return None, (.5, .5, .5)
        b = next((n for n in m.node_tree.nodes if n.type in ('BSDF_PRINCIPLED', 'EMISSION')), None)
        if not b: b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_DIFFUSE'), None)
        s = b and (b.inputs.get('Base Color') or b.inputs.get('Color')); q = [l.from_node for l in s.links] if s else []; seen = 0
        while q and seen < 12:
            n = q.pop(0); seen += 1
            if n.type == 'TEX_IMAGE' and n.image: return n.image, None
            q += [l.from_node for i in n.inputs for l in i.links]
        em = next((n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image), None); return (None, tuple(s.default_value)[:3]) if s else (em, None)
    Vs, Fs, Uv, Ws, Ti = [], [], [], [], []; base = 0
    for o in ms:
        me = o.data; me.calc_loop_triangles(); V = np.zeros((len(me.vertices), 3)); me.vertices.foreach_get('co', V.ravel()); V = V @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3]; F = np.zeros((len(me.loop_triangles), 3), int); me.loop_triangles.foreach_get('vertices', F.ravel()); L = np.zeros_like(F); me.loop_triangles.foreach_get('loops', L.ravel()); mi = np.zeros(len(F), int); me.loop_triangles.foreach_get('material_index', mi); uv = np.zeros((len(me.loops), 2)); me.uv_layers and me.uv_layers[0].data.foreach_get('uv', uv.ravel()); W = np.zeros((len(V), nb), np.float32)
        if o in rigid: W[:, len(bones) + rigid.index(o)] = 1
        else:
            gi = [bi.get(g.name, -1) for g in o.vertex_groups]
            for v in me.vertices:
                for g in v.groups:
                    if gi[g.group] >= 0: W[v.index, gi[g.group]] += g.weight
        loc = []
        for m in (o.data.materials or [None]):
            if m not in mats: mats.append(m); tiles.append(base_img(m))
            loc.append(mats.index(m))
        Vs.append(V); Fs.append(F + base); Uv.append(uv[L]); Ws.append(W); Ti.append(np.array(loc)[np.minimum(mi, len(loc) - 1)]); base += len(V)
    V, F, U, W, T = np.concatenate(Vs), np.concatenate(Fs), np.concatenate(Uv), np.concatenate(Ws), np.concatenate(Ti)
    # 여러 그림을 한 장으로
    n = len(tiles); g = 1 if n == 1 else 2 if n <= 4 else 3 if n <= 9 else 4; S = c['tex']; q = S // g; atlas = np.zeros((S, S, 3), np.float32) + .3
    for i, (im, colr) in enumerate(tiles):
        y, x = divmod(i, g)
        if im:
            im = im.copy(); im.scale(q, q); px = np.array(im.pixels[:], np.float32).reshape(q, q, 4)[:, :, :3]
        else: px = np.ones((q, q, 3), np.float32) * np.clip(np.array(colr), 0, 1) ** (1 / 2.2)
        atlas[y * q:(y + 1) * q, x * q:(x + 1) * q] = px
    fl = np.floor(U.mean(1, keepdims=True) + 1e-6); U = np.clip(U - fl, .5 / q, 1 - .5 / q); U = (U + np.stack([T % g, T // g], -1)[:, None]) / g
    L = (atlas @ [.3, .59, .11])[..., None]; atlas = np.clip((L + (atlas - L) * c['sat']) * c['tint'] * c['dark'], 0, 1)
    # 합쳐서 줄이기
    me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], F.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(F)); o = bpy.data.objects.new('m', me); sc.collection.objects.link(o); ul = me.uv_layers.new(name='uv'); ul.data.foreach_set('uv', U.reshape(-1)); used = np.nonzero(W.max(0) > .01)[0]
    for b_ in used:
        vg = o.vertex_groups.new(name=str(b_)); 
        for i in np.nonzero(W[:, b_] > .01)[0]: vg.add([int(i)], float(W[i, b_]), 'REPLACE')
    n0 = len(F)
    if n0 > c['tris'] * .72:
        md = o.modifiers.new('w', 'WELD'); md.merge_threshold = np.ptp(V, 0).max() * 1e-5; md = o.modifiers.new('d', 'DECIMATE'); md.ratio = c['tris'] * .72 / n0; md.use_collapse_triangulate = True; me = bpy.data.meshes.new_from_object(o.evaluated_get(dg())); vgn = [int(g.name) for g in o.vertex_groups]
    else: vgn = [int(g.name) for g in o.vertex_groups]
    me.calc_loop_triangles(); me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(60); me.calc_normals_split(); V = np.zeros((len(me.vertices), 3)); me.vertices.foreach_get('co', V.ravel()); lv = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', lv); ln = np.zeros((len(lv), 3)); me.loops.foreach_get('normal', ln.ravel()); uv = np.zeros((len(lv), 2)); me.uv_layers[0].data.foreach_get('uv', uv.ravel()); W2 = np.zeros((len(V), nb), np.float32)
    lt = np.zeros((len(me.loop_triangles), 3), int); me.loop_triangles.foreach_get('loops', lt.ravel())
    for v in me.vertices:
        for gg in v.groups: W2[v.index, vgn[gg.group]] = gg.weight
    W2[W2.sum(1) < 1e-4, used[0]] = 1; jw = np.argsort(-W2, 1)[:, :4]; ww = np.take_along_axis(W2, jw, 1); ww[ww < .03] = 0; ww /= np.maximum(ww.sum(1, keepdims=True), 1e-6)
    keep = np.unique(jw[ww > 0]); rm = np.zeros(nb, int); rm[keep] = np.arange(len(keep)); arm.data.pose_position = 'POSE'
    # 동작
    clips = {}
    if c['rt']:
        H = np.stack([A0 @ R0[i] for i in range(len(bones))])[:, :3, 3]; clips = retarget(c['rt'], bones, H, None, par)
        if rigid: clips = {k: np.concatenate([M, np.tile(np.eye(3, 4), (len(M), len(rigid), 1, 1))], 1) for k, M in clips.items()}
    inv = np.linalg.inv(A0 @ R0); RI = {k: np.linalg.inv(v) for k, v in O0.items()}
    for cn, key in c['clips'].items():
        key, _, rng = key.partition('@'); hit = [a for a in acts if a.name.split('|')[-1].startswith(key + '_') or a.name.startswith(key + '_') or a.name == key]
        if not hit: print('  !! no clip', name, cn, key, [a.name for a in acts][:12]); continue
        for ob in bpy.data.objects:
            if ob.animation_data:
                for tk in ob.animation_data.nla_tracks: tk.mute = True
                ob.animation_data.action = None
        for a in hit:
            suf = a.name.split('|')[-1][len(key) + 1:]; ob = bpy.data.objects.get(suf) or next((x for x in bpy.data.objects if x.name.replace('.', '') == suf.replace('.', '')), None)
            if ob: ob.animation_data_create(); ob.animation_data.action = a
        if not (arm.animation_data and arm.animation_data.action): arm.animation_data_create(); arm.animation_data.action = max(hit, key=lambda a: len(a.fcurves))
        a, z = arm.animation_data.action.frame_range
        if rng: r0, r1 = map(float, rng.split('-')); a, z = a + r0 * 24, a + r1 * 24
        k = max(2, min(56, int(round((z - a) / 24 * c['fps'])) + 1)); M = []
        for f in np.linspace(a, z, k): sc.frame_set(int(f), subframe=float(f) % 1); Aw = np.array(arm.matrix_world); PB = np.stack([np.array(p.matrix) for p in arm.pose.bones]); X = (Aw @ PB) @ inv; M.append(np.concatenate([X, np.stack([np.array(r.matrix_world) @ RI[r.name] for r in rigid])]) if rigid else X)
        M = np.stack(M)[:, :, :3, :]; clips[cn] = (M, (z - a) / 24)
    rates = {}; 
    for k in list(clips):
        if isinstance(clips[k], tuple): clips[k], rates[k] = clips[k]
        else: rates[k] = (len(clips[k]) - 1) / 20
    # 제자리 걸음으로: 골반이 앞으로 흐르면 지운다
    ref = clips.get('idle', next(iter(clips.values()))); w4 = np.c_[V, np.ones(len(V))]; J = jw; 
    def posed(M): return np.einsum('vk,vkij,vj->vi', ww, M[J], w4)
    for k, M in clips.items():
        ctr = np.stack([posed(M[f])[:, :2].mean(0) for f in range(len(M))]); drift = ctr[-1] - ctr[0]
        if k in ('walk', 'run') and np.linalg.norm(drift) > .15 * np.ptp(V, 0).max(): M[:, :, :2, 3] -= (np.linspace(0, 1, len(M))[:, None] * drift)[:, None]
    P0 = posed(ref[0]); rot = Matrix.Rotation(math.radians(c['turn']), 3, 'Z'); rot = np.array(rot); P1 = P0 @ rot.T; lo, hi = np.percentile(P1[:, 2], .3), P1[:, 2].max(); s = c['h'] / (hi - lo); feet = P1[P1[:, 2] < lo + (hi - lo) * .5]; ctr = np.array([(P1[:, 0].min() + P1[:, 0].max()) / 2, (P1[:, 1].min() + P1[:, 1].max()) / 2, lo])
    G = np.eye(4); G[:3, :3] = rot * s; G[:3, 3] = -ctr * s; ax = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]]); G = ax @ G; GI = np.linalg.inv(G)
    to4 = lambda M: np.concatenate([M, np.tile([[[0, 0, 0, 1.]]], (M.shape[0], M.shape[1], 1, 1)).reshape(M.shape[0], M.shape[1], 1, 4)], 2); allM, info, at = [], {}, 0
    for k, M in clips.items(): X = (G @ to4(M[:, keep]) @ GI)[:, :, :3, :]; allM.append(X); info[k] = (at, len(X), rates[k]); at += len(X)
    nv = c['turn']; P = (np.c_[V, np.ones(len(V))] @ G.T)[:, :3]; NN = ln @ (G[:3, :3] / s).T; key = np.round(np.c_[lv, NN * 20, uv * 2048]); _, idx, inv_ = np.unique(key, axis=0, return_index=True, return_inverse=True); inv_ = inv_.reshape(-1); k = lv[idx]; I = inv_[lt.reshape(-1)]
    ls = np.linalg.norm(NN[idx], axis=1, keepdims=True); px = (np.clip(uv[idx], 0, .9999) * S).astype(int)
    # 그늘
    from mathutils.bvhtree import BVHTree
    Pp = (np.einsum('vk,vkij,vj->vi', ww, clips.get('idle', ref)[0][J], w4) @ G[:3, :3].T) + G[:3, 3]; tr = lv[lt]; bvh = BVHTree.FromPolygons([Vector(p) for p in Pp], [tuple(map(int, t)) for t in tr]); fn = np.cross(Pp[tr[:, 1]] - Pp[tr[:, 0]], Pp[tr[:, 2]] - Pp[tr[:, 0]]); N = np.zeros_like(Pp); [np.add.at(N, tr[:, j], fn) for j in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); i_ = np.arange(40) + .5; ph = np.arccos(1 - 2 * i_ / 40); th = math.pi * (1 + 5 ** .5) * i_; D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1); ao = np.ones(len(Pp)); r = c['h'] * .3
    for v in range(len(Pp)): dd = D[D @ N[v] > .08]; o_ = Vector(Pp[v] + N[v] * r * .01); ao[v] = sum(bvh.ray_cast(o_, Vector(x), r)[0] is None for x in dd) / max(1, len(dd))
    lum = atlas @ [.3, .59, .11]
    np.savez_compressed(f'{out}/{name}.npz', P=P[k].astype(np.float32), N=(NN[idx] / np.maximum(ls, 1e-6)).astype(np.float32), U=uv[idx].astype(np.float32), T=(atlas * 255).astype(np.uint8), C=np.c_[np.ones((len(k), 3)), ao[k] ** .85].astype(np.float32), M=np.tile([c['rough'], c['metal'], 0, 0], (len(k), 1)).astype(np.float32), J=rm[jw[k]].astype(np.uint8), W=ww[k].astype(np.float32), I=I.astype(np.uint32), S=1., A=np.concatenate(allM).astype(np.float32), names=list(info), info=np.array([info[k_] for k_ in info]))
    print('BEAST', name, n0, '->', len(lt), 'tris', len(k), 'v', len(keep), 'bones', at, 'frames', {a: round(float(b_[2]), 2) for a, b_ in info.items()}, 'size', np.round(np.ptp(Pp, 0), 2), round(time.time() - t0, 1), 's')
