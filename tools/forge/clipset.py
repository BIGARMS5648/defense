# 게임에 넣을 인간형 공용 동작표. 모든 용병과 인간형 적이 이 표 하나를 함께 쓴다.
import math, numpy as np, pose
from pose import get, clip, UI, rz, lerp
LOW = [UI[b] for b in UI if b.split('_')[0] in ('pelvis', 'thigh', 'calf', 'foot', 'ball')]
def still(c, k=0.): R, T = c; T = T.copy(); T[:, :2] = T[:1, :2] + (T[:, :2] - T[:1, :2]) * k; return R, T
def cat(*cs): return np.concatenate([c[0] for c in cs]), np.concatenate([c[1] for c in cs])
def loopfix(c, n=4):
    """끝을 처음 자세로 부드럽게 이어 붙인다."""
    R, T = c[0].copy(), c[1].copy(); m = len(R)
    for i in range(n): k = pose.sm((i + 1) / n); a = m - n + i; R[a] = lerp(R[a], R[0], k); T[a] = T[a] * (1 - k) + T[0] * k
    return R, T
def legs(low, up, sway=.6):
    """걷는 다리에 무기를 든 윗몸을 얹는다."""
    A, B = get(low), get(up); n = len(A[0]); R = np.stack([B[0][int(i / n * len(B[0]))] for i in range(n)]); T = A[1].copy(); R[:, LOW] = A[0][:, LOW]; pel, pb = UI['pelvis'], B[0][0][UI['pelvis']]
    for i in range(n): D = lerp(np.eye(3), A[0][i][UI['spine_02']] @ A[0].mean(0)[UI['spine_02']].T, sway); D = np.linalg.svd(D); D = D[0] @ D[2]; up_ = [j for j in range(len(UI)) if j not in LOW]; R[i][up_] = D @ R[i][up_]
    return R, T
def spin():
    R, T = get('two_sweep'); n = 17; out = []; k = int(.58 * len(R))
    for i in range(n): t = i / (n - 1); a = pose.sm(t) * 2 * math.pi; e = math.sin(min(1, t * 1.6) * math.pi / 2) if t < .7 else 1 - pose.sm((t - .7) / .3); out.append(rz(a) @ np.stack([lerp(R[0][j], R[k][j], e) for j in range(len(UI))]))
    return np.stack(out), np.repeat(T[:1], n, 0)
def half(c, step=2): return c[0][::step], c[1][::step]
def build():
    s = still; C = {
     'i_shield': s(get('Idle_Shield_Loop')), 'i_sword': s(get('Sword_Idle')), 'i_two': get('two_idle'), 'i_spear': get('spear_idle'), 'i_bow': get('bow_idle'), 'i_staff': get('staff_idle'), 'i_gun': get('gun_idle'), 'i_stand': s(get('Idle_Loop')), 'i_zombie': s(get('Zombie_Idle_Loop')),
     'w_walk': s(get('Walk_Loop')), 'w_jog': s(get('Jog_Fwd_Loop')), 'w_run': s(get('Sprint_Loop')), 'w_zombie': s(get('Zombie_Walk_Fwd_Loop')), 'w_crouch': s(get('Crouch_Fwd_Loop')), 'w_shield': legs('Walk_Loop', 'Idle_Shield_Loop'), 'w_two': legs('Walk_Loop', 'two_idle'), 'w_staff': legs('Walk_Loop', 'staff_idle'), 'w_gun': legs('Walk_Loop', 'gun_idle'), 'w_sword': legs('Jog_Fwd_Loop', 'Sword_Idle', .4),
     'a_slash': loopfix(s(get('Sword_Attack'), .3)), 'a_cut': loopfix(s(cat(get('Sword_Regular_A'), get('Sword_Regular_A_Rec')), .12)), 'a_back': loopfix(s(cat(get('Sword_Regular_B'), get('Sword_Regular_B_Rec')), .12)), 'a_chop': get('two_chop'), 'a_sweep': get('two_sweep'), 'a_stab': get('spear_stab'), 'a_bow': get('bow_shot'), 'a_gun': get('gun_shot'), 'a_cast': get('staff_cast'), 'a_raise': get('staff_raise'), 'a_throw': loopfix(s(get('OverhandThrow'), .2)), 'a_bash': loopfix(s(get('Shield_OneShot'), .3)), 'a_scratch': loopfix(s(get('Zombie_Scratch'), .2)), 'a_hook': loopfix(s(cat(get('Melee_Hook'), get('Melee_Hook_Rec')), .15)), 'a_spin': spin(),
     'hit': s(get('Hit_Chest')), 'die': s(get('Death01'), .6), 'stun': loopfix(s(get('Idle_Shield_Break'))), 'cheer': get('cheer')}
    return C
