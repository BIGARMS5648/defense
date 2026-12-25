# Blender 안에서 조립법을 실제 메쉬와 뼈대, 재질로 바꾼다.
import bpy, math, numpy as np
import human as H, mats
from parts import Kit
from cast import CAST
_body = {}
def body(b, hands):
    key = str(b) + hands
    if key not in _body:
        P = H.conform(H.shape(b['sex'], b['age'], b['muscle'], b['weight'], b['extra']))
        for s, h in zip('rl', hands): P = H.curl(P, s, {'g': 'grip', 'o': 'open', 'f': 'fist'}[h])
        _body[key] = P
    return _body[key]
def kit(name):
    c = CAST[name]; k = Kit(body(c['body'], c['hands']).copy(), seed=sum(map(ord, name))); c['make'](k); k.skin(); return k
def noise(nt, scale, detail=6, rough=.6, vec=None):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; vec and nt.links.new(vec, n.inputs['Vector']); return n.outputs['Fac']
def math_(nt, op, a, b=None, clamp=False):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
    for i, v in enumerate((a, b)):
        if v is None: continue
        if hasattr(v, 'links') or hasattr(v, 'node'): nt.links.new(v, n.inputs[i])
        else: n.inputs[i].default_value = v
    return n.outputs[0]
def mix(nt, f, a, b, mode='MIX'):
    n = nt.nodes.new('ShaderNodeMixRGB'); n.blend_type = mode
    for s, v in zip(('Fac', 'Color1', 'Color2'), (f, a, b)):
        if hasattr(v, 'node'): nt.links.new(v, n.inputs[s])
        else: n.inputs[s].default_value = v if s == 'Fac' else (*v[:3], 1)
    return n.outputs[0]
def material(name, spec, skin=None):
    kind, col, rough, metal, em = spec; key = f'{name}|{col}|{skin if kind == "skin" else ""}'
    if key in bpy.data.materials: return bpy.data.materials[key]
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links.new; c = mats.lin(mats.rgb(col)); dk = tuple(x * .28 for x in c); lt = tuple(min(1, x * 1.6 + .02) for x in c)
    tc = nt.nodes.new('ShaderNodeAttribute'); tc.attribute_name = 'rest'; v = tc.outputs['Vector']; geo = nt.nodes.new('ShaderNodeNewGeometry'); ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = .09; occ = ao.outputs['AO']
    bv = nt.nodes.new('ShaderNodeBevel'); bv.samples = 3; bv.inputs['Radius'].default_value = .006; dt = nt.nodes.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; L(bv.outputs[0], dt.inputs[0]); L(geo.outputs['Normal'], dt.inputs[1]); edge = math_(nt, 'SUBTRACT', 1, dt.outputs['Value'])
    n1, n2 = noise(nt, 9, 8, .65, v), noise(nt, 60, 5, .6, v); grime = math_(nt, 'MULTIPLY', math_(nt, 'POWER', occ, 1.6), 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = .004; bump.inputs['Strength'].default_value = .35
    if kind == 'skin':
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{H.SRC}/mh/textures/{skin if skin.startswith('skin') else 'skin_' + skin}.jpg', check_existing=True); a = mix(nt, .55, t.outputs[0], (.62, .56, .52), 'MULTIPLY'); a = mix(nt, math_(nt, 'MULTIPLY', n1, .55), a, tuple(x * .35 for x in (.45, .3, .24))); base = a; L(n2, bump.inputs['Height'])
    elif kind == 'metal':
        w = math_(nt, 'MULTIPLY', math_(nt, 'POWER', math_(nt, 'MULTIPLY', edge, 9, True), .7), n1); base = mix(nt, math_(nt, 'MULTIPLY', math_(nt, 'SUBTRACT', n1, .42, True), 2.6, True), c, dk); base = mix(nt, w, base, tuple(min(1, x * 1.9 + .06) for x in c)); r = math_(nt, 'ADD', math_(nt, 'MULTIPLY', n1, .5), rough - .22, True); L(r, p.inputs['Roughness']); L(n2, bump.inputs['Height']); bump.inputs['Strength'].default_value = .18
    elif kind == 'mail':
        vr = nt.nodes.new('ShaderNodeTexVoronoi'); vr.inputs['Scale'].default_value = 95; L(v, vr.inputs['Vector']); base = mix(nt, math_(nt, 'MULTIPLY', vr.outputs['Distance'], 1.5, True), lt, dk); L(vr.outputs['Distance'], bump.inputs['Height']); bump.invert = True; bump.inputs['Strength'].default_value = .9
    elif kind in ('cloth', 'leather', 'fur', 'hair', 'wood', 'bone', 'rust'):
        base = mix(nt, math_(nt, 'MULTIPLY', math_(nt, 'SUBTRACT', n1, .35, True), 2.2, True), lt if kind in ('bone', 'rust') else tuple(x * .8 for x in c), dk if kind != 'bone' else tuple(x * .4 for x in c))
        if kind in ('leather', 'bone', 'wood'): base = mix(nt, math_(nt, 'MULTIPLY', math_(nt, 'MULTIPLY', edge, 7, True), .6), base, tuple(min(1, x * 2.3 + .03) for x in c))
        if kind == 'cloth': wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 90; wv.inputs['Distortion'].default_value = 3; L(v, wv.inputs['Vector']); L(math_(nt, 'ADD', math_(nt, 'MULTIPLY', wv.outputs['Fac'], .5), n2), bump.inputs['Height']); p.inputs['Sheen Weight'].default_value = .15
        else: L(math_(nt, 'ADD', n2, math_(nt, 'MULTIPLY', n1, 2)), bump.inputs['Height']); bump.inputs['Strength'].default_value = .6
    else: base = None; p.inputs['Base Color'].default_value = (*c, 1)
    if base is not None: b2 = mix(nt, math_(nt, 'SUBTRACT', 1, grime, True), base, tuple(x * .12 for x in c)); L(b2, p.inputs['Base Color'])
    if em: p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = em * 9
    if bump.inputs['Height'].links: L(bump.outputs[0], p.inputs['Normal'])
    return m
def build(name, arm):
    c = CAST[name]; k = kit(name); T = mats.table(c['pal']); V = np.concatenate(k.V); W = np.concatenate(k.W); S = np.concatenate(k.S); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], k.F); names = sorted(set(k.M)); idx = {n: i for i, n in enumerate(names)}
    for n in names: me.materials.append(material(n, T[n], c['body']['skin']))
    me.polygons.foreach_set('material_index', [idx[m] for m in k.M]); me.polygons.foreach_set('use_smooth', [True] * len(k.F)); uv = me.uv_layers.new(name='uv'); U = np.zeros((len(me.loops), 2), np.float32); p = 0
    for f, u in zip(k.F, k.uv):
        if u is not None: U[p:p + len(f)] = u
        p += len(f)
    uv.data.foreach_set('uv', U.ravel()); a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', V.astype(np.float32).ravel()); a = me.attributes.new('sway', 'FLOAT', 'POINT'); a.data.foreach_set('value', S.astype(np.float32)); me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(38); me.validate()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    for i, b in enumerate(H.UB):
        g = o.vertex_groups.new(name=b); w = np.round(W[:, i], 2)
        for q in np.unique(w[w > .02]): g.add(np.nonzero(w == q)[0].tolist(), float(q), 'REPLACE')
    if arm: md = o.modifiers.new('arm', 'ARMATURE'); md.object = arm; md.use_deform_preserve_volume = False; o.parent = arm
    o['tris'] = sum(len(f) - 2 for f in k.F); return o
