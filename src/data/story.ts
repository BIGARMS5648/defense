import type { L } from '../core/i18n';
/** 이야기 한 토막. who는 화면에 서는 인물(국왕, 점복이, 용병, 보스). */
export interface Line { who: string; say: L; act?: string }
export interface Scene { id: string; region: number; cast: [string, string]; lines: Line[] }
export const NAMES: Record<string, L> = { king: ['국왕 전하', 'His Majesty'], fortune: ['점복이', 'Fortuna the Fixer'] };
const l = (who: string, ko: string, en: string, act?: string): Line => ({ who, say: [ko, en], act });
const s = (id: string, region: number, cast: [string, string], ...lines: Line[]): Scene => ({ id, region, cast, lines });
/** 열쇠: 'open:단계'는 그 단계를 처음 시작할 때, 'won:단계'는 처음 이겼을 때. */
export const SCENES: Record<string, Scene> = {
  'open:1-1': s('open:1-1', 0, ['king', 'fortune'],
    l('king', '점복이 선생, 큰일이오. 왕국의 결계가 꺼졌소!', 'Fortuna, disaster! The kingdom ward has gone out!', 'sad'),
    l('fortune', '꺼진 게 아니라 끊긴 거예요. 월세가 석 달 밀리셨던데요.', "It wasn't out. It was cut off. You are three months behind on rent."),
    l('king', '…결계가 월세였소?', '...The ward was a rental?', 'hit'),
    l('fortune', '계약서 안 읽으셨죠? 집주인이 마왕 캐피탈이에요. 이제 추심부가 직접 올 거예요.', 'You never read the lease, did you? The landlord is Demon Capital. Their collectors are on the way.'),
    l('king', '병사는 지난달에 다 내보냈는데! 남은 게 금화 예순 냥뿐이오!', 'But I let every soldier go last month! All I have is sixty gold!', 'sad'),
    l('fortune', '그 돈이면 떨이 용병은 부르죠. 누가 올지는 뽑기지만… 팔자는 제가 고쳐 드릴게요.', 'Enough for clearance mercenaries. Who shows up is a gamble, but their fate? That I can fix.', 'cheer')),
  'won:1-1': s('won:1-1', 0, ['king', 'fortune'],
    l('king', '막았소! 우리가 막았소!', 'We held! We actually held!', 'cheer'), l('fortune', '한 고개 넘으셨네요. 아직 서른다섯 고개 남았고요.', 'One pass down. Thirty-five to go.'), l('king', '…그렇게 많이 밀렸소?', '...I owe that much?', 'hit'), l('fortune', '이겼다는 소문이 났는지 이력서가 왔어요. 용병단에서 한 명 뽑아 보세요.', 'Word got out that we won. Résumés are coming in. Go hire someone.')),
  'open:1-3': s('open:1-3', 0, ['king', 'fortune'],
    l('fortune', '같은 직업, 같은 출신끼리 합치면 비슷한 사람이 나와요. 끼리끼리 노니까요.', 'Merge people of the same job or background and you get someone similar. Birds of a feather.'), l('king', '합쳤는데 엉뚱한 놈이 나오면 억울하지 않소.', 'And when the wrong fellow pops out? It is infuriating.', 'sad'), l('fortune', '그 억울함, 제가 접수해 드려요. 가득 차면 다음번엔 직접 고르게 해 드릴게요.', 'I take grievances. Fill the form up and next time you get to choose.', 'nod')),
  'open:1-6': s('open:1-6', 0, ['king', 'b_slime'],
    l('b_slime', '안녕하세요. 마왕 캐피탈 1차 독촉 담당, 슬라임 부장입니다.', 'Good day. Manager Slime, Demon Capital, First Notice.'), l('king', '부장? 겨우 부장을 보냈단 말이오?', 'A manager? They sent a mere manager?'), l('b_slime', '저를 때리시면 신입 사원들이 튀어나옵니다. 사내 복지 차원에서요.', 'Hit me and new hires pop out. It is part of the benefits package.'), l('king', '그건 복지가 아니잖소!', 'That is not a benefit!', 'hit')),
  'won:1-6': s('won:1-6', 0, ['fortune', 'b_slime'],
    l('b_slime', '이건… 실적에 반영되겠군요….', 'This... will be in my performance review...'), l('fortune', '퇴사하실 거면 저희 쪽 자리도 있어요.', 'If you ever quit, we have openings.'), l('b_slime', '사막 지점에 연락해 두겠습니다. 거긴 말보다 집게가 먼저 나가요.', 'I will notify the desert branch. They let the pincers do the talking.')),
  'open:2-1': s('open:2-1', 1, ['king', 'fortune'],
    l('king', '여기가 그 야시장이오? 다들 친절해 보이는구려.', 'So this is the night market? Everyone seems so friendly.'), l('fortune', '왕관 꼭 쥐고 계세요. 방금 저 선인장이 감정가 매겼어요.', 'Hold on to that crown. That cactus just appraised it.'), l('king', '얼마라던가?', 'For how much?'), l('fortune', '안 들으시는 게 나아요.', 'You do not want to know.')),
  'open:2-6': s('open:2-6', 1, ['king', 'b_crab'],
    l('b_crab', '압류 담당 집게 차장입니다. 이 용병, 저 용병, 그리고 그 왕관. 전부 압류합니다.', 'Deputy Pincer, Seizures. This mercenary, that one, and the crown. All seized.'), l('king', '사람한테 딱지를 붙이다니!', 'You cannot put a sticker on a person!', 'hit'), l('b_crab', '떼시면 됩니다. 떼실 수 있다면요.', 'You are free to peel it off. If you can.'), l('king', '용병들! 딱지가 붙으면 내가 직접 떼 주겠다!', 'Mercenaries! I will peel them off myself!', 'point')),
  'won:2-6': s('won:2-6', 1, ['fortune', 'b_crab'],
    l('b_crab', '제 껍데기도… 사실 할부입니다….', 'My shell... is also on installments...'), l('fortune', '그 회사, 직원한테도 빌려주는구나….', 'They lend to their own staff too...', 'nod'), l('b_crab', '늪지 고객 센터로 가 보세요. 저도 전화가 안 돼서 못 갚고 있어요.', 'Try the call center in the swamp. I cannot pay because nobody picks up.')),
  'open:3-1': s('open:3-1', 2, ['king', 'fortune'],
    l('king', '여기 앉은 사람들은 왜 이끼가 끼어 있소?', 'Why are these people covered in moss?'), l('fortune', '대기 번호 삼백사십만 번이래요. 상담원 연결 중이고요.', 'Their ticket number is 3.4 million. They are on hold.'), l('king', '우리는 몇 번이오?', 'And ours?'), l('fortune', '밀고 들어가는 번호요.', 'The kind where we kick the door in.', 'cheer')),
  'open:3-6': s('open:3-6', 2, ['king', 'b_mush'],
    l('b_mush', '고객님, 많이 기다리셨죠? 고객 만족 담당 버섯 이사입니다. 편하게 주무세요.', 'Thank you for holding. Director Morel, Customer Care. Please, have a nap.'), l('king', '잠들면 어떻게 되오?', 'What happens if we fall asleep?'), l('b_mush', '이자는 안 잡니다, 고객님.', 'Interest never sleeps, sir.'), l('king', '저놈이 숨을 고를 때 두들겨라! 회복할 틈을 주지 마라!', 'Hit it whenever it catches its breath! Do not let it heal!', 'point')),
  'won:3-6': s('won:3-6', 2, ['fortune', 'b_mush'],
    l('b_mush', '상담이… 종료되었습니다…. 만족도 조사가… 있습니다….', 'This call... has ended... Please stay for... a short survey...'), l('fortune', '매우 불만족이요.', 'Very dissatisfied.', 'nod')),
  'open:4-1': s('open:4-1', 3, ['king', 'fortune'],
    l('king', '여, 여긴 왜 이렇게 추운 거요?', 'W-why is it so c-cold here?', 'sad'), l('fortune', '냉정한 회수 담당 부서래요. 불쌍한 사연이 하도 와서 다 얼려 버렸대요.', 'The Cold Recovery division. They got so many sad letters that they froze the lot.'), l('king', '난 울면서 부탁할 생각이었는데.', 'I was planning to cry and beg.'), l('fortune', '눈물도 얼어요. 불같은 성격들을 데려오세요.', 'Tears freeze. Bring people with hot tempers.')),
  'open:4-6': s('open:4-6', 3, ['king', 'b_yeti'],
    l('b_yeti', '편지는 읽었습니다. 사정이 딱하시더군요.', 'I read your letter. A very sad story.'), l('king', '오오! 그럼 봐주는 것이오?', 'Oh! So you will let us off?', 'cheer'), l('b_yeti', '아뇨. 딱하다고요.', 'No. I only said it was sad.'), l('king', '저놈이 몸을 웅크리면 돌진이다! 기절시켜서 끊어라!', 'When it crouches it will charge! Stun it to stop it!', 'point')),
  'won:4-6': s('won:4-6', 3, ['fortune', 'b_yeti'],
    l('b_yeti', '…따뜻하군요. 이게 정입니까?', '...It is warm. Is this kindness?'), l('fortune', '아뇨, 불타고 계세요.', 'No. You are on fire.'), l('b_yeti', '감사관이 이미 장부를 보고 있습니다. 숨긴 금화는 없는 게 좋을 겁니다.', 'The auditor already has your ledger. I hope you hid nothing.')),
  'open:5-1': s('open:5-1', 4, ['king', 'fortune'],
    l('king', '묘비마다 숫자가 적혀 있구려. 생몰년이오?', 'Every gravestone has numbers on it. Dates of birth and death?'), l('fortune', '남은 할부 개월 수예요.', 'Remaining installments.'), l('king', '죽어서도 갚는단 말이오?!', 'They keep paying after death?!', 'hit'), l('fortune', '그래서 다들 다시 일어나는 거예요. 한 번 쓰러뜨렸다고 안심하지 마세요.', 'That is why they get back up. Do not relax after one kill.')),
  'open:5-6': s('open:5-6', 4, ['king', 'b_skull'],
    l('b_skull', '감사관입니다. 삼 년 전 "왕실 간식비" 사백 냥. 설명하십시오.', 'Auditor Skull. Three years ago: "royal snacks", four hundred gold. Explain.'), l('king', '그, 그건 외교였소!', 'Th-that was diplomacy!', 'sad'), l('b_skull', '붕어빵 외교 말입니까.', 'Fish-shaped pastry diplomacy?'), l('king', '저 장부를 태워라! 아니, 저 해골을 쓰러뜨려라!', 'Burn that ledger! I mean, defeat that skull!', 'point')),
  'won:5-6': s('won:5-6', 4, ['fortune', 'b_skull'],
    l('b_skull', '이상합니다. 계산이 안 맞아요. 이 왕국은 이미… 원금을 다 갚았습니다.', 'Strange. The numbers do not add up. This kingdom has already... repaid the principal.'), l('fortune', '…네?', '...Pardon?', 'hit'), l('b_skull', '삼백 년 전에요. 회장님께 직접 물어보십시오. 저는 못 본 걸로 하겠습니다.', 'Three hundred years ago. Ask the Chairman. I saw nothing.')),
  'open:6-1': s('open:6-1', 5, ['king', 'fortune'],
    l('king', '삼백 년이나 더 냈단 말이지. 내 할아버지의 할아버지의 간식비까지!', 'Three hundred years of overpayment. My great-great-grandfather gave up snacks for this!', 'point'), l('fortune', '전하, 처음으로 왕 같아 보이세요.', 'Your Majesty, for the first time, you look like a king.'), l('king', '환불받으러 가자!', 'Let us go get a refund!', 'cheer')),
  'open:6-6': s('open:6-6', 5, ['king', 'b_dragon'],
    l('b_dragon', '원금은 됐고, 왕국을 받겠소.', 'Forget the principal. I will take the kingdom.'), l('king', '원금은 삼백 년 전에 끝났소! 장부에 다 있소!', 'The principal was paid off three hundred years ago! It is all in the ledger!', 'point'), l('b_dragon', '…읽었군. 이 회사에서 계약서를 끝까지 읽은 건 당신이 처음이오.', '...You read it. You are the first to ever read the whole contract.'), l('king', '사실 점복이가 읽어 줬소.', 'Actually, Fortuna read it to me.'), l('b_dragon', '그럼 둘 다 태워 드리지.', 'Then I shall burn you both.')),
  'won:6-6': s('won:6-6', 5, ['king', 'fortune'],
    l('fortune', '전하, 환불금이 나왔어요. 결계도 이제 우리 거예요. 자가라고요.', 'Your Majesty, the refund came through. The ward is ours now. We own it.', 'cheer'), l('king', '모두 수고했소! 이제 용병들을… 내보내야 하나?', 'Well done, everyone! So now we... let the mercenaries go?', 'cheer'), l('fortune', '정식으로 고용하세요. 사대 보험도요.', 'Hire them properly. With insurance.'), l('king', '…그건 마왕보다 무섭구려.', '...That is scarier than any demon lord.', 'sad'), l('fortune', '참, 독촉장이 한 통 더 왔어요. 이번엔 더 센 직원들이래요. 막으면 이자를 받아 낼 수 있대요.', 'Oh, one more letter. Tougher collectors this time. Beat them and they owe us interest.', 'nod')),
};
/** 처음 겪는 일에 한 번만 붙는 짧은 설명 */
export const TIPS: Record<string, L> = {
  charm: ['별 4와 별 6이 되면 부적을 하나 고른다. 짝이 맞는 팔자 둘이 모두 2단계면 기구한 팔자로 합쳐진다.', 'At 4 and 6 stars you pick a charm. Two paired Fates at level II fuse into a Twisted Fate.'],
  relic: ['웨이브 두 번마다 보물 하나를 고른다. 지금 쌓고 있는 팔자와 맞는 걸 고르면 세진다.', 'Every second wave you pick a treasure. Match it to the Fates you are building.'],
  grudge: ['억울함이 가득 찼다. 다음 합성은 세 명 중에서 직접 고른다. 중요한 합성에 쓰자.', 'Grievance is full. Your next merge lets you choose one of three. Spend it well.'],
  pick: ['찜해 둔 용병이 있으면 언제나 첫 번째 후보로 나온다.', 'If you have a wish set, it is always the first candidate.'],
  seize: ['딱지가 붙은 용병은 일을 못 한다. 여러 번 눌러서 떼어 낸다.', 'Tagged mercenaries cannot fight. Click them repeatedly to peel the tag.'],
  swap: ['별이 다른 용병 위에 놓으면 자리를 바꾼다. 합치려면 별 수가 같아야 한다.', 'Dropping on a different star level swaps places. Merging needs equal stars.'],
  lock: ['자물쇠 칸은 금화로 연다. 자리가 넓으면 큰 별을 만들기 쉽다.', 'Unlock padlocked tiles with gold. More room makes big stars easier.'],
  tile: ['색깔 칸 위에 선 용병은 덤을 받는다. 누구를 세울지 골라 보자.', 'Mercenaries on coloured tiles get a bonus. Choose who stands there.'],
  fly: ['날아오는 괴물은 문지기와 칼잡이가 성벽에 닿기 전까지 못 때린다.', 'Melee mercenaries cannot reach flyers until they touch the wall.'],
  armor: ['갑옷은 한 대마다 피해를 깎는다. 느리고 센 용병이나 스킬이 잘 통한다.', 'Armour shaves every hit. Slow heavy hitters and skills work better.'],
  aim: ['용병을 누르면 누구를 먼저 노릴지 정할 수 있다. 보스가 나오면 "센 놈"으로 바꿔 보자.', 'Click a mercenary to set who it targets. Try "Strongest" for bosses.'],
};
