# 이동 구간 환승 안내 · 일차 전체 보기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 접힌 이동 줄에 탈 역·내릴 역·노선 색·출발 시각을 보이고, 일차 전체 보기에서 장소·일차를 끌어 정리한다.

**Architecture:** 엔진(`journeyToResult`)이 단계별 시각을 내고, 단계(steps)는 `Transit`에 서명과 함께 저장된다. 화면은 순수 함수 `transitGuide`가 만든 줄 목록을 그리기만 한다. 일차 편집은 순수 함수 모듈(`day-ops.ts`)로 두고 `places-context`가 감싼다.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, @dnd-kit, vitest, playwright(headless)

**Spec:** `docs/superpowers/specs/2026-12-28-ux-transit-days-design.md`

## Global Constraints

- 화면은 분을 더해 시각을 만들지 않는다. 시각은 엔진 `departSecs/arriveSecs` → `engineSecsToMinutes` → `formatDayTime`만.
- 모드 이름은 `MODE_TEXT`(src/components/mode-icon.tsx) 하나에서.
- 빨강(`red-*`)은 경고·오류·삭제·여행 중 다음 목적지에만.
- `src/lib/engine/`은 브라우저 안전(Node API 금지).
- 공유 링크에는 steps를 넣지 않는다. v1 링크는 계속 열린다.
- 쓰지 않게 된 것(`transitSteps` 캐시, `setTransitSteps`, `TransitStepsList`)은 지우고 이름 검색 0건 확인.
- UI 문자열·주석·커밋은 한국어. 브라우저 확인은 headless.

## Review Focus

1. 환승 안내 시각이 실패한 재계산 뒤 무한 재시도를 부르지 않는다(전철 구간 실패 기록도 건너뜀).
2. 수동 분 입력 뒤 시각이 숨겨지고 역·노선은 남는다.
3. 다른 일차에서 장소를 끌어오면 원래 일차의 연결 구간이 정리되고, 숙소 장소는 옮겨지지 않는다.
4. 일차 순서 변경 뒤 활성 일차가 같은 일차를 따라간다.
5. 0~3시 출발 구간의 단계 시각이 `+1일` 없이 맞게 표기된다(04시 서비스일 규칙).

---

### Task 1: 엔진이 단계별 시각을 낸다

**Files:** Modify `src/lib/types.ts` (TransitStep), `src/lib/engine/geo.ts` (`journeyToResult`); Test `src/lib/engine/geo.test.ts`

**Interfaces:** Produces `TransitStep.departSecs?: number`, `TransitStep.arriveSecs?: number` (엔진 서비스일 초, 24h+ 유지).

- [ ] 실패 시험: 접근 도보 step = `startSecs`~첫 승차 출발, 승차 step = leg 출발·도착, 환승 도보 = leg 값, 이탈 도보 = 마지막 하차 도착~`endSecs`; 25:10 출발 leg은 90600초 그대로.
- [ ] 실행 → FAIL. 구현 → PASS. `pnpm test src/lib/engine/geo.test.ts`
- [ ] 커밋 `feat: 엔진이 경로 단계별 출발·도착 시각을 낸다`

### Task 2: steps를 Transit에 서명과 함께 저장

**Files:** Modify `src/lib/types.ts` (Transit), `src/lib/schedule.ts`, `src/lib/places-context.tsx`, `src/components/auto-transit.tsx`, `src/components/itinerary/transit-row.tsx`; Test `src/lib/schedule.test.ts`

**Interfaces:**
- `Transit.steps?: TransitStep[]`, `Transit.stepsSignature?: string`
- `segmentSignature(start: number, travelDate: string | undefined, from: Place, to: Place): string` (schedule.ts; `scheduledSegments`도 이것을 부름)
- `setSegmentForDay(day, fromId, toId, mode, minutes, route?: { steps?: TransitStep[]; stepsSignature?: string })`
- `updateTransit`(수동 분)은 steps 유지·`stepsSignature` 제거, 모드가 transit이 아니면 steps 제거.
- 삭제: `transitSteps`, `setTransitSteps`.

- [ ] 실패 시험 (`nextScheduledCalculation`): steps 없는 전철 구간은 기준점으로 기록되지 않고 계산 대상이 됨 / steps 있는 복원 구간은 대상 아님 / 전철 구간이 `failedSignature`로 기록되면 다시 고르지 않음.
- [ ] 구현: 기준점 루프 조건에 `mode !== "transit" || steps?.length`, find에 실패 서명 건너뛰기 추가. auto-transit·transit-row가 결과 steps와 `segmentSignature`를 `setSegmentForDay`로 넘김.
- [ ] `pnpm test`, `pnpm typecheck`. `grep -rn "transitSteps\|setTransitSteps" src` → 0건.
- [ ] 커밋 `feat: 경로 단계를 일정에 저장해 일차 전환·새로고침 뒤에도 유지`

### Task 3: 환승 안내 표시

**Files:** Modify `src/lib/segment-summary.ts`, `src/components/itinerary/transit-row.tsx`; Create `src/components/itinerary/transit-guide.tsx`; Test `src/lib/segment-summary.test.ts`

**Interfaces:**
- `transitGuide(transit: Transit | undefined, currentSignature: string, departureMinutes: number): GuideRow[]`
- `GuideRow = { kind: "ride"; line: string; color?: string; from?: string; to?: string; minutes: number; departMinutes?: number; walkBefore?: number } | { kind: "mode"; mode: TransportMode; minutes: number; provisional: boolean }`
  - ride 줄: 승차 step마다. `walkBefore` = 직전 도보 분 합. 마지막 승차 뒤 도보는 `{kind:"ride"}` 다음 마지막 요소로 넣지 않고 `walkAfter`를 마지막 ride에 단다(필드 `walkAfter?: number`).
  - `departMinutes`는 `transit.stepsSignature === currentSignature`일 때만.
  - steps 없거나 도보·택시·임시 → `kind: "mode"` 한 줄.
- `TransitGuide` 컴포넌트: rows를 그린다(노선 색 막대, `formatDayTime`, `MODE_TEXT`).
- 삭제: `TransitStepsList`, `summarizeSegment`의 `lines`(쓰는 곳이 없어지면 함수째 정리; `provisional` 판정은 `transitGuide`/itinerary가 같은 판정을 부르게 한 곳으로).

- [ ] 실패 시험: 1회 승차(도보 앞뒤), 2회 환승, 서명 불일치 → 시각 없음, steps 없는 전철 → `전철` mode 줄, 도보·택시·임시, 01:00 출발 시각 표기.
- [ ] 구현. 접힌 줄 = `TransitGuide`, 펼침 패널에서 단계 목록 제거, 다른 경로·출발 시간 목록 항목도 `TransitGuide`.
- [ ] `pnpm test`, `pnpm lint`, `pnpm typecheck`. 커밋 `feat: 접힌 이동 줄을 환승 안내로`

### Task 4: 색 · 지도 맞춤 · 모바일 ⋯ 메뉴

**Files:** Modify `src/components/day-tabs.tsx`, `src/components/itinerary/place-card.tsx`, `src/components/map-view.tsx`, `src/components/itinerary/day-menu.tsx`, (시트 높이 올리는 기존 경로) `src/components/sidebar.tsx`/`bottom-sheet.tsx`

- [ ] 빨강 → zinc: Day 활성, 장소 번호, 시간 축 점, 지도 핀. 늦음·오류·삭제·여행 중 다음 목적지는 유지.
- [ ] `FitToDay`: `activeDayIndex`·`planGeneration`이 바뀌면 활성 일차 장소로 `fitBounds`(1곳이면 `panTo`). 장소 추가로는 움직이지 않음.
- [ ] ⋯ 메뉴 열면 시트 full(지도 선택 시 half로 올리는 기존 경로와 같은 방식).
- [ ] lint/typecheck, headless 스크린샷 확인. 커밋 `feat: 강조색 정리·일차 전환 시 지도 맞춤`

### Task 5: 일차 편집 동작 · 데이터

**Files:** Create `src/lib/day-ops.ts`, Test `src/lib/day-ops.test.ts`; Modify `src/lib/types.ts` (DayPlan.name), `src/lib/places-context.tsx`, `src/lib/share.ts`, `src/lib/share.test.ts`, `src/lib/use-travel-date.ts`

**Interfaces:**
- `movePlace(days: DayPlan[], placeId: string, toDay: number, toIndex: number): DayPlan[]` — 원 일차 연결 transit 제거·order 재부여, 숙소(lodgingRole) 장소는 그대로 반환, `toIndex`는 시작 숙소 뒤·끝 숙소 앞으로 맞춤.
- `reorderDays(days, activeDayIndex, from, to): { days; activeDayIndex }` — 활성 일차가 같은 일차를 따라감.
- `renameDay(days, index, name): DayPlan[]` — 앞뒤 공백 제거, 빈 문자열은 `name` 제거.
- context: `movePlaceToDay(placeId, toDay, toIndex?)`(어느 일차에서든), `reorderDays(from, to)`, `renameDay(index, name)`. 기존 `movePlaceToDay` 호출부(place-card) 유지.
- `dayDate(routeDate: string, index: number)` = 기존 `addDaysIso` 재사용, `useTravelDate`와 전체 보기가 함께 부름.
- share wire `v: 2`, day에 `n?: string`; 디코드 v1·v2.

- [ ] 실패 시험: 위 세 함수 + 숙소 이동 거부 + 같은 일차 안 이동 + share v2 왕복 + v1 디코드.
- [ ] 구현, `pnpm test`. 커밋 `feat: 일차 순서·이름·일차 간 장소 이동 동작`

### Task 6: 일차 전체 보기 화면

**Files:** Create `src/components/itinerary/day-overview.tsx`; Modify `src/lib/ui-state.ts` (+test), `src/components/day-tabs.tsx`, `src/components/sidebar.tsx`

**Interfaces:** ui-state `overview: boolean`, 동작 `setOverview(on)`; `setTravelMode(true)`는 `overview`를 끔. reset은 `overview` 유지 안 함(일차 전환 시 하루 보기로).

- [ ] ui-state 실패 시험: 여행 중 켜면 전체 보기 꺼짐.
- [ ] 화면: 일차 묶음(≡ 끌기 손잡이, `Day N · 날짜 · 이름`, 장소 수, ⋯: 이 일차 보기·삭제), 장소 칩 dnd(여러 컨테이너), 이름 눌러 편집, 묶음 누르면 하루 보기, `+ 일차 추가`. 여행 중에는 `전체` 버튼 숨김.
- [ ] headless로 끌어 옮기기·일차 순서·이름 편집 확인. lint/typecheck/test/build. 커밋 `feat: 일차 전체 보기`

### Task 7: 문서·스크린샷·검증

- [ ] spec 상태 "구현 완료", README 기능 문구·스크린샷(`scripts/screenshot.ts`에 전체 보기 컷 추가).
- [ ] lint/typecheck/test/build, 4규칙 셀프 체크(검색 명령·건수 기록).
- [ ] 커밋 `docs: README·스크린샷 갱신`
