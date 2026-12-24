// Renders the app icon and every Steam store picture from the game's own models.  node tools/play/art.mjs [icon|store] [ko|en]
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { open } from './lib.mjs';
const only = process.argv[2], LANGS = process.argv[3] ? [process.argv[3]] : ['ko', 'en'], g = await open({ path: 'art.html?kind=logo', out: '/tmp/shots' }), page = async (w, h, query, file, transparent = false) => { await g.p.setViewportSize({ width: w, height: h }); await g.p.goto(g.url + 'art.html?' + query); await g.p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 }); await g.p.screenshot({ path: file, omitBackground: transparent }); };
mkdirSync('steam/store', { recursive: true });
if (only !== 'store') {
  await page(1024, 1024, 'kind=icon&fov=24', 'steam/store/_icon.png', true);
  const tile = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><clipPath id="c"><rect x="24" y="24" width="976" height="976" rx="200"/></clipPath></defs><rect x="24" y="24" width="976" height="976" rx="200" fill="#8fd0e8"/><g clip-path="url(#c)"><circle cx="512" cy="1180" r="520" fill="#7cc45a"/><circle cx="820" cy="190" r="90" fill="#fff" opacity=".65"/><circle cx="730" cy="215" r="60" fill="#fff" opacity=".65"/></g><rect x="24" y="24" width="976" height="976" rx="200" fill="none" stroke="#14304a" stroke-width="28"/></svg>');
  const full = await sharp(tile).composite([{ input: 'steam/store/_icon.png' }]).png().toBuffer(); await sharp(full).resize(512).png().toFile('desktop/icon.png'); await sharp(full).resize(256).png().toFile('steam/store/shortcut_icon_256.png'); await sharp(full).flatten({ background: '#14304a' }).resize(184).jpeg({ quality: 95 }).toFile('steam/store/app_icon_184.jpg');
}
if (only !== 'icon') for (const [name, w, h, k] of [['header_capsule_920x430', 920, 430, 'kind=wide&oy=5&os=.78&ox=69'], ['small_capsule_462x174', 462, 174, 'kind=wide&oy=10&os=.6&ox=66&z=9.5&lx=11.6&x=11.6'], ['main_capsule_1232x706', 1232, 706, 'kind=main&oy=4&os=1.3&ox=64'], ['vertical_capsule_748x896', 748, 896, 'kind=tall&oy=3&os=1.45'], ['library_capsule_600x900', 600, 900, 'kind=tall&oy=3&os=1.2'], ['library_header_920x430', 920, 430, 'kind=wide&oy=5&os=.78&ox=69']])
  for (const l of LANGS) await page(w, h, `${k}&logo=${l}`.replace(/os=([\d.]+)/, (_, v) => `os=${(+v * (l === 'en' ? 0.72 : 1)).toFixed(2)}`), `steam/store/${name}_${l}.png`);
if (only !== 'icon') { if (LANGS.includes('ko')) await page(3840, 1240, 'kind=hero', 'steam/store/library_hero_3840x1240.png'); for (const l of LANGS) await page(1280, 720, `kind=logo&logo=${l}&oy=22&os=1.75`, `steam/store/library_logo_1280x720_${l}.png`, true); }
await g.done();
