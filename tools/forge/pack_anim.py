# 동작표를 행렬로 바꿔 저장: python3 -I pack_anim.py 출력.npz
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np, pose, clipset
C = clipset.build(); M, info, at = [], {}, 0
for k, (R, T) in C.items(): A = np.stack([pose.fk(R[i], T[i])[0] for i in range(len(R))]); M.append(A); info[k] = (at, len(A), round((len(A) - 1) / 20, 3)); at += len(A)
np.savez_compressed(sys.argv[1], M=np.concatenate(M).astype(np.float32), names=list(info), info=np.array([info[k] for k in info])); print(at, 'frames', {k: v[2] for k, v in info.items()})
