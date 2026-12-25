// 조명과 배치를 눈으로 보는 창: /tools/dev/look.html?r=0
import { ModelStore } from '../../src/view/models';
import { loadTextures } from '../../src/view/gfx';
import { Stage } from '../../src/view/stage';
import { Rng } from '../../src/core/rng';
import { SPAWN, WALL, unitX, laneX } from '../../src/sim/field';
const q = new URLSearchParams(location.search), HS = 0.66, T0 = +(q.get('t') ?? 0.4);
const [store] = await Promise.all([ModelStore.load('/assets/models/'), loadTextures('/assets/tex/')]), S = new Stage(document.querySelector('#v')!, store); S.resize(innerWidth, innerHeight, devicePixelRatio); S.region(+(q.get('r') ?? 0)); if (q.get('z')) { S.zoomK = +q.get('z')!; S.pan = { x: +(q.get('px') ?? 0), z: +(q.get('pz') ?? 0) }; }
const cast = 'oathblade bulwark longeye halberdier standard embermage griefaxe tollkeeper cutpurse powderman bountyhunter wolfpelt hornshield frostwitch stinger deathguard gravebow reaper hexen plague bloodknight inquisitor templar sister lionking bonesovereign seraph'.split(' '), foes = 'raider deserter crossbowman cultist zombie skeleton hollow ghoul orc goblin werewolf spider magmahound brute necromancer wraith insect gargoyle bloater troll'.split(' ');
await store.ready([...cast, ...foes, 'dragonred', 'orcchief', 'bloodgolem']);
let t = T0, last = 0; const draw = (now: number): void => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!q.has('still')) t += dt; S.begin(); S.update(dt); const A = S.actors, r = new Rng(5);
  for (let i = 0; i < 8; i++) A.push(i === 3 || i === 6 ? 'wall_b' : 'wall_a', { x: (i - 3.5) * 1.3, y: 0, z: -WALL, rot: 0, s: 0.66, clip: 'i_stand', t: 0 });
  cast.forEach((id, i) => { const c = i % 9, row = Math.floor(i / 9); A.push(id, { x: unitX(c), y: 0, z: -row - 0.6, rot: Math.PI, s: HS, clip: 'i_sword', t: t + i * 0.3 }); });
  for (let i = 0; i < 46; i++) { const m = foes[r.int(foes.length)], k = store.get(m), human = !!k.clips['w_walk'], h = k.h; A.push(m, { x: laneX(r.int(17)), y: 0, z: -r.range(WALL + 1.2, SPAWN), rot: r.range(-0.2, 0.2), s: HS, clip: human ? 'w_walk' : 'walk', t: t + i * 0.37 }); void h; }
  A.push('orcchief', { x: 0.4, y: 0, z: -13.6, rot: 0, s: HS * 1.35, clip: 'walk', t }); for (const f of S.world.fires) S.fx.push(S.atlas.shape('fire2'), f.x, f.y + f.s * 0.4, f.z, f.s * 0.75, f.s, { add: 0.7 });
  S.render(); (window as unknown as { ready: number }).ready = ((window as unknown as { ready: number }).ready ?? 0) + 1; requestAnimationFrame(draw);
}; requestAnimationFrame(draw); (window as unknown as { S: Stage }).S = S;
