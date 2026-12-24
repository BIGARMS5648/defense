// Writes the files Steam and the shipped build need from the game's own data: licenses.txt, the achievement table and the content counts.
//   npx tsx tools/steam/prepare.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { ACHIEVEMENTS, MUTATORS, TRIALS } from '../../src/data/meta';
import { PET_LIST } from '../../src/data/pets';
import { FOE_LIST } from '../../src/data/foes';
import { RECIPES } from '../../src/data/recipes';
import { ENCORES, RELICS } from '../../src/data/relics';
import { REGIONS, STAGES } from '../../src/data/stages';
import { EVENTS } from '../../src/meta/tour';
const lib = (n: string) => readFileSync(`node_modules/${n}/LICENSE`, 'utf8').trim(), line = '\n\n' + '='.repeat(78) + '\n';
writeFileSync('public/licenses.txt', ['Bremen Tumble uses the following work.\n\n3D models and sound effects: Kenney (https://kenney.nl), Creative Commons Zero 1.0\nhttps://creativecommons.org/publicdomain/zero/1.0/', ...[['Font: Jua', '@fontsource/jua'], ['Font: Gowun Dodum', '@fontsource/gowun-dodum'], ['three.js', 'three'], ['Electron', 'electron'], ['steamworks.js', 'steamworks.js']].map(([t, n]) => `${t}\n\n${lib(n)}`)].join(line) + '\n');
const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
writeFileSync('steam/achievements.csv', '\ufeff' + ['API name,Name (English),Description (English),Name (Korean),Description (Korean),Icon,Icon (locked)', ...ACHIEVEMENTS.map(a => [a.id, a.name.en, a.desc.en, a.name.ko, a.desc.ko, `achievements/${a.id}.jpg`, `achievements/${a.id}_locked.jpg`].map(q).join(','))].join('\r\n') + '\r\n');
console.log(JSON.stringify({ regions: REGIONS.length, stages: STAGES.length, pets: PET_LIST.length, evolutions: PET_LIST.length * 2, foes: FOE_LIST.length, bosses: STAGES.filter(s => s.boss).length, combos: RECIPES.length, relics: RELICS.length, encores: ENCORES.length, trials: TRIALS.length, mutators: MUTATORS.length, events: EVENTS.length, achievements: ACHIEVEMENTS.length }));
