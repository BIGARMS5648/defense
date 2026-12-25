"""묶은 모델의 동작을 바닥과 가운데에 맞춘다(pack.py 다음에 실행, 여러 번 돌려도 결과가 같다).
받은 짐승 모델은 동작마다 바닥 높이가 다르거나 제자리에서 벗어난다. 화면의 자리와 규칙의 자리가 어긋나지 않게 고친다."""
import json, sys, numpy as np
P = sys.argv[1] if len(sys.argv) > 1 else '/home/user/defense/public/assets/models/'
d = json.load(open(P + 'models.json')); b = bytearray(open(P + 'models.bin', 'rb').read())
def arr(e, t, k): return np.frombuffer(b, t, e[1], e[0]).reshape(-1, k)
HOVER = {'insect'}; BACK = {'mummy'}; LEAP = {('dragonred', 'attack')}; FLY = {('dragonred', 'walk'): .9}; log = []
if d['bloodgolem']['clips']['idle'][1] == 56: s, n, t = d['bloodgolem']['clips']['idle']; d['bloodgolem']['clips']['idle'] = [s, 28, t / 2]
d['dragon']['clips']['walk'] = d['dragon']['clips']['attack']
for k, e in d.items():
    if k[0] == '@' or e.get('rig') or 'anim' not in e: continue
    pos = arr(e['pos'], '<f2', 4)[:, :3].astype(float); ji = arr(e['ji'], 'u1', 4); jw = arr(e['jw'], 'u1', 4) / 255.; jw = jw / jw.sum(1, keepdims=True); H = np.c_[pos, np.ones(len(pos))]
    A = arr(e['anim'], '<f2', 12).reshape(e['frames'], e['bones'], 3, 4).astype(float).copy(); done = set()
    def at(f): return np.einsum('nij,nj->ni', (A[f][ji] * jw[..., None, None]).sum(1), H)
    i0, i1, _ = e['clips']['idle']; base = float(np.median([np.percentile(at(f)[:, 1], 1) for f in range(i0, i0 + i1)]))
    for c, (s, n, t) in e['clips'].items():
        if s in done: continue
        done.add(s); Q = [at(f) for f in range(s, s + n)]; low = np.array([np.percentile(q[:, 1], 1) for q in Q]); mid = np.array([q.mean(0) for q in Q])
        if k in HOVER: A[s:s + n, :, 0, 3] -= mid[:, None, 0]; A[s:s + n, :, 2, 3] -= mid[:, None, 2]; A[s:s + n, :, 1, 3] -= mid[:, None, 1] - .75; log.append((k, c, 'hover')); continue
        if (k, c) in LEAP: z = np.where(np.abs(mid[:, 2] - mid[0, 2]) > 3, mid[:, 2] - mid[0, 2], 0); A[s:s + n, :, 2, 3] -= z[:, None]; log.append((k, c, float(z.max())))
        dy = FLY[(k, c)] - float(np.median(low)) if (k, c) in FLY else base - float(low[0] if c == 'die' else np.median(low))
        if abs(dy) > .1: A[s:s + n, :, 1, 3] += dy; log.append((k, c, round(dy, 2)))
    if k in BACK and not e.get('turned'): A[:, :, 0] *= -1; A[:, :, 2] *= -1; e['turned'] = 1; log.append((k, 'turn'))
    o, m = e['anim']; b[o:o + m * 2] = A.astype('<f2').tobytes()
open(P + 'models.bin', 'wb').write(b); json.dump(d, open(P + 'models.json', 'w'), separators=(',', ':')); print(log)
