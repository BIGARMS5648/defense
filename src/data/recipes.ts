import type { RecipeDef } from '../sim/battle';
import type { Eff } from '../sim/types';
import { L, fl, hit, inflict, st, tick, vs } from './dsl';
// need is listed bottom → top. Ordered recipes must match that exact order.
const R = (id: string, ko: string, en: string, need: string, eff: Eff[], ordered = false): RecipeDef => ({ id, name: L(ko, en), need: need.split(' '), eff, ordered });
export const RECIPES: RecipeDef[] = [
  R('bremen', '브레멘 음악대', 'Town Musicians', 'donkey dog cat', [st('atk', 0.5, 'stack'), st('dr', 0.15, 'stack'), tick(7, { a: 'status', st: 'stun', d: 0.9, r: 4 })], true),
  R('rooster', '새벽을 여는 탑', 'Break of Dawn', 'donkey cat chick', [st('range', 0.2, 'stack'), vs('undead', 0.6, 'stack'), vs('flying', 0.6, 'stack')], true),
  R('backyard', '앞마당 삼총사', 'Backyard Trio', 'dog cat chick', [st('atk', 0.25, 'stack'), st('hp', 0.25, 'stack')]),
  R('catdog', '앙숙 듀엣', 'Frenemies', 'dog cat', [st('aspd', 0.2, 'stack')]),
  R('farm', '농장의 아침', 'Farm Morning', 'cow pig chick', [tick(4, { a: 'groove', v: 8 }), st('regen', 0.015, 'stack')]),
  R('stampede', '우당탕 질주', 'Stampede', 'hog bunny', [st('spd', 0.35, 'stack'), hit({ p: 0.25, kb: 1.6, to: 'stack' })]),
  R('savanna', '사바나 심포니', 'Savanna Symphony', 'elephant giraffe lion', [st('atk', 0.35, 'stack'), st('range', 0.15, 'stack'), tick(9, { a: 'status', st: 'weak', d: 5, v: 0.4, r: 6 })]),
  R('watchtower', '망루', 'Watchtower', 'elephant giraffe', [st('range', 0.2, 'stack'), st('dr', 0.08, 'stack')], true),
  R('fortress', '코끼리 요새', 'Elephant Fortress', 'elephant panda giraffe', [st('dr', 0.18, 'stack'), st('atk', 0.25, 'stack'), fl('steady', 'stack')], true),
  R('jungle', '정글 난장판', 'Jungle Jam', 'monkey parrot tiger', [st('crit', 0.2, 'stack'), st('splash', 0.35, 'stack')]),
  R('bananasplit', '바나나 투척대', 'Banana Battery', 'monkey monkey', [st('aspd', 0.25, 'stack'), st('range', 0.1, 'stack')]),
  R('northpole', '북극 특급', 'Polar Express', 'penguin snowtiger', [inflict('freeze', 0.15, 1.4, undefined, 'stack'), vs('frost', 0.5, 'stack')]),
  R('icefire', '얼음과 불의 왈츠', 'Waltz of Ice and Fire', 'penguin fox', [inflict('break', 0.4, 3, undefined, 'stack'), st('atk', 0.2, 'stack')]),
  R('aurora', '오로라 협주곡', 'Aurora Concerto', 'penguin fox snowtiger', [st('atk', 0.45, 'stack'), inflict('freeze', 0.15, 1.2, undefined, 'stack'), inflict('burn', 0.3, 3, 0.4, 'stack')]),
  R('moonhowl', '달밤의 하울링', 'Moonlit Howl', 'wolf cat crow', [vs('undead', 0.6, 'stack'), st('crit', 0.2, 'stack'), st('leech', 0.1, 'stack')]),
  R('pack', '늑대 무리', 'Wolf Pack', 'wolf wolf wolf', [st('atk', 0.45, 'stack'), st('spd', 0.25, 'stack'), st('aspd', 0.2, 'stack')]),
  R('huntingparty', '사냥 축제', 'Hunting Party', 'dog wolf', [vs('beast', 0.5, 'stack'), st('spd', 0.15, 'stack')]),
  R('garden', '꽃밭 소풍', 'Garden Picnic', 'caterpillar bee', [inflict('poison', 0.35, 5, 0.35, 'stack'), st('aspd', 0.12, 'stack')]),
  R('honeymilk', '꿀우유 한 잔', 'Milk and Honey', 'cow bee', [tick(3, { a: 'heal', v: 0.05 }), st('aspd', 0.12, 'stack')]),
  R('springwaltz', '봄의 왈츠', 'Spring Waltz', 'cow caterpillar bee', [tick(5, { a: 'heal', v: 0.05, who: 'lane' }), inflict('poison', 0.4, 5, 0.4, 'stack'), st('hp', 0.2, 'stack')]),
  R('piratecrew', '해적 앵무단', 'Parrot Pirates', 'hog monkey parrot', [vs('pirate', 0.6, 'stack'), hit({ p: 0.3, coin: 4, to: 'stack' }), st('atk', 0.2, 'stack')]),
  R('aquarium', '수족관 콘서트', 'Aquarium Concert', 'elephant fish penguin', [fl('swim', 'stack'), inflict('slow', 0.5, 3, 0.4, 'stack'), st('hp', 0.25, 'stack')]),
  R('bubblebath', '비누방울 목욕', 'Bubble Bath', 'fish pig', [tick(4, { a: 'cleanse' }), st('regen', 0.02, 'stack')]),
  R('piggybank', '황금 돼지저금통', 'Golden Piggy', 'pig pig pig', [tick(3, { a: 'groove', v: 14 }), st('bounty', 0.6, 'stack')]),
  R('crowsnest', '까마귀 둥지', "Crow's Nest", 'giraffe crow', [inflict('mark', 0.5, 4, undefined, 'stack'), st('range', 0.12, 'stack')], true),
  R('blackwhite', '흑과 백', 'Black and White', 'panda crow penguin', [st('dr', 0.15, 'stack'), inflict('break', 0.35, 4, undefined, 'stack'), st('atk', 0.2, 'stack')]),
  R('zoo', '동물원 탈출', 'Zoo Break', 'panda giraffe elephant', [st('spd', 0.4, 'stack'), st('atk', 0.3, 'stack')]),
  R('kings', '백수의 왕좌', 'Throne of Beasts', 'tiger lion', [st('atk', 0.2, 'lane'), st('critDmg', 0.4, 'stack')]),
  R('tigercave', '호랑이 굴', "Tiger's Den", 'tiger snowtiger', [st('crit', 0.25, 'stack'), st('leech', 0.12, 'stack')]),
  R('rabbitmoon', '달토끼', 'Moon Rabbit', 'bunny unicorn', [st('aspd', 0.25, 'stack'), vs('alien', 0.5, 'stack')]),
  R('fable', '토끼와 거북이는 없다', 'The Hare and the Snail', 'bunny caterpillar', [st('spd', 0.2, 'stack'), st('dodge', 0.12, 'stack')]),
  R('sweetdreams', '달콤한 꿈', 'Sweet Dreams', 'panda cow fox', [vs('sweet', 0.6, 'stack'), tick(8, { a: 'status', st: 'sleep', d: 2, r: 4 })]),
  R('operahouse', '오페라 하우스', 'Opera House', 'lion chick parrot', [st('atk', 0.18, 'all'), fl('unsilence', 'stack')]),
  R('heavymetal', '헤비메탈', 'Heavy Metal', 'hog panda monkey', [vs('armored', 0.6, 'stack'), hit({ p: 0.15, topple: 1, to: 'stack' }), st('atk', 0.2, 'stack')]),
  R('rainbow', '무지개 다리', 'Rainbow Bridge', 'elephant cow unicorn', [tick(4, { a: 'heal', v: 0.05, who: 'all' }), st('hp', 0.3, 'stack'), fl('unsilence', 'stack')]),
  R('grandfinale', '그랜드 피날레', 'Grand Finale', 'donkey lion unicorn', [st('atk', 0.6, 'stack'), st('aspd', 0.2, 'stack'), vs('boss', 0.4, 'stack'), tick(6, { a: 'gauge', v: 4 })], true),
];
export const RECIPE: Record<string, RecipeDef> = Object.fromEntries(RECIPES.map(r => [r.id, r]));
