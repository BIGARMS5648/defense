import type { L } from '../core/i18n';
/** 이야기 한 토막. who는 화면에 서는 인물(지휘관, 용병, 군주). */
export interface Line { who: string; say: L; act?: string }
export interface Scene { id: string; region: number; cast: [string, string]; lines: Line[] }
type Raw = [who: string, ko: string, en: string, act?: string];
const S: Scene[] = [];
const s = (id: string, region: number, cast: [string, string], ...l: Raw[]): void => { S.push({ id, region, cast, lines: l.map(([who, ko, en, act]) => ({ who, say: [ko, en], act })) }); };
/** 열쇠: 'open:전장'은 그 전장을 처음 시작할 때, 'won:전장'은 처음 이겼을 때. */
s('open:1-1', 0, ['valen', 'osric'],
  ['valen', '왕이 죽고 아흔 밤이 지났다. 심연의 문은 아직 열려 있다. 남은 관문은 여기 하나뿐이다.', 'Ninety nights since the king died. The gate of the abyss still stands open. This is the last pass we hold.'],
  ['osric', '병사는 없습니다. 대신 감옥이 가득 찼더군요. 살인자, 탈영병, 이단자.', 'There are no soldiers left. The prisons, though, are full. Murderers, deserters, heretics.'],
  ['valen', '그들이 왜 싸우겠나.', 'Why would they fight?'],
  ['osric', '낙인을 찍으면 됩니다. 찍힌 자는 죽어도 쉬지 못합니다. 쓰러지면 힘이 옆 사람에게 옮겨 갑니다.', 'We brand them. The branded do not rest, even in death. When one falls, the strength passes to whoever stands beside him.'],
  ['valen', '…그걸 뭐라고 부르나.', '...And what do you call that?'],
  ['osric', '계승이라고 부릅니다. 듣기 좋으라고요.', 'Succession. It sounds better.', 'a_raise']);
s('won:1-1', 0, ['valen', 'osric'],
  ['valen', '첫 밤은 넘겼다. 몇이나 남았지?', 'We held the first night. How many are left?'],
  ['osric', '쓰러진 자는 많고, 사라진 자는 없습니다. 모두 누군가의 안에 있지요.', 'Many fell. None are gone. Each is inside someone now.'],
  ['valen', '소문이 퍼졌더군. 낙인을 찍어 달라고 제 발로 찾아온 자가 있다.', 'Word has spread. Someone walked in and asked for the brand.'],
  ['osric', '지원자라니. 이 일을 하면서 처음입니다.', 'A volunteer. That is a first, in my line of work.']);
s('won:1-4', 0, ['valen', 'b_orc'],
  ['b_orc', '크… 너희 벽은 낮다. 우리 뒤에 오는 것은 높다.', 'Hrk... your wall is low. What comes behind us stands taller.', 'hit'],
  ['valen', '오크가 약탈하러 온 게 아니었나?', 'You did not come to raid?'],
  ['b_orc', '도망친 거다. 너희가 길을 막았을 뿐이다.', 'We were running. You were only in the way.', 'stun'],
  ['valen', '…전령. 다음 관문에 알려라. 저들은 침략군이 아니라 피난민이었다고.', '...Messenger. Tell the next post. They were not an invasion. They were refugees.']);
s('open:1-8', 0, ['valen', 'l_traitor'],
  ['valen', '로데릭. 네 이름을 비석에 새겼다. 전사라고 적었다.', 'Roderick. I had your name cut into stone. It says killed in action.'],
  ['l_traitor', '비석이 정직하군. 그날 죽은 게 맞다. 왕 곁에서.', 'An honest stone. I did die that day. At the king’s side.'],
  ['valen', '왕을 누가 죽였나.', 'Who killed the king?'],
  ['l_traitor', '네가 자리를 비운 밤이었지. 먼저 그것부터 물어봐라. 왜 비웠는지.', 'It was the night you left your post. Ask that first. Ask why.', 'a_raise']);
s('won:1-8', 0, ['valen', 'mirelle'],
  ['mirelle', '로데릭의 품에서 나온 편지예요. 봉인이 왕의 것이에요.', 'This was on Roderick. The seal is the king’s.'],
  ['valen', '날짜가 이상하군. 왕이 죽고 두 달 뒤다.', 'The date is wrong. Two months after the king died.'],
  ['mirelle', '죽은 사람이 편지를 쓰진 않죠.', 'Dead men do not write letters.'],
  ['valen', '보통은 그렇지. …늪으로 간다. 편지는 대주교에게 가던 것이다.', 'Not as a rule. ...We go to the fen. The letter was meant for the archbishop.']);
s('open:2-1', 1, ['mirelle', 'osric'],
  ['mirelle', '종소리 들려요? 수도원은 십 년 전에 가라앉았는데.', 'Do you hear bells? The abbey sank ten years ago.'],
  ['osric', '대답하지 마십시오. 이 늪에서는 대답하는 쪽이 내려갑니다.', 'Do not answer. In this fen, it is the one who answers that goes down.'],
  ['mirelle', '물 밑에서 사람들이 이쪽을 올려다봐요.', 'There are people under the water, looking up.'],
  ['osric', '사람이었던 것들입니다. 독과 불을 준비하지요. 불을 붙이면 늪의 기운이 터집니다.', 'They were people. Ready poison and fire. Set light to fen-rot and it bursts.']);
s('won:2-4', 1, ['mirelle', 'rhea'],
  ['rhea', '늪에서 건진 자들 명부야. 서른아홉. 전부 같은 날 죽었어.', 'The roll of those we pulled from the fen. Thirty-nine. All dead the same day.'],
  ['mirelle', '무슨 날이었는데요?', 'What day was it?'],
  ['rhea', '왕이 기도하러 온 날. 대주교가 직접 맞이했다고 적혀 있네.', 'The day the king came to pray. It says the archbishop received him in person.'],
  ['mirelle', '기도 한 번에 서른아홉 명이라.', 'Thirty-nine people for a single prayer.']);
s('open:2-8', 1, ['osric', 'l_bishop'],
  ['l_bishop', '오스릭 형제. 내 제자가 왔군. 네 손은 아직 뜨거우냐?', 'Brother Osric. My pupil returns. Is your hand still hot?'],
  ['osric', '스승님. 살이 다 녹으셨습니다.', 'Master. There is no flesh left on you.'],
  ['l_bishop', '낙인을 누가 가르쳤는지 저들에게 말했느냐? 그 문양이 어디서 왔는지도?', 'Have you told them who taught you the brand? Where the mark comes from?'],
  ['osric', '…미사를 시작하시지요. 이번엔 저희가 끝내겠습니다.', '...Begin your mass. This time we will end it.', 'a_cast']);
s('won:2-8', 1, ['valen', 'osric'],
  ['valen', '낙인이 어디서 왔다는 말이냐.', 'Where does the brand come from?'],
  ['osric', '문 너머에서 왔습니다. 왕이 받아 왔고, 스승님이 옮겨 적었고, 제가 찍었습니다.', 'From beyond the gate. The king brought it back, my master copied it down, and I burned it in.'],
  ['valen', '적의 무기로 적을 막고 있었군.', 'So we hold them off with their own weapon.'],
  ['osric', '잘 듣지 않습니까. 북쪽으로 가시지요. 왕이 처음 그걸 본 곳입니다.', 'It works, does it not? Go north. That is where the king first saw it.']);
s('open:3-1', 2, ['valen', 'ysmir'],
  ['ysmir', '여기 군대가 서 있군요. 얼어서. 줄이 아주 곧습니다.', 'An army stands here, frozen. The ranks are very straight.'],
  ['valen', '스무 해 전 북벌군이다. 내가 거기 있었어야 했다.', 'The northern campaign, twenty years ago. I should have been with them.'],
  ['ysmir', '그 얘기를 하는군요. 셋째 줄에 빈자리가 하나 있다고.', 'They mention that. They say there is a gap in the third rank.'],
  ['valen', '…얼지 않게 불을 피워라. 얼음에 묶이면 싸울 수도 없다.', '...Keep the fires lit. A man bound in ice cannot fight.']);
s('won:3-4', 2, ['kaal', 'ysmir'],
  ['kaal', '굴 안쪽에 갱도가 있어. 트롤이 판 게 아니야. 곡괭이 자국이야.', 'There is a shaft at the back of the den. No troll dug it. Those are pick marks.'],
  ['ysmir', '왕의 광부들입니다. 아래에서 문을 찾았다고 합니다.', 'The king’s miners. They say they found a door down there.'],
  ['kaal', '그래서 열었고?', 'And they opened it?'],
  ['ysmir', '두드렸답니다. 안에서 먼저.', 'They say it was knocked on. From the inside.']);
s('open:3-8', 2, ['valen', 'l_jarl'],
  ['l_jarl', '왕의 개가 스무 해 만에 왔구나. 늦었다.', 'The king’s dog, twenty years late.'],
  ['valen', '흐로다르. 그대는 우리와 맹약을 맺었다.', 'Hrodar. You had a pact with us.'],
  ['l_jarl', '맺었지. 문을 함께 묻기로. 그런데 네 왕은 삽 대신 열쇠를 가져왔다.', 'We did. To bury the door together. Your king did not bring a spade. He brought a key.'],
  ['valen', '그럼 왜 우리를 막지?', 'Then why stand against us?'],
  ['l_jarl', '이제 나도 얼어 죽었으니까. 죽은 자는 문의 편이다.', 'Because I froze too. The dead are on the side of the gate.', 'a_raise']);
s('won:3-8', 2, ['valen', 'mirelle'],
  ['mirelle', '야를의 허리띠에 열쇠 반쪽이 있었어요.', 'There was half a key on the jarl’s belt.'],
  ['valen', '나머지 반은 왕이 갖고 있겠지.', 'The king will have the other half.'],
  ['mirelle', '죽은 왕이요?', 'The dead king?'],
  ['valen', '편지를 쓰는 왕 말이다.', 'The one who writes letters.']);
s('open:4-1', 3, ['rhea', 'kaal'],
  ['kaal', '이 땅은 파면 안 돼. 한 자만 파도 피가 고여.', 'You cannot dig here. One foot down and it fills with blood.'],
  ['rhea', '백 번을 싸운 땅이야. 진 쪽도 이긴 쪽도 여기 다 있어.', 'A hundred battles were fought on this ground. The losers are here. So are the winners.'],
  ['kaal', '오크들이 군기를 세웠어. 깃발 든 놈부터 쏘라고 해. 나머지는 그놈이 달리게 하는 거야.', 'The orcs have raised a banner. Tell them to shoot whoever holds it. He is what makes the rest run.'],
  ['rhea', '공성추도 온다더라. 시설 지을 돈, 이번엔 깎지 않을게.', 'They say a ram is coming. I will not haggle over your works this time.']);
s('won:4-4', 3, ['ysmir', 'rhea'],
  ['ysmir', '거상이 쓰러지니 목소리가 한꺼번에 조용해졌습니다.', 'When the colossus fell, every voice went quiet at once.'],
  ['rhea', '몇 명이었는데?', 'How many were in it?'],
  ['ysmir', '만 이천. 편은 섞여 있었습니다. 죽고 나서는 신경 쓰지 않더군요.', 'Twelve thousand, both sides. They stopped caring about that once they were dead.'],
  ['rhea', '…명부에 적을 칸이 모자라겠네.', '...I am going to need a longer roll.']);
s('open:4-8', 3, ['mirelle', 'l_dragon'],
  ['l_dragon', '작은 것들이 큰 것을 부르는구나. 무엇으로 값을 치르겠느냐.', 'Small things call upon a great one. What will you pay with?'],
  ['mirelle', '왕은 뭘 줬는데요?', 'What did the king pay?'],
  ['l_dragon', '황무지를 주었다. 땅과, 그 위에 살던 자들을.', 'He gave me the waste. The land, and those who lived on it.'],
  ['mirelle', '제 고향이 여기였어요. …활시위를 당겨.', 'I was born here. ...Draw.']);
s('won:4-8', 3, ['valen', 'mirelle'],
  ['valen', '고향인 줄 몰랐다.', 'I did not know this was your home.'],
  ['mirelle', '말 안 했으니까요. 저도 여기 처음 와 봐요. 불탄 뒤로는.', 'I never said. It is my first time back. Since it burned.'],
  ['valen', '묻어 줄 것이 있나.', 'Is there anything to bury?'],
  ['mirelle', '아니요. 그런데 묘역에 이름은 있을 거예요. 거기로 가죠.', 'No. But there will be names in the graveyard. Let us go there.']);
s('open:5-1', 4, ['ysmir', 'osric'],
  ['ysmir', '무덤이 안에서 열리고 있습니다. 나오면서 사과하는 자도 있군요.', 'The graves are opening from within. Some of them apologise as they climb out.'],
  ['osric', '벨리알이 부르는 겁니다. 죽은 자는 부르면 옵니다. 낙인이 찍힌 자처럼요.', 'Belial is calling. The dead come when they are called. Like the branded.'],
  ['ysmir', '같은 말입니다. 문양이 같으니까요.', 'It is the same word. The mark is the same.'],
  ['osric', '…진혼비를 세우십시오. 그 곁에서 쓰러진 자는 다시 일어나지 못합니다.', '...Raise the requiem stone. What falls beside it stays down.']);
s('won:5-4', 4, ['ysmir', 'b_mummy'],
  ['b_mummy', '내 이름… 누가 내 이름을 지웠다…', 'My name... someone scraped away my name...', 'stun'],
  ['ysmir', '선왕이십니다. 에드문드 2세. 아드님이 지웠습니다.', 'You are the old king. Edmund the Second. Your son did it.'],
  ['b_mummy', '아들이… 살아 있느냐…', 'My son... does he live...?', 'hit'],
  ['ysmir', '그걸 저희도 묻고 있습니다. 이제 쉬십시오. 이름은 제가 기억하겠습니다.', 'We are asking the same thing. Rest now. I will keep the name.']);
s('open:5-8', 4, ['ysmir', 'l_necro'],
  ['l_necro', '이스미르. 산 자들 틈에서 외롭지 않나. 이쪽엔 다 있다.', 'Ysmir. Is it not lonely among the living? Everyone is over here.'],
  ['ysmir', '시끄러워서 싫습니다.', 'Too noisy.'],
  ['l_necro', '네 부대의 죽은 자들이 나를 부른다. 풀어 달라고.', 'The dead in your company call to me. They want to be let go.'],
  ['ysmir', '알고 있습니다. 매일 밤 듣습니다. 문이 닫히면 풀어 주기로 했습니다.', 'I know. I hear them every night. I promised to let them go once the gate is shut.', 'a_cast']);
s('won:5-8', 4, ['ysmir', 'valen'],
  ['valen', '그런 약속을 했나. 낙인을 풀겠다고.', 'You promised them that? To lift the brand?'],
  ['ysmir', '문이 닫히면 낙인도 힘을 잃습니다. 살아 있는 자는 살고, 계승된 자는 떠나겠지요.', 'When the gate shuts, the brand loses its hold. The living will live. Those who were passed on will leave.'],
  ['valen', '몇이나 남겠나.', 'How many would remain?'],
  ['ysmir', '세어 보지 마십시오. 레아도 그건 안 셉니다.', 'Do not count. Even Rhea will not count that.']);
s('open:6-1', 5, ['mirelle', 'kaal'],
  ['mirelle', '숲이 우리를 알아봐요. 어제 벤 나무가 오늘 다른 데 서 있어요.', 'The wood knows us. The tree we felled yesterday is standing somewhere else today.'],
  ['kaal', '내 도끼 자국 맞아. 내 이름도 새겨 놨거든.', 'That is my axe mark. I carved my name in it.'],
  ['mirelle', '실이 걸린 데는 건드리지 마요. 당기면 누가 와요.', 'Do not touch the threads. Pull one and something comes.'],
  ['kaal', '불 지르면 안 되나?', 'Can we not just burn it?'],
  ['mirelle', '그 생각을 한 사람이 저기 나무 안에 있어요.', 'The last person who thought so is inside that tree.']);
s('won:6-4', 5, ['rhea', 'osric'],
  ['rhea', '고치를 열었더니 왕의 사냥꾼 옷이 나왔어. 스물네 벌.', 'We opened the cocoons. King’s huntsmen, twenty-four of them.'],
  ['osric', '왕이 숲에도 선물을 보냈군요.', 'So the king sent a gift to the wood as well.'],
  ['rhea', '용한테는 땅을, 거미한테는 사냥꾼을. 숲의 신한테는 뭘 줬을까?', 'Land for the wyrm, huntsmen for the spider. What did he give the forest god?'],
  ['osric', '뿔을 보면 알겠지요. 왕관이 걸려 있다고 합니다.', 'Look at the horns. They say a crown hangs from them.']);
s('open:6-8', 5, ['mirelle', 'l_horn'],
  ['l_horn', '사냥꾼아. 네가 쏜 사슴을 전부 기억한다.', 'Huntress. I remember every deer you ever shot.'],
  ['mirelle', '저도요. 배가 고팠어요.', 'So do I. I was hungry.'],
  ['l_horn', '나무도 배가 고프다. 왕이 먹을 것을 약속했다. 길을 내주면 도시를 주겠다고.', 'The trees are hungry too. The king promised to feed them. A road, he said, in exchange for the city.'],
  ['mirelle', '그 도시에 아직 사람이 살아요. 길은 못 내줘요.', 'People still live in that city. You cannot have the road.', 'a_bow']);
s('won:6-8', 5, ['valen', 'rhea'],
  ['rhea', '뿔에 걸린 왕관, 진짜야. 안쪽에 머리카락까지 있어.', 'The crown on the horns is real. There is still hair in it.'],
  ['valen', '그렇다면 왕은 왕관도 없이 저 왕도에 앉아 있다는 말이군.', 'Then the king sits in that capital without a crown.'],
  ['rhea', '산 채로? 죽은 채로?', 'Alive or dead?'],
  ['valen', '가서 묻자. 이번엔 자리를 비우지 않겠다.', 'We will go and ask. I will not leave my post this time.']);
s('open:7-1', 6, ['valen', 'osric'],
  ['osric', '성벽이 아직 타고 있습니다. 반년째입니다.', 'The walls are still burning. Half a year now.'],
  ['valen', '백성들이 무릎을 꿇고 있군. 불 앞에서.', 'The people are kneeling. Before the fire.'],
  ['osric', '왕명이랍니다. 일어서도 된다는 말을 아직 못 들어서요.', 'By royal command. No one has told them they may stand.'],
  ['valen', '근위대장으로서 말하겠다. …듣지 않겠지. 문을 지켜라.', 'I will tell them, as captain of the guard. ...They will not listen. Hold the gate.']);
s('won:7-4', 6, ['rhea', 'b_heads'],
  ['b_heads', '명부… 아직 한 줄이 남았다…', 'The list... one line is left...', 'hit'],
  ['rhea', '줘 봐. 내가 명부는 좀 읽거든.', 'Give it here. I know my way around a list.'],
  ['b_heads', '근위대장… 발렌… 죄목은… 살아남은 것…', 'Captain of the guard... Valen... the crime... surviving...', 'stun'],
  ['rhea', '…이 줄은 내가 지울게. 대장한텐 말하지 마.', '...I will strike that one out. Do not tell the captain.']);
s('open:7-8', 6, ['valen', 'l_king'],
  ['l_king', '발렌. 늦었구나. 그날 밤 심부름은 끝냈느냐?', 'Valen. You are late. Did you finish the errand I sent you on that night?'],
  ['valen', '폐하. 저를 일부러 보내셨군요.', 'Majesty. You sent me away on purpose.'],
  ['l_king', '네가 있으면 나를 말렸을 테니까. 죽음이 무서웠다. 문 너머엔 죽음이 없더구나.', 'You would have stopped me. I was afraid of dying. Beyond the gate there is no death.'],
  ['valen', '그래서 모두를 거기 바치셨습니까.', 'And so you offered up everyone else.'],
  ['l_king', '왕이 살면 왕국이 산다. 그렇게 배웠다. 무릎을 꿇어라.', 'While the king lives, the realm lives. So I was taught. Kneel.', 'a_raise']);
s('won:7-8', 6, ['valen', 'osric'],
  ['valen', '왕이 두 번째로 죽었다. 이번엔 내가 곁에 있었다.', 'The king has died a second time. This time I was beside him.'],
  ['osric', '열쇠가 맞춰졌습니다. 문은 안쪽에서만 잠급니다.', 'The key is whole. The gate locks only from the inside.'],
  ['valen', '누군가는 남아야 한다는 말이군.', 'So someone has to stay.'],
  ['osric', '낙인이 찍힌 자라야 합니다. 제 등에도 하나 있습니다.', 'It must be one of the branded. There is a mark on my own back.']);
s('open:8-1', 7, ['ysmir', 'kaal'],
  ['kaal', '바닥에 글씨가 있네. 우리 글씨야. 내 글씨체고.', 'There is writing on the ground. Our letters. My own hand.'],
  ['ysmir', '뭐라고 적혀 있습니까?', 'What does it say?'],
  ['kaal', '돌아가라고. 근데 난 여기 처음 와 봤거든.', 'Turn back. Only I have never been here before.'],
  ['ysmir', '여기서는 순서가 다릅니다. 죽은 자들도 이곳에서는 조용하군요.', 'Things come in a different order here. Even the dead are quiet.']);
s('won:8-4', 7, ['mirelle', 'rhea'],
  ['mirelle', '눈이 감기기 전에 뭘 봤는지 알아요? 우리 전부요. 다 늙어 있었어요.', 'Do you know what I saw before the eye closed? All of us. We were old.'],
  ['rhea', '좋은 소식이네.', 'That is good news.'],
  ['mirelle', '발렌은 없었어요. 오스릭도요.', 'Valen was not there. Nor Osric.'],
  ['rhea', '…명부는 끝날 때까지 끝난 게 아니야. 활이나 챙겨.', '...The roll is not closed until it is closed. See to your bow.']);
s('open:8-8', 7, ['valen', 'l_abyss'],
  ['l_abyss', '작은 왕이 약속한 것이 아직 오지 않았다.', 'What the little king promised has not yet come.'],
  ['valen', '그 왕은 죽었다. 약속도 함께.', 'That king is dead. His promise with him.'],
  ['l_abyss', '너희 몸에 내 이름이 찍혀 있다. 너희는 이미 내 것이다. 무엇으로 나를 막느냐.', 'My name is burned into your flesh. You are already mine. What will you hold me back with?'],
  ['valen', '네 이름으로. 쓰러진 자의 힘은 옆 사람에게 간다. 네가 만든 규칙이다.', 'With your name. When one falls, the strength goes to whoever stands beside him. That is your own rule.'],
  ['l_abyss', '……', '......'],
  ['valen', '전원 제자리로. 오늘 밤은 아무도 물러서지 않는다.', 'Everyone to your posts. No one steps back tonight.', 'a_raise']);
s('won:8-8', 7, ['valen', 'osric'],
  ['osric', '이제 닫을 수 있습니다. 제가 남겠습니다. 처음 찍은 사람이 마지막에 남는 게 맞지요.', 'It can be shut now. I will stay. The one who burned the first brand should be the last to leave.'],
  ['valen', '문은 무겁다. 둘이 밀어야 한다.', 'The gate is heavy. It takes two.'],
  ['osric', '대장님은 자리를 비우면 안 되시는 분 아닙니까.', 'I thought you never left your post, Captain.'],
  ['valen', '여기가 내 자리다.', 'This is my post.'],
  ['osric', '…바깥에서 누가 우리 이름을 부르는군요. 대답할까요?', '...Someone outside is calling our names. Shall we answer?'],
  ['valen', '대답해라. 문은 아직 열려 있고, 밤은 또 온다. 관문으로 돌아간다.', 'Answer them. The gate still stands ajar, and another night is coming. We go back to the pass.']);
export const SCENES: Record<string, Scene> = Object.fromEntries(S.map((x) => [x.id, x]));

/** 처음 그 상황을 만났을 때 한 번만 알려 준다. */
export const TIPS: Record<string, L> = {
  brand: ['별 4와 별 6이 되면 새길 낙인을 하나 고른다. 짝이 맞는 낙인 둘이 모두 2단계면 대낙인으로 합쳐진다.', 'At 4 and 6 stars you choose a brand to burn in. Two paired brands at level II merge into a Great Brand.'],
  relic: ['유물은 이번 판 내내 이어진다. 지금 쌓고 있는 낙인이나 인연에 맞춰 고른다.', 'A relic lasts the whole battle. Match it to the brands and bonds you are building.'],
  grudge: ['원한이 가득 찼다. 다음 계승은 후계자 셋 중에서 직접 고른다. 중요한 계승에 쓴다.', 'Grudge is full. Your next merge lets you choose the heir from three. Save it for one that matters.'],
  seize: ['묶인 용병은 싸우지 못한다. 여러 번 눌러 풀어 준다.', 'A bound mercenary cannot fight. Click repeatedly to free them.'],
  swap: ['별이 다른 용병 위에 놓으면 자리를 바꾼다. 계승하려면 별이 같아야 한다.', 'Dropping onto a different star level swaps places. Merging needs equal stars.'],
  gates: ['적은 세 문으로 나뉘어 온다. 위의 화살표가 다음에 올 문을 알려 준다. 한쪽에만 몰아 세우면 다른 문이 빈다.', 'Foes split across three gates. The markers show which gate comes next. Stack one side and another stands empty.'],
  lock: ['잠긴 자리는 금화로 연다. 자리가 넓으면 큰 별을 만들기 쉽다.', 'Open locked ground with gold. More room makes high stars easier.'],
  tile: ['빛나는 자리에 선 용병은 덤을 받는다. 누구를 세울지 정한다.', 'Mercenaries on glowing ground gain a bonus. Decide who stands there.'],
  levy: ['징집 등급을 올리면 별이 높은 용병이 온다. 오래 끌 싸움일수록 일찍 올리는 편이 낫다.', 'Raising the levy rank brings higher stars. The longer the battle, the earlier it pays off.'],
  work: ['길 위의 말뚝을 누르면 시설을 짓는다. 용병에 쓸 금화와 다툰다.', 'Click a stake on the road to build a work. It competes with your mercenaries for gold.'],
  fly: ['나는 적은 성벽에 닿기 전까지 근접 용병이 때리지 못한다.', 'Melee mercenaries cannot reach flyers until they touch the wall.'],
  armor: ['갑옷은 한 대마다 피해를 깎는다. 느리고 센 용병이나 기술이 잘 통한다.', 'Armour shaves every hit. Slow, heavy hitters and skills work better.'],
  support: ['뒤에서 돕는 적이 있다. 용병을 눌러 겨냥을 "지원병 먼저"로 바꾸면 그것부터 잡는다.', 'Someone is supporting them from behind. Set a mercenary’s aim to “Supports first” to cut them down.'],
  hidden: ['숨은 적은 성벽 가까이 와야 보인다. 봉화를 세우면 멀리서도 드러난다.', 'Hidden foes appear only near the wall. A beacon reveals them from afar.'],
  dead: ['죽은 자를 일으키는 적이 있다. 진혼비 곁에서 쓰러진 것은 다시 일어나지 못한다.', 'Something here raises the dead. What falls beside a requiem stone stays down.'],
  weather: ['날씨가 바뀐다. 경고가 뜨면 표시된 자리에서 비키거나 버틸 준비를 한다.', 'The weather is turning. When the warning shows, move off the marked ground or brace for it.'],
};
