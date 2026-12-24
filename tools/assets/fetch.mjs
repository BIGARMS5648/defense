// Downloads the Kenney CC0 kits we use from Kenney's own OpenGameArt account into assets-src/ (git-ignored).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
const OGA = 'https://opengameart.org/content/';
export const KITS = ['cube-pets', 'mini-characters', 'mini-dungeon', 'mini-arena', 'mini-forest', 'tower-defense-kit', 'castle-kit',
  'graveyard-kit', 'survival-kit', 'pirate-kit', 'nature-kit', 'food-kit', 'holiday-kit', 'space-kit-remade'];
const AUDIO = ['interface-sounds', '50-rpg-sound-effects', '51-ui-sound-effects-buttons-switches-and-clicks', '63-digital-sound-effects-lasers-phasers-space-etc', '85-short-music-jingles', 'sci-fi-sounds', '54-casino-sound-effects-cards-dice-chips'];
const root = new URL('../../assets-src/', import.meta.url).pathname;
mkdirSync(root, { recursive: true });
for (const id of [...KITS, ...AUDIO]) {
  const zip = `${root}${id}.zip`, dir = `${root}${id}`;
  if (existsSync(dir)) continue;
  if (!existsSync(zip) || statSync(zip).size < 1000) {
    const html = execFileSync('curl', ['-s', '-m', '40', OGA + id]).toString();
    const url = [...html.matchAll(/https:\/\/opengameart\.org\/sites\/default\/files\/[^"]+\.zip/g)].map(m => m[0]).pop();
    if (!url) { console.error('no zip for', id); continue; }
    execFileSync('curl', ['-s', '-m', '180', '-o', zip, url]);
  }
  mkdirSync(dir, { recursive: true });
  try { execFileSync('unzip', ['-qo', zip, '-d', dir]); } catch (e) { console.error('unzip', id, e.message); }
  console.log('ok', id);
}
