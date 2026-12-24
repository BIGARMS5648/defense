# Steam 출시 체크리스트

코드 쪽 준비는 끝나 있습니다. 아래에서 **[직접]** 표시는 계정, 돈, 서명이 걸려 있어 본인이 해야 하는 일입니다.
수수료와 기간은 2026-11-30 기준으로 정리된 자료를 따랐습니다. 바뀔 수 있으니 [Steamworks 문서](https://partner.steamgames.com/doc/gettingstarted)에서 다시 확인하세요.

## 1. 계정과 앱

- [ ] **[직접]** Steamworks 파트너 가입 (신원, 은행, 세금 정보). 세금 확인에 며칠에서 최대 30일 걸립니다.
- [ ] **[직접]** Steam Direct 수수료 100달러 결제. 처음 내는 몇 작품은 결제 후 21일이 지나야 출시할 수 있으니 먼저 해 두세요.
- [ ] **[직접]** 게임 이름의 상표를 확인하세요. "와르르 브레멘 / Bremen Tumble"은 아직 조사하지 않았습니다.
- [ ] 받은 App ID를 `desktop/app-id.txt`에 넣기 (지금은 0이라 Steam 연동이 꺼져 있습니다)
- [ ] App ID와 Depot ID를 `steam/scripts/*.vdf`의 1000, 1001, 1002 자리에 넣기

## 2. App Admin 설정

- [ ] **[직접]** 실행 옵션: Windows `BremenTumble.exe`, Linux `bremen-tumble`
- [ ] **[직접]** 디포 2개(Windows, Linux)를 만들고 Developer Comp와 상점 패키지에 모두 추가
- [ ] **[직접]** 도전과제 51개 등록: 이름과 설명은 `steam/achievements.csv`, 그림은 `steam/store/achievements/`
- [ ] **[직접]** Steam Cloud (Auto-Cloud): 파일 `*.json`, 하위 폴더 `saves`
  - Windows 루트 `WinAppDataRoaming`, 경로 `BremenTumble/saves`
  - Linux 루트 `LinuxXdgConfigHome`, 경로 `BremenTumble/saves`
- [ ] **[직접]** 설정을 **Publish** 하기. 빠뜨리면 업로드가 실패합니다.

## 3. 상점 페이지

- [ ] 문구: `steam/STORE_PAGE.md`
- [ ] 그림: `steam/store/` (캡슐, 라이브러리, 아이콘, 스크린샷, 한국어와 영어)
- [ ] **[직접]** 예고편 영상 (아직 없습니다. 첫 10초에 탑을 쌓고 와르르 내려앉는 장면을 넣는 것을 권합니다)
- [ ] **[직접]** 콘텐츠 설문: 만화풍의 가벼운 전투만 있습니다. 피, 도박, 유료 결제는 없습니다.
- [ ] **[직접]** 콘텐츠 설문의 **생성형 AI 항목**: 이 게임의 코드, 글(한국어와 영어), 음악의 음표 데이터, 상점 문구와 그림 구성은 AI(Claude)로 만들었습니다. 플레이어에게 전달되는 글과 음악은 "사전 생성(pre-generated)"에 해당하니 그대로 신고하세요. 3D 모델과 효과음은 사람(Kenney)이 만든 CC0 에셋입니다. 게임 실행 중에 생성하는 것은 없습니다.
- [ ] **[직접]** 국내 판매를 위한 게임 등급 분류를 확인하세요. Steam의 설문만으로 충분한지는 게임물관리위원회 안내를 직접 보셔야 합니다.
- [ ] **[직접]** 검토 제출, 승인 후 **Post as Coming Soon**. 공개 상태로 최소 2주가 지나야 출시할 수 있습니다.

## 4. 빌드와 업로드

```bash
npm ci
```

```bash
npm run release
```

`release/win-unpacked`와 `release/linux-unpacked`가 만들어집니다. 업로드는 Steamworks SDK의 steamcmd로 합니다.

- [ ] `app_build.vdf`의 `"Preview" "1"`로 먼저 연습 실행한 뒤 그 줄을 지우고 업로드
- [ ] `beta` 브랜치에 올려 직접 설치해 본 다음 `default`로 승격 (웹에서만 가능)

## 5. 실제 기기에서 꼭 해 볼 것

이 작업 환경에는 그래픽카드, Windows, Steam이 없어서 아래는 확인하지 못했습니다.

- [ ] Windows PC에서 설치, 실행, 종료, 전체 화면 전환
- [ ] Steam 오버레이(Shift+Tab), 도전과제 달성, Cloud 동기화
- [ ] Steam Deck: 60프레임 유지, 글자 크기, 버튼 안내
- [ ] 낮은 사양 내장 그래픽에서 프레임
- [ ] 스피커와 이어폰으로 음악과 효과음의 음량 균형
- [ ] 게임을 모르는 사람 5명 이상에게 시켜 보기. 지금까지의 난이도는 봇의 승률로 맞춘 것입니다.

macOS는 빌드 설정만 있고 만들어 보지 않았습니다. 애플 개발자 계정과 공증이 필요하니 첫 출시에서는 빼는 것을 권합니다.
