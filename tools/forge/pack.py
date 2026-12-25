# 구운 모델을 게임이 읽는 한 묶음으로: python3 -I pack.py 구운폴더 public/assets/models
import sys, os, json, re; sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]; HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(out, exist_ok=True); buf = bytearray(); idx = {}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return [o, a.size]
f16 = lambda a: a.astype(np.float16).view(np.uint16)
A = np.load('/home/user/assets-src/anim.npz'); M = A['M']; M = M.reshape(len(M), -1, 4); ax = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]]); axi = np.linalg.inv(ax); B = np.zeros((len(M), M.shape[1] // 3, 4, 4)); B[..., :3, :] = M.reshape(len(M), -1, 3, 4); B[..., 3, 3] = 1; B = (ax @ B @ axi)[:, :, :3, :]
idx['@human'] = dict(bones=B.shape[1], frames=len(B), anim=put(f16(B.reshape(-1))), clips={n: [int(i[0]), int(i[1]), float(i[2])] for n, i in zip(A['names'], A['info'])})
names = re.findall(r"^@C\('(\w+)'", open(f'{HERE}/cast.py').read(), re.M) + re.findall(r"^b\('(\w+)'", open(f'{HERE}/beasts.py').read(), re.M); extra = sys.argv[3].split(',') if len(sys.argv) > 3 else []
if os.path.isdir(f'{src}/props'): names += sorted('props/' + f[:-4] for f in os.listdir(f'{src}/props') if f.endswith('.npz'))
tri = 0
for n in names:
    z = np.load(f'{src}/{n}.npz'); id_ = n.split('/')[-1]; v = len(z['P']); P = np.c_[z['P'], np.ones(v)]; e = dict(n=v, pos=put(f16(P)), nor=put((np.c_[z['N'], np.zeros(v)] * 127).round().astype(np.int8)), col=put((np.clip(z['C'], 0, 1) * 255).round().astype(np.uint8)), mat=put((np.clip(z['M'], 0, 1) * 255).round().astype(np.uint8)))
    if 'L' in z: e['lay'] = put(z['L'])
    I = z['I']; e['i32'] = int(v > 65535); e['idx'] = put(I.astype(np.uint32 if v > 65535 else np.uint16)); tri += len(I) // 3
    if 'J' in z: w = np.round(z['W'] * 255); w[:, 0] += 255 - w.sum(1); e['ji'] = put(z['J']); e['jw'] = put(np.clip(w, 0, 255).astype(np.uint8))
    if 'T' in z: Image.fromarray(z['T'][::1]).save(f'{out}/{id_}.webp', quality=86, method=6); e['tex'] = f'{id_}.webp'; e['uv'] = put(f16(z['U']))
    if 'A' in z: a = z['A']; e.update(bones=a.shape[1], frames=len(a), anim=put(f16(a.reshape(-1))), clips={k: [int(i[0]), int(i[1]), float(i[2])] for k, i in zip(z['names'], z['info'])})
    elif 'J' in z: e['rig'] = '@human'
    Q = z['P']
    if 'A' in z or 'J' in z:
        a = z['A'][0] if 'A' in z else B[int(A['info'][list(A['names']).index('i_stand')][0])]; Q = np.einsum('vk,vkij,vj->vi', z['W'], a[z['J']], P)
    e['h'] = round(float(Q[:, 1].max()), 3); e['w'] = round(float(np.percentile(np.abs(Q[:, [0, 2]]).max(1), 97)), 3)
    e['s'] = round(float(z['S']), 3) if 'S' in z else 1; lo, hi = z['P'].min(0), z['P'].max(0); e['min'], e['max'] = [round(float(x), 3) for x in lo], [round(float(x), 3) for x in hi]; idx[id_] = e
open(f'{out}/models.bin', 'wb').write(buf); json.dump(idx, open(f'{out}/models.json', 'w'), separators=(',', ':')); print(len(idx) - 1, 'models', round(len(buf) / 1e6, 2), 'MB', tri, 'tris')
