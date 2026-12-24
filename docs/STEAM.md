# Steam 출시 준비

게임 쪽 준비는 되어 있고, 파트너 사이트에서 하는 일은 계정 주인만 할 수 있다. 규칙과 기간은 바뀔 수 있으니 링크에서 다시 확인한다.

## 되어 있는 것

- 윈도우와 리눅스(스팀덱) 실행 폴더: `npm run dist:win`, `npm run dist:linux`
- 업로드 스크립트: `steam/app_build.vdf` (번호만 바꾸면 된다)
- 업적 41개 목록: `steam/achievements.csv`. 게임은 이 이름 그대로 업적을 보낸다
- 저장 파일은 사용자 폴더의 `save.json` 하나다

## 계정 주인이 할 일

1. [파트너 계정을 만들고 앱 등록비를 낸다](https://partner.steamgames.com/doc/gettingstarted/appfee). 앱 하나에 100달러다. 처음 내는 게임은 결제하고 21일이 지나야 출시할 수 있다.
2. 앱 번호와 디포 번호 두 개(윈도우, 리눅스)를 받아 `steam/app_build.vdf`의 1000, 1001, 1002를 바꾼다.
3. 실행 옵션을 적는다. 윈도우는 `Fate Fixers.exe`, 리눅스는 `fate-fixers`.
4. `steam/achievements.csv`를 보고 업적을 등록한다.
5. Steam 클라우드 자동 동기화에 저장 파일을 등록한다. 윈도우는 `%APPDATA%/Fate Fixers/save.json`, 리눅스는 `~/.config/Fate Fixers/save.json`.
6. 상점 페이지를 채우고 [출시 예정으로 공개한다](https://partner.steamgames.com/doc/store/coming_soon). 최소 2주 동안 공개해야 한다.
7. [내용 설문](https://partner.steamgames.com/doc/gettingstarted/contentsurvey)에서 **생성형 AI 사용을 밝힌다**. 이 게임의 글, 음악, 화면 그림 일부가 AI의 도움으로 만들어져 플레이어에게 전달되므로 "미리 생성된 콘텐츠"에 해당한다.
8. 상점과 빌드 [심사](https://partner.steamgames.com/doc/store/review_process)를 받는다.

## 앱 번호를 받은 뒤 개발 쪽에서 할 일

- `steamworks.js`를 넣어 업적과 오버레이를 실제 Steam에서 확인한다. `electron/main.cjs`에 연결 자리가 있고, 지금은 이 모듈이 없어 조용히 넘어간다. 넣을 때 `package.json`의 `build.files`에서 이 모듈만 제외 목록에서 빼야 한다.
- 윈도우 실행 파일은 서명하지 않았다. Steam으로 배포하면 필수는 아니지만, 밖에서 받으면 경고가 뜬다.

## 아직 하지 않은 것

- 진짜 윈도우에서 실행하는 확인. 리눅스용만 직접 실행해 봤다.
- macOS용. 맥에서 만들고 공증해야 한다.
- 상점 그림(캡슐)과 예고 영상.
