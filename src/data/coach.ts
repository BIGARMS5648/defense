// Tutorial bubbles. Each appears once per profile, waits for its moment and ends when the player has done the thing.
import type { Battle } from '../sim/battle';
import { grooveCap, levelCost } from '../sim/battle';
import type { L10n } from '../sim/types';
import { L } from './dsl';
export interface Coach { id: string; stage?: string; who: string; text: L10n; at: string; pause?: boolean; when(b: Battle): boolean; done(b: Battle, age: number): boolean }
const front = (b: Battle) => b.stacks.find(s => s.team === 0 && !s.cart && s.units.length < b.rules.stackMax && s.x > 2.5);
export const COACH: Coach[] = [
  { id: 'drag', stage: '1-1', who: 'cat', at: '.card', pause: true, text: L('카드를 끌어서 길 위에 놓아 보세요. 카드를 누르고 길을 눌러도 됩니다.', 'Drag a card onto the road. You can also click a card, then click the road.'), when: b => b.t > 0.5, done: b => b.stats.deployed > 0 },
  { id: 'stack', stage: '1-1', who: 'dog', at: 'stack', pause: true, text: L('이번엔 먼저 나간 친구의 머리 위에 놓아 보세요!', 'Now drop one right on top of the friend already out there!'), when: b => !!front(b) && b.cards.every(c => c.cd <= 0 && b.groove >= c.cost), done: b => b.stats.maxFloors >= 2 },
  { id: 'roles', stage: '1-1', who: 'donkey', at: '', text: L('맨 아래는 다리, 맨 위는 머리예요. 다리가 맞아 주는 동안 머리가 멀리 때려요. 다리가 쓰러지면 위 친구들이 와르르 내려와 이어 싸웁니다.', 'The bottom one is the legs, the top one is the head. Legs take the hits while the head strikes from afar. If the legs go down, everyone above drops and keeps fighting.'), when: b => b.stats.maxFloors >= 2 && b.t > 6, done: (_, a) => a > 11 },
  { id: 'stage', stage: '1-1', who: 'cat', at: '.up', text: L('흥이 남네요. 무대를 키우면 흥이 더 빨리 차고 더 많이 모여요.', 'We have groove to spare. Grow the stage to earn it faster and hold more.'), when: b => b.t > 22 && b.groove >= levelCost(b), done: (b, a) => b.lv > 1 || a > 14 },
  { id: 'three', stage: '1-2', who: 'chick', at: '', text: L('세 층을 다 채워 보세요. 같은 악기군 셋이면 유니즌으로 공격이, 모두 다른 악기군이면 화음으로 버티는 힘이 올라요.', 'Try filling all three floors. Three of the same section play in unison and hit harder. Three different sections make a chord and last longer.'), when: b => b.t > 2, done: (b, a) => b.stats.maxFloors >= 3 || a > 16 },
  { id: 'baton', stage: '1-2', who: 'cat', at: '.skill', text: L('지휘봉이 찼어요. 천둥 북을 치면 적이 모두 밀려나고 기절합니다.', 'The baton is charged. Thunder Drum shoves every foe back and stuns them.'), when: b => b.gauge >= 35 && b.stacks.some(s => s.team === 1), done: (b, a) => b.stats.maestro > 0 || a > 14 },
  { id: 'lanes', stage: '1-4', who: 'dog', at: '', text: L('길이 둘이에요! 가운데 무대에 먼저 서면 우리 깃발이 올라가고 흥이 더 빨리 차요.', 'Two roads! Stand on the stage in the middle to raise our flag and gain groove faster.'), when: b => b.t > 1, done: (b, a) => b.stats.flags > 0 || a > 14 },
  { id: 'weak', stage: '1-5', who: 'pig', at: '', text: L('적마다 약한 소리가 있어요. 망치 일꾼은 타악에 약하고 현악은 잘 버텨요. 적 위에 포인터를 올리면 보여요.', 'Every foe has a sound it is weak to. Hammer Workers hate percussion but shrug off strings. Hover over a foe to see.'), when: b => b.stacks.some(s => s.units.some(u => u.def.id === 'worker')), done: (_, a) => a > 12 },
  { id: 'bomb', stage: '1-6', who: 'cow', at: '', text: L('폭탄통이에요! 닿으면 터져서 탑이 통째로 흩어져요. 혼자 다니는 친구를 앞세워 먼저 터뜨리세요.', 'Powder barrels! They burst on contact and scatter whole towers. Send a loner ahead to set them off.'), when: b => b.stacks.some(s => s.units.some(u => u.def.id === 'barrel')), done: (_, a) => a > 12 },
  { id: 'fly', stage: '1-7', who: 'chick', at: '', text: L('까마귀는 하늘에 있어서 다리 자리에서는 닿지 않아요. 둘째 층부터 때릴 수 있어요!', "Crows fly too high for legs to reach. From the second floor up, we can hit them!"), when: b => b.stacks.some(s => s.team === 1 && s.fly), done: (_, a) => a > 12 },
  { id: 'cap', who: 'donkey', at: '.up', text: L('흥이 가득 찼어요. 더 모이지 않으니 동물을 내보내거나 무대를 키우세요.', 'Groove is full, so nothing more comes in. Send someone out or grow the stage.'), when: b => b.t > 30 && b.groove >= grooveCap(b) - 1 && b.lv < b.rules.levels, done: (b, a) => b.groove < grooveCap(b) * 0.8 || a > 8 },
];
