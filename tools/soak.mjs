// 단계 전체를 네 갈래로 나눠 동시에 돌린다. 하나라도 오류가 나면 실패로 끝난다.
import { spawn } from 'node:child_process';
const codes = await Promise.all([0, 1, 2, 3].map((i) => new Promise((ok) => spawn(process.execPath, ['tools/dev/soak.mjs', String(i), '4'], { stdio: 'inherit' }).on('close', ok))));
process.exit(codes.some(Boolean) ? 1 : 0);
