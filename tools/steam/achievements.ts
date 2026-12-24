/** npx tsx tools/steam/achievements.ts: 파트너 사이트에 옮겨 적을 업적 목록을 만든다. */
import { writeFileSync } from 'node:fs';
import { ACHS } from '../../src/data/achievements';
const q = (s: string): string => `"${s.replace(/"/g, '""')}"`;
writeFileSync('steam/achievements.csv', ['API name,이름,설명,Name,Description', ...ACHS.map((a) => [a.id, a.name[0], a.desc[0], a.name[1], a.desc[1]].map(q).join(','))].join('\n') + '\n');
console.log(ACHS.length);
