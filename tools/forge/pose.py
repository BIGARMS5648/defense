# 뼈대 계산: 동작 표(뼈마다 회전)로 정점을 움직이고, 활 당기기처럼 원본에 없는 동작을 직접 만든다.
import os, math, numpy as np
import human as H
Z = np.load(os.environ.get('FORGE_CLIPS', f'{H.SRC}/clips.npz')); J = Z['J']; UB, UI = H.UB, H.UI; N = len(UB)
PAR = {'spine_01': 'pelvis', 'spine_02': 'spine_01', 'spine_03': 'spine_02', 'neck_01': 'spine_03', 'Head': 'neck_01'}
for s in 'lr': PAR.update({f'clavicle_{s}': 'spine_03', f'upperarm_{s}': f'clavicle_{s}', f'lowerarm_{s}': f'upperarm_{s}', f'hand_{s}': f'lowerarm_{s}', f'thigh_{s}': 'pelvis', f'calf_{s}': f'thigh_{s}', f'foot_{s}': f'calf_{s}', f'ball_{s}': f'foot_{s}'})
ORDER = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'] + [f'{b}_{s}' for s in 'lr' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball')]
def clip(n): return Z[n + '.R'].astype(float).copy(), Z[n + '.T'].astype(float).copy()
def fk(R, T):
    """뼈 회전 R(22,3,3)과 골반 이동 T에서 정점용 행렬 (22,3,4)"""
    P = np.zeros((N, 3)); P[UI['pelvis']] = J[UI['pelvis']] + T
    for b in ORDER[1:]: p = UI[PAR[b]]; i = UI[b]; P[i] = P[p] + R[p] @ (J[i] - J[p])
    M = np.zeros((N, 3, 4)); M[:, :, :3] = R; M[:, :, 3] = P - np.einsum('nij,nj->ni', R, J); return M, P
def skin(V, W, M): return np.einsum('vn,nij,vj->vi', W, M, np.c_[V, np.ones(len(V))])
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def base(d, up): d = d / np.linalg.norm(d); u = up - d * d.dot(up); u /= np.linalg.norm(u); return np.stack([d, u, np.cross(d, u)], 1)
def reach(R, T, s, target, pole, palm=None, grip=None):
    """두 마디 팔을 목표 자리로 뻗는다. pole은 팔꿈치가 향할 쪽, grip은 쥔 무기의 앞뒤 방향"""
    M, P = fk(R, T); a, b, c = (UI[f'{n}_{s}'] for n in ('upperarm', 'lowerarm', 'hand')); q = 1 if s == 'l' else -1; S = P[a]; d = target - S; l1, l2 = np.linalg.norm(J[b] - J[a]), np.linalg.norm(J[c] - J[b]); L = min(np.linalg.norm(d), (l1 + l2) * .999); d /= np.linalg.norm(d); k = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); k = max(-1, min(1, k)); pl = pole - d * d.dot(pole); pl /= np.linalg.norm(pl); E = S + d * l1 * k + pl * l1 * math.sqrt(1 - k * k); Hn = S + d * L
    rest = np.array([q, 0., 0]); ax = np.array([0, 1., 0]) # 팔꿈치는 T자세에서 뒤(+Y)를 향한다
    for i, (u, v) in ((a, (S, E)), (b, (E, Hn))): R[i] = base(v - u, pl) @ base(rest, ax).T
    R[c] = R[b] if grip is None else base(np.array(palm, float) if palm is not None else Hn - E, -np.array(grip, float)) @ base(rest, ax).T; return R
def lerp(A, B, t):
    M = A * (1 - t) + B * t; U, _, V = np.linalg.svd(M); return U @ V
def sm(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)
def track(keys, t):
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if t <= b: k = sm((t - a) / max(1e-6, b - a)); return np.array(x, float) * (1 - k) + np.array(y, float) * k
    return np.array(keys[-1][1], float)
def turn(R, names, Q):
    for b in names: R[UI[b]] = Q @ R[UI[b]]
UPPER = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'] + [f'{b}_{s}' for s in 'lr' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand')]
def made():
    """직접 만든 동작들: 활, 두손 무기, 창, 지팡이, 만세"""
    out = {}; R0, T0 = clip('Sword_Idle'); n0 = len(R0); I = clip('Idle_Loop')
    def still(i): return R0[i % n0].copy(), T0[i % n0].copy()
    def bow(t, pull, aim):
        R, T = still(int(t * 14)); Q = rz(math.radians(62)); turn(R, ['pelvis'], rz(math.radians(20))); turn(R, ['spine_01'], rz(math.radians(35))); turn(R, ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'], Q)
        for b in ('spine_01', 'spine_02', 'spine_03'): R[UI[b]] = lerp(R[UI[b]], Q if b != 'spine_01' else rz(math.radians(45)), .8)
        R[UI['clavicle_l']] = Q @ ry(-.05); R[UI['clavicle_r']] = Q; R[UI['neck_01']] = rz(.4); R[UI['Head']] = rz(math.radians(6)); M, P = fk(R, T); sh = P[UI['upperarm_l']]; hd = P[UI['Head']]
        lo = np.array([.12, -.34, -.38]); up = np.array([.03, -.53, .03]); reach(R, T, 'l', sh + lo * (1 - aim) + up * aim, np.array([1., .1, -.5]), grip=(0, .25 * (1 - aim), 1), palm=(-.15, -1, -.1)); tip = fk(R, T)[1][UI['hand_l']]
        near = tip + np.array([-.05, .16, .02]); far = hd + np.array([-.09, -.05, .045]); idle = P[UI['pelvis']] + np.array([-.3, -.05, .02]); tg = (near * (1 - pull) + far * pull) if aim > .5 else idle * (1 - aim * 2) + near * aim * 2; reach(R, T, 'r', tg, np.array([-1., .5, .1]), grip=(0, 0, 1)); return R, T
    def seq(name, dur, f): n = round(dur * 20) + 1; q = [f(i / (n - 1), i) for i in range(n)]; out[name] = (np.stack([a for a, _ in q]), np.stack([b for _, b in q]))
    seq('bow_idle', 2.0, lambda t, i: bow(t, 0, .06 + .03 * math.sin(t * 2 * math.pi)))
    seq('bow_shot', .95, lambda t, i: bow(0, 0 if t < .22 else sm((t - .22) / .3) if t < .62 else max(0, 1 - (t - .62) / .06), sm(t / .2) if t < .8 else 1 - sm((t - .8) / .2) * .92))
    def two(t, hand, tip, yaw=0., lean=0., crouch=0.):
        """양손 무기: 오른손 자리와 무기 끝 방향으로 자세를 만든다."""
        R, T = still(int(t * 14)); q = rz(yaw) @ rx(lean); turn(R, ['spine_01'], rz(yaw * .4) @ rx(lean * .4)); turn(R, ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01'], q); turn(R, ['Head'], rz(yaw * .3)); T[2] -= crouch; M, P = fk(R, T); c = P[UI['spine_03']]; h = c + q @ np.array(hand, float); d = q @ np.array(tip, float); d /= np.linalg.norm(d); reach(R, T, 'r', h, q @ np.array([-1., .6, -.4]), grip=d); reach(R, T, 'l', h - d * .3, q @ np.array([1., .5, -.5]), grip=d); return R, T
    I0 = ((-.12, -.36, -.22), (.35, -.35, 1.))
    seq('two_idle', 2.0, lambda t, i: two(t, np.array(I0[0]) + [0, 0, .012 * math.sin(t * 6.283)], I0[1]))
    K = [(0, I0[0]), (.3, (-.2, -.02, .34)), (.42, (-.2, -.02, .36)), (.56, (-.02, -.52, -.12)), (.72, (-.02, -.5, -.2)), (1, I0[0])]; D = [(0, I0[1]), (.3, (-.1, .9, .55)), (.42, (-.1, 1, .4)), (.56, (.05, -1, -.25)), (.72, (.05, -1, -.4)), (1, I0[1])]; Y = [(0, (0, 0, 0)), (.38, (-.35, -.12, 0)), (.56, (.3, .3, .06)), (.75, (.25, .28, .05)), (1, (0, 0, 0))]
    seq('two_chop', 1.05, lambda t, i: two(0, track(K, t), track(D, t), *track(Y, t)))
    K2 = [(0, I0[0]), (.32, (-.32, -.12, .02)), (.42, (-.34, -.1, .02)), (.6, (.24, -.42, -.02)), (.74, (.3, -.36, 0)), (1, I0[0])]; D2 = [(0, I0[1]), (.32, (-1, .55, .25)), (.42, (-1, .7, .25)), (.52, (-.5, -1, .05)), (.62, (1, -.6, 0)), (.74, (1, -.1, .1)), (1, I0[1])]; Y2 = [(0, (0, 0, 0)), (.4, (-.75, 0, .02)), (.6, (.6, .12, .05)), (.75, (.6, .1, .04)), (1, (0, 0, 0))]
    seq('two_sweep', 1.05, lambda t, i: two(0, track(K2, t), track(D2, t), *track(Y2, t)))
    S0 = ((-.2, -.22, -.24), (.16, -1., .3))
    seq('spear_idle', 2.0, lambda t, i: two(t, np.array(S0[0]) + [0, 0, .01 * math.sin(t * 6.283)], S0[1], -.35))
    K3 = [(0, S0[0]), (.3, (-.24, .06, -.12)), (.42, (-.12, -.56, -.06)), (.55, (-.12, -.56, -.06)), (1, S0[0])]; D3 = [(0, S0[1]), (.3, (.1, -1, .12)), (.55, (.05, -1, .0)), (1, S0[1])]; Y3 = [(0, (-.35, 0, 0)), (.3, (-.6, -.05, .02)), (.42, (.15, .22, .06)), (.55, (.15, .22, .06)), (1, (-.35, 0, 0))]
    seq('spear_stab', .8, lambda t, i: two(0, track(K3, t), track(D3, t), *track(Y3, t)))
    def staff(t, r, tip, l, yaw=0., lean=0., palm=None):
        i = int(t * (len(I[0]) - 1)); R, T = I[0][i].copy(), I[1][i].copy(); q = rz(yaw) @ rx(lean); turn(R, ['spine_01'], rz(yaw * .4) @ rx(lean * .4)); turn(R, ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01'], q); turn(R, ['Head'], rz(yaw * .3) @ rx(lean * .5)); M, P = fk(R, T); c = P[UI['spine_03']]; reach(R, T, 'r', c + q @ np.array(r, float), np.array([-1., .5, -.6]), grip=tip); reach(R, T, 'l', c + q @ np.array(l, float), np.array([1., .4, -.7]), palm=palm, grip=(0, 0, 1) if palm else None); return R, T
    SR, SL = (-.3, -.26, -.16), (.28, -.06, -.52)
    seq('staff_idle', 2.5, lambda t, i: staff(t, np.array(SR) + [0, 0, .01 * math.sin(t * 6.283)], (.03, -.06, 1), SL))
    seq('staff_cast', 1.0, lambda t, i: staff(0, track([(0, SR), (.35, (-.28, -.2, .3)), (.48, (-.28, -.18, .32)), (.6, (-.2, -.5, .05)), (.75, (-.2, -.5, .02)), (1, SR)], t), track([(0, (.03, -.06, 1)), (.45, (-.1, .4, 1)), (.6, (.0, -1, .75)), (.75, (0, -1, .7)), (1, (.03, -.06, 1))], t), track([(0, SL), (.4, (.42, -.1, .1)), (.6, (.2, -.45, .1)), (.75, (.2, -.45, .08)), (1, SL)], t), float(track([(0, 0), (.4, -.25), (.6, .25), (.75, .25), (1, 0)], t)), float(track([(0, 0), (.4, -.12), (.6, .2), (.75, .2), (1, 0)], t))))
    seq('staff_raise', 1.2, lambda t, i: staff(0, track([(0, SR), (.35, (-.3, -.24, .5)), (.75, (-.3, -.24, .52)), (1, SR)], t), (0, -.05, 1), track([(0, SL), (.35, (.4, -.2, .42)), (.75, (.42, -.2, .44)), (1, SL)], t), 0., float(track([(0, 0), (.4, -.15), (.75, -.15), (1, 0)], t))))
    seq('cheer', 1.3, lambda t, i: staff(t * .9, track([(0, SR), (.25, (-.2, -.16, .52)), (.5, (-.24, -.2, .4)), (.75, (-.2, -.16, .54)), (1, (-.22, -.18, .5))], t), (.05, -.2, 1), SL, 0, -.08))
    gR, gT = (-.26, -.42, -.1), (.17, -.3, -.12)
    def gun(t, k): 
        R, T = still(int(t * 14)); q = rz(-.5); turn(R, ['spine_01'], rz(-.2)); turn(R, ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01'], q @ rx(-k * .15)); turn(R, ['Head'], rz(-.1)); M, P = fk(R, T); c = P[UI['spine_03']]; h = c + np.array([-.13, -.3 + .1 * k, .06 + .06 * k]); reach(R, T, 'r', h, np.array([-1., .3, -.6]), grip=(0, 0, 1), palm=(0, -1, .02)); reach(R, T, 'l', h + np.array([.03, -.26, .0]), np.array([.8, .1, -1.]), grip=(1, 0, .3), palm=(-.3, -.6, .8)); return R, T
    seq('gun_idle', 2.0, lambda t, i: gun(t, 0)); seq('gun_shot', .8, lambda t, i: gun(0, 0 if t < .3 else max(0, 1 - (t - .3) / .35)))
    return out
MADE = made()
def get(n): return (MADE[n][0].copy(), MADE[n][1].copy()) if n in MADE else clip(n)
def mats(n): R, T = get(n); return np.stack([fk(R[i], T[i])[0] for i in range(len(R))])
