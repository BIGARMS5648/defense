import * as THREE from 'three';
import { DT, createBattle, drain, step } from '../sim/battle';
import { POLICIES, makeBot } from '../sim/bot';
import { STAGE } from '../data/stages';
import { content, setup } from '../../tools/balance/lab';
import { loadPack } from '../view/pack';
import { BattleView } from '../view/battleView';
const q = new URLSearchParams(location.search), id = q.get('s') ?? '1-6', T = +(q.get('t') ?? 40);
await loadPack('/pack/'); const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
const b = createBattle(setup(STAGE[id], 3, undefined, q.has('hard')), content), bot = makeBot(POLICIES[0]), v = new BattleView(b, { quality: 2, shake: 1, numbers: true, sound: () => {} }); v.resize(innerWidth, innerHeight, 0.2); drain(b);
while (b.t < T && !b.over) { if (b.tick % 6 === 0) bot(b); step(b); v.stepped(); const e = drain(b); if (b.t > T - 5) { v.events(e); v.update(DT, 1); } } if (q.has('end')) { b.enemyHp = 0; for (let i = 0; i < 24; i++) { step(b); v.stepped(); v.events(drain(b)); v.update(DT, 1); } }
r.render(v.scene, v.cam); console.warn(JSON.stringify({ t: b.t, over: b.over, win: b.win, stacks: b.stacks.length, calls: r.info.render.calls, tris: r.info.render.triangles })); document.title = 'ready';
