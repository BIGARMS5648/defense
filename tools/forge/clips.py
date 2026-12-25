# 동작 뽑기 (Blender): UAL 1, 2의 동작을 22개 뼈의 회전 행렬로 저장한다. blender -b -P clips.py -- 출력.npz
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy, numpy as np, rig, human as H
FPS = 20
(a2, c2), (a1, c1) = rig.load(); out = {}; sc = bpy.context.scene; sc.render.fps = 30
inv = {b: 'DEF-' + rig.M1[b] for b in H.UB}
def grab(arm, name, act):
    arm.animation_data_create(); arm.animation_data.action = act; f0, f1 = act.frame_range; n = max(2, round((f1 - f0) / 24 * FPS) + 1); nm = {b: (b if b in arm.data.bones else inv[b]) for b in H.UB}; R = np.zeros((n, len(H.UB), 3, 3), np.float32); T = np.zeros((n, 3), np.float32)
    for i in range(n):
        f = f0 + (f1 - f0) * i / (n - 1); sc.frame_set(int(f), subframe=f - int(f)); bpy.context.view_layer.update()
        for j, b in enumerate(H.UB):
            pb = arm.pose.bones[nm[b]]; M = arm.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted() @ arm.matrix_world.inverted(); R[i, j] = np.array(M.to_3x3().normalized())
            if b == 'pelvis': J = arm.matrix_world @ pb.bone.head_local; T[i] = np.array(M @ J) - np.array(J)
    out[name + '.R'] = R; out[name + '.T'] = T
for k, v in c2.items(): grab(a2, k, v)
for k, v in c1.items(): k = k.replace('_Rig', ''); k in c2 or grab(a1, k, v)
J = np.array([np.array(a2.matrix_world @ a2.data.bones[b].head_local) for b in H.UB]); out['J'] = J; np.savez_compressed(sys.argv[-1], **out); print('CLIPS', len(out) // 2, sc.render.fps)
