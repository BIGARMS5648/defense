import type { L } from '../core/i18n';
import type { BossAct } from './enemies';
import type { WaveTag } from './stages';
export const WAVE_TAG: Record<WaveTag, { name: L; line: L; icon: string }> = {
  normal: { name: ['', ''], line: ['', ''], icon: '' }, rush: { name: ['돌격', 'Rush'], line: ['빠른 적이 두 문으로 나뉘어 달려온다', 'Fast foes split across two gates'], icon: 'sprint' }, swarm: { name: ['쇄도', 'Flood'], line: ['약한 적이 모든 문에서 쏟아진다', 'Weak foes pour from every gate'], icon: 'ant' },
  elite: { name: ['정예', 'Elite'], line: ['특성을 지닌 정예가 앞장선다', 'An elite with its own traits leads them'], icon: 'crowned-skull' }, mid: { name: ['정예 부대', 'Vanguard'], line: ['정예가 부하를 이끌고 온다', 'Elites arrive with an escort'], icon: 'skull-mask' },
  siege: { name: ['공성', 'Siege'], line: ['공성추가 길 위의 시설을 부수며 온다', 'A ram crushes every work in its path'], icon: 'battering-ram' }, boss: { name: ['군주', 'Lord'], line: ['', ''], icon: 'crowned-skull' },
};
/** 군주가 큰 기술을 준비할 때 뜨는 경고. 무엇을 하면 되는지까지 말해 준다. */
export const ACT_NAME: Record<BossAct, L> = {
  split: ['몸이 갈라진다', 'It splits apart'], shell: ['몸을 굳힌다. 피해가 거의 들지 않는다', 'Hardening: almost no damage gets through'], spores: ['포자를 모은다. 표시된 칸을 비워라', 'Gathering spores. Clear the marked cells'], freeze: ['한 줄을 얼리려 한다. 옮겨라', 'About to freeze a row. Move'],
  seize: ['사슬을 던지려 한다. 묶이면 눌러서 풀어라', 'Throwing chains. Tap the bound to free them'], breath: ['불길을 들이마신다. 표시된 앞줄에 방패를 세워라', 'Drawing breath. Put guards in the marked cells'], slam: ['내리치려 한다. 표시된 앞줄에 방패를 세워라', 'Winding up a slam. Put guards in the marked cells'],
  summon: ['부하를 부른다', 'Calling its host'], charge: ['돌진하려 한다. 기절시키면 끊긴다', 'About to charge. A stun breaks it'], heal: ['상처를 메우고 있다. 몰아쳐라', 'Closing its wounds. Hit it hard'], shuffle: ['진형을 뒤섞으려 한다', 'About to scramble your line'], dark: ['불빛을 삼킨다. 사거리가 준다', 'Swallowing the light: shorter range'],
  rally: ['군대를 다그친다. 6초 동안 빨라진다', 'Driving its army on: faster for 6s'], silence: ['입을 막으려 한다. 표시된 칸은 기술을 못 쓴다', 'Marked cells will be silenced'], stampede: ['한쪽 문으로 떼가 몰려온다', 'A stampede is coming through one gate'], raisedead: ['쓰러진 것들을 일으키려 한다', 'Raising the fallen'], meteor: ['하늘에서 불덩이가 떨어진다. 표시된 칸을 비워라', 'Fire falls from the sky. Clear the marked cells'],
};
