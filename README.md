# 와르르 브레멘 / Bremen Tumble

동물을 어깨 위로 쌓아 악단 탑을 만들고, 층마다 다른 역할과 악기의 합주로 싸우는 3D 디펜스 게임입니다.
Kenney의 3D 에셋을 사용하며, Windows와 Linux(Steam Deck)용 Steam 출시를 목표로 합니다.

## 실행

| 명령 | 하는 일 |
| --- | --- |
| `npm install` | 처음 한 번 |
| `npm run dev` | 브라우저에서 실행 |
| `npm run desktop` | 데스크톱 창으로 실행 |
| `npm run check` | 타입 검사와 테스트 |
| `npm run release` | Windows와 Linux 배포본을 `release/`에 생성 |

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `src/sim` | 전투 규칙. 화면과 분리되어 있고, 같은 입력이면 항상 같은 결과가 나옵니다 |
| `src/data` | 동물, 적, 합주, 유물, 스테이지 데이터와 자동으로 맞춘 난이도 |
| `src/meta` | 성장, 저장, 순회공연 |
| `src/view`, `src/ui`, `src/audio` | 3D 화면, 메뉴, 음악과 효과음 |
| `desktop` | Electron 창, 저장 파일, Steam 연결 |
| `tools/balance`, `tools/play` | 봇 난이도 조정과 실제 화면 자동 플레이 |
| `steam` | 상점 문구, 이미지, 업적, 업로드 스크립트 |

## 문서

- [출시 체크리스트](steam/RELEASE_CHECKLIST.md): Steam에 올리기까지 남은 일
- [상점 문구](steam/STORE_PAGE.md)
- [개선 기록](docs/improvement-log.md): 찾은 문제와 고친 방법
- [출처와 라이선스](CREDITS.md)
