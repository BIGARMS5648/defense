# 팔자 고치는 용병단 (Fate Fixers)

랜덤으로 뽑고 합치는 용병단 디펜스. **몸은 랜덤, 팔자는 내가 만든다.** PC(Steam) 기준이며 세로 화면, 터치, 게임패드, 키보드만으로도 할 수 있다. 한국어와 영어를 지원한다.

## 실행

```bash
npm install
npm run dev
```

| 명령 | 하는 일 |
|---|---|
| `npm test` | 규칙 테스트 |
| `npm run build` | 웹 완성본을 `dist`에 만든다 |
| `npm run desktop` | 데스크톱 앱으로 실행한다 |
| `npm run dist:win`, `npm run dist:linux` | 배포용 폴더를 `release`에 만든다 |
| `npm run tune` | 봇으로 단계 난이도를 다시 맞춘다 |
| `npm run soak` | 모든 단계를 화면 코드와 함께 끝까지 돌려 오류를 찾는다 |

`tune`은 약 1분, `soak`은 약 30초 걸린다. `soak`은 Playwright와 Chromium이 필요하다.

## 문서

- [설계서](docs/DESIGN.md)
- [플레이테스트 기록](docs/PLAYTEST.md)
- [Steam 출시 준비](docs/STEAM.md)
- [재료와 라이선스](CREDITS.md)
