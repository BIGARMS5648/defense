# UAL 골격을 불러오고, 두 묶음의 동작을 같은 골격에서 쓸 수 있게 한다.
import bpy, math, os
from mathutils import Vector, Matrix, Quaternion
SRC = os.environ.get('FORGE_SRC', '/home/user/assets-src')
M1 = {'pelvis': 'hips', 'spine_01': 'spine.001', 'spine_02': 'spine.002', 'spine_03': 'spine.003', 'neck_01': 'neck', 'Head': 'head'}
for s, S in (('l', 'L'), ('r', 'R')): M1.update({f'clavicle_{s}': f'shoulder.{S}', f'upperarm_{s}': f'upper_arm.{S}', f'lowerarm_{s}': f'forearm.{S}', f'hand_{s}': f'hand.{S}', f'thigh_{s}': f'thigh.{S}', f'calf_{s}': f'shin.{S}', f'foot_{s}': f'foot.{S}', f'ball_{s}': f'toe.{S}'})
def load():
    bpy.ops.wm.read_factory_settings(use_empty=True); out = []
    for f in ('ual2/UAL2_Standard.glb', 'ual1/AnimationLibrary_Godot_Standard.glb'):
        old = set(bpy.data.objects); oa = set(bpy.data.actions); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{f}'); new = [o for o in bpy.data.objects if o not in old]; arm = next(o for o in new if o.type == 'ARMATURE')
        for o in new:
            if o.type == 'MESH': bpy.data.objects.remove(o)
        ac = {}
        for a in bpy.data.actions:
            if a not in oa: ac[a.name.split('_Armature')[0].split('|')[-1]] = a; a.use_fake_user = True
        for t in list(arm.animation_data.nla_tracks) if arm.animation_data else []: arm.animation_data.nla_tracks.remove(t)
        arm.data.pose_position = 'POSE'; out.append((arm, ac))
    return out
