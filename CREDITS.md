# 에셋 출처

이 게임에 들어간 3D 모델, 글꼴, 아이콘, 소리와 그 이용 조건입니다. Kenney의 에셋은 쓰지 않았습니다.

## 3D 모델 (모두 CC0 1.0, 출처 표시 의무 없음)

| 이름 | 만든 사람 | 받은 곳 | 쓰임 |
| --- | --- | --- | --- |
| Adventurers Character Pack | Kay Lousberg (KayKit) | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 | 사람 용병 |
| Skeletons Character Pack | Kay Lousberg (KayKit) | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0 | 해골 용병, 무기 |
| Dungeon Remastered Pack | Kay Lousberg (KayKit) | https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0 | 성벽, 상자, 깃발, 금화 |
| Medieval Builder Pack 1.0 | Kay Lousberg (KayKit) | https://opengameart.org/content/kaykit-medieval-builder-pack-10 | 마을 건물, 나무, 바위 |
| Spooktober Seasonal Pack 1.1 | Kay Lousberg (KayKit) | https://opengameart.org/content/kaykit-spooktober-seasonal-pack-11 | 묘지 소품 |
| Mini-Game Variety Pack 1.2 | Kay Lousberg (KayKit) | https://opengameart.org/content/kaykit-mini-game-variety-pack-12 | 사막·숲 소품, 폭탄, 별 |
| Textured Cute Monster Pack | Quaternius | https://opengameart.org/content/textured-cute-monster-pack | 괴물, 산짐승 용병 |
| LowPoly Animated Monsters | Quaternius | https://opengameart.org/content/lowpoly-animated-monsters | 슬라임, 용 |
| LowPoly Nature Pack | Quaternius | https://opengameart.org/content/lowpoly-nature-pack | 나무, 덤불, 바위 |

모델은 `tools/assets`의 도구로 합치고, 색을 바꾸고, 동작을 구워서 `public/assets/models`에 넣었습니다.

## 아이콘

- [Game-icons.net](https://game-icons.net) — [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). 만든 사람: Lorc, Delapouite 외 여러 기여자. 색과 크기를 바꿔 썼습니다. **게임 안 크레딧에도 표시해야 합니다.**

## 글꼴 (SIL Open Font License 1.1)

- Bagel Fat One — JAMO
- Pretendard — 길형진(orioncactus)

## 소리

`public/assets/audio`의 파일은 모두 `tools/audio`(악보와 다듬기 과정)가 만들어 냅니다. 다시 만들려면 `python3 tools/audio/music.py`, `python3 tools/audio/sfx.py`를 돌립니다.

- 효과음 원본(모두 rubberduck, CC0 1.0): [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx), [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx), [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx), [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx)
- 효과음 가운데 가락이 있는 것은 음악과 같은 방법으로 연주했고, 바람 소리와 전기 소리 등은 파형을 직접 만들었습니다.
- 음악: 이 게임을 위해 새로 작곡해 악보(MIDI)로 만들고 FluidR3 GM 사운드폰트(Frank Wen, MIT)로 연주했습니다.
