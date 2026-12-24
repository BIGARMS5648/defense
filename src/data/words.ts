import type { L } from '../core/i18n';
import type { BossAct } from './enemies';
import type { WaveDef } from './stages';
export const WAVE_TAG: Record<WaveDef['tag'], { name: L; line: L; icon: string }> = {
  normal: { name: ['', ''], line: ['', ''], icon: '' }, rush: { name: ['돌격', 'Rush'], line: ['빠른 놈들이 몰려온다', 'Fast ones incoming'], icon: 'sprint' }, swarm: { name: ['벌떼', 'Swarm'], line: ['약하지만 엄청나게 많다', 'Weak, but so many'], icon: 'ant' },
  elite: { name: ['정예', 'Elite'], line: ['왕관 쓴 놈을 조심한다', 'Watch for the crowned one'], icon: 'crowned-skull' }, mid: { name: ['팀장급', 'Team Lead'], line: ['덩치 큰 팀장이 온다', 'A bulky team lead arrives'], icon: 'skull-mask' }, boss: { name: ['임원', 'Executive'], line: ['', ''], icon: 'crowned-skull' },
};
export const ACT_NAME: Record<BossAct, L> = { split: ['갈라진다!', 'Splitting!'], shell: ['껍데기에 숨는다', 'Hiding in its shell'], spores: ['잠 오는 포자를 모은다', 'Gathering sleepy spores'], freeze: ['한 줄을 얼리려 한다', 'About to freeze a row'], seize: ['압류 딱지를 꺼낸다', 'Reaching for seizure tags'], breath: ['불을 뿜으려 한다', 'Drawing a fiery breath'], summon: ['부하를 부른다', 'Calling for backup'], charge: ['돌진 준비! 기절시키면 끊긴다', 'Winding up a charge! Stun it'], heal: ['회복 중! 몰아쳐라', 'Healing! Hit it hard'], shuffle: ['자리를 뒤섞으려 한다', 'About to shuffle your line'], dark: ['불을 끈다. 사거리가 준다', 'Lights out: shorter range'] };
