# 와르르 브레멘 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 동물탑을 쌓아 싸우는 3D 디펜스 게임을 Steam 출시 가능한 수준으로 만든다.

**Architecture:** 결정론적 전투 코어(`src/sim`)가 데이터(`src/data`)만 보고 돌고, 화면(`src/render`)과 봇(`tools`)이 같은 코어를 구독한다. 메타 진행은 순수 함수 + 저장 객체, UI는 DOM 오버레이, Electron이 이를 감싼다.

**Tech Stack:** TypeScript 5, three.js, Vite, Vitest, Playwright, gltf-transform, Electron, steamworks.js.

**Spec:** `docs/superpowers/specs/2026-12-24-bremen-tumble-design.md`

## Global Constraints
- 전투 코어는 three/DOM을 import하지 않는다. 고정 스텝 1/30초, 난수는 `Rng`만 쓴다.
- 모든 표시 문자열은 `{ko, en}`을 갖는다. 기본 언어는 한국어.
- 3D 모델은 Kenney CC0만 쓴다(재채색·조립 허용). 출처는 `CREDITS.md`에 적는다.
- 뽑기, 소액결제, 강제 대기 없음.
- 1280×720 이상 16:9~21:9, 키보드+마우스와 게임패드로 전 기능 조작 가능.
- Steam이 없어도 게임은 동일하게 실행된다.

## Review Focus
1. 손상되거나 옛 버전인 저장 파일 → 백업에서 복구하거나 이전하고, 절대 조용히 초기화하지 않는다.
2. 탑을 쌓으려는 순간 대상 탑이 죽거나 가득 참 → 흥을 돌려주고 가장 가까운 유효 행동으로 처리한다.
3. 창 비활성화/프레임 급락 → 시뮬레이션이 폭주하지 않고 일시정지된다.
4. 같은 틱에 여러 층이 동시에 사망 → 층 순서와 역할이 일관된다.
5. 양쪽 성문이 같은 틱에 파괴 → 결과는 항상 하나로 정해진다(승리 우선).

## File Structure
| 경로 | 책임 |
|---|---|
| `tools/assets/fetch.mjs`, `build.mjs` | Kenney 킷 내려받기, 킷별 GLB 묶기 → `public/kits/*.glb` |
| `src/sim/{types,rng,battle,effects,bot}.ts` | 전투 규칙, 효과 언어, 봇 |
| `src/data/{pets,enemies,recipes,relics,maestro,regions,stages,town,achievements,story,encores}.ts` | 콘텐츠 |
| `src/meta/{save,progress,tour,daily}.ts` | 저장·성장·로그라이크 |
| `src/render/{assets,stage,actors,fx,camera,diorama}.ts` | 3D 표시 |
| `src/audio/{engine,music,sfx}.ts` | 적응형 음악·효과음 |
| `src/ui/*` | 화면별 DOM UI, 입력, 게임패드 포커스 |
| `src/platform/steam.ts`, `electron/*` | Steam·데스크톱 |
| `tools/balance/*` | 봇 리그, 자동 튜닝 → `src/data/tuning.json` |
| `tests/*` | 코어·데이터·저장·런 테스트 |

## Tasks

### Task 1: 에셋 파이프라인
- Produces: `public/kits/<kit>.glb`(루트 노드 이름 = 모델 이름, 클립 이름 = `모델|클립`), `public/sfx/*`.
- [ ] 킷 내려받기 → 필요한 모델만 골라 병합 → 텍스처 중복 제거
- [ ] 검증: 모든 데이터가 참조하는 모델 이름이 묶음 안에 존재하는 테스트

### Task 2: 전투 코어 (TDD)
- Produces: `createBattle(cfg: BattleConfig): Battle`, `step(b: Battle)`, `deploy(b, slot, target): DeployResult`,
  `useMaestro(b, i, target?)`, `upgradeStage(b)`, `drainEvents(b): BattleEvent[]`.
- [ ] 시험: 결정론, 쌓기 역할, 와르르(다리 사망 → 역할 교체), 넘어뜨리기 분리, 하늘 공격은 머리만, 넉백, 승패, 환불, 동시 사망
- [ ] 효과 언어 해석기와 상태 이상

### Task 3: 콘텐츠 데이터
- Consumes: Task 2 타입. Produces: `PETS, ENEMIES, RECIPES, RELICS, MAESTRO, REGIONS, STAGES, TRIALS`.
- [ ] 시험: 개수(24/36+/36/60/12/80/12), id 유일성, 참조 무결성, ko/en 누락 없음

### Task 4: 봇과 자동 튜닝
- Produces: `runBot(cfg, policy): BotResult`, `npm run tune`, `tuning.json`.
- [ ] 기준 덱으로 전 스테이지 승률·시간 측정, 위력 이분 탐색, 동물 기여도 보정, 수렴 보고서

### Task 5: 메타 진행과 저장
- Produces: `loadSave()`, `persist()`, `migrate()`, 레벨업/진화/마을/원정, 순회공연 상태 기계, 일일 시드.
- [ ] 시험: 손상 저장 복구, 버전 이전, 시드 재현, 런 상태와 프로필 분리

### Task 6: 전투 화면
- [ ] 모델 1개 = 드로콜 1개가 되도록 노드 애니메이션을 스키닝으로 변환, 무대 배경, 배우, 효과, 카메라, HUD

### Task 7: 메뉴 화면
- [ ] 타이틀, 지역 지도, 편성, 도감, 합주책, 유물, 마을, 순회공연, 업적, 설정, 튜토리얼

### Task 8: 음악과 효과음
- [ ] 지역별 진행, 악기군 5층 적응형 음악, Kenney 효과음, 음량 3종

### Task 9: 데스크톱과 Steam
- [ ] Electron, 업적, 클라우드 저장 경로, 게임패드, 배포 스크립트, 출시 체크리스트

### Task 10: 자기개선 루프
- [ ] 실제 입력 플레이테스트 → 화면·재미 비평 → 수정 → 재측정을 반복하고 기록(`docs/improvement-log.md`)
