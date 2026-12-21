# UI 재설계 — "일정" 단일 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 장소·타임라인·여행 중 탭을 하나의 "일정" 목록으로 합치고, 접힘/펼침 편집·여행 중 모드·리스트↔지도 연동·아이콘·노선 짧은 표시명을 넣는다.

**Architecture:** 데이터 모델과 일정 계산(`schedule.ts`, `segment-calc.ts`, `auto-transit.tsx`)은 그대로 두고 화면 컴포넌트만 교체한다. 화면 전용 상태(선택 장소, 여행 중 모드, 펼친 항목)는 새 `ui-context`에 둔다. 노선 표시명은 GTFS 파이프라인이 `RouteMeta`에 넣고 엔진 `geo.ts`가 한 곳에서 고른다.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, `@dnd-kit`, `@vis.gl/react-google-maps`, vitest, `lucide-react`(신규), playwright(스크린샷, headless).

**Spec:** `docs/superpowers/specs/2026-12-21-ui-redesign-design.md`

## Global Constraints

- 데이터 모델(`Place`, `Transit`, `DayPlan`, `Route`)과 저장·공유 형식은 바꾸지 않는다. 기존 draft·저장 루트·공유 링크가 그대로 열려야 한다.
- `schedule.ts`, `segment-calc.ts`, `auto-transit.tsx`, RAPTOR 코어는 바꾸지 않는다. 노선 표시명(Task 1)만 예외.
- 화면이 노선 이름·경고 문구를 지어내지 않는다. 노선 표시명은 `geo.ts`가 정한 `TransitStep.lineName`을 그대로 표시한다 (`split(" ")[0]` 같은 가공 금지).
- 탭 줄은 탭이 2개 이상일 때만 그린다. 이번에는 "일정" 하나 → 탭 줄 없음. 빈 탭·"준비 중" 표시 금지.
- 색 체계는 zinc + red 그대로. 새 색 도입 금지.
- 주석·UI 문자열 한국어. 주석에 티켓·임시 참조 금지.
- `src/lib/engine/`은 브라우저 안전 (Node API import 금지).
- 브라우저 확인은 headless만 (`scripts/screenshot.ts`). 크롬 창 띄우지 않는다.
- 브랜치 `feat/mobile-ui-rework`에 이어서 커밋한다. 작업 단위마다 커밋·push 허용(프로젝트 지침).

## Review Focus

1. **진행 중 비동기 계산 + 행 접기/일차 전환** — 이동 행을 접거나 다른 일차로 바꿔도 늦게 온 응답이 상태에 들어가면 안 된다. `TransitRow`는 접혀도 마운트 유지, 기존 `requestVersion` 폐기 규칙 유지 → Task 4 Step 확인 항목.
2. **선택된 장소가 삭제·다른 일차로 이동** — 지도 강조·펼침이 유령 id를 가리키면 안 된다. `ui-context`는 현재 일차 `places`에 없는 id를 null로 취급 → Task 3 테스트.
3. **여행 중 모드를 켜는 순간 펼쳐진 장소 카드** — 편집 패널이 남아 있으면 안 된다. 켜면 장소 카드 펼침을 닫는다 → Task 3 테스트.
4. **드래그 정렬과 이동 행이 섞인 목록** — 장소 카드만 드래그 대상, 숙소 카드는 고정, 이동 행은 순서 바뀐 뒤 자동 재계산(기존 auto-transit) → Task 6 스크린샷·수동 확인 항목.
5. **구버전 엔진 데이터 캐시** — 포맷 버전이 올라가면 브라우저 Worker 캐시의 v2 bin을 버리고 새로 받아야 한다(기존 `worker.ts`의 해제 실패 → 재다운로드 경로). → Task 1 확인 항목.

---

### Task 1: 노선 짧은 표시명 (엔진)

**Files:**
- Modify: `src/lib/engine/types.ts` (`RouteMeta`에 `nameKo: string; nameEn: string` 추가)
- Modify: `src/lib/engine/format.ts:14` (`FORMAT_VERSION = 3`, 주석 "v3: 노선 ko/en 표시명")
- Modify: `scripts/gtfs/pipeline.ts:37-80` (translations에서 `routes`/`route_long_name`의 ko·en도 수집해 `RouteMeta`에 채움)
- Create: `src/lib/engine/route-name.ts`
- Modify: `src/lib/engine/geo.ts:149` (`lineName: routeDisplayName(meta) + (직통 표기)`)
- Test: `src/lib/engine/route-name.test.ts`, 기존 `geo.test.ts`·`transform.test.ts`의 `RouteMeta` 픽스처에 `nameKo`/`nameEn` 추가

**Interfaces:**
- Produces: `routeDisplayName(meta: Pick<RouteMeta, "nameKo" | "nameEn" | "longName" | "shortName">): string`

- [ ] **Step 1: 실패하는 테스트 작성** — `route-name.test.ts`
  - `nameKo: "지바 모노레일 1호선"` 있으면 그 값.
  - `nameKo: ""`, `nameEn: "Chiba Monorail Line 1"` → `"Chiba Monorail Line 1"`.
  - 둘 다 빈 값, `longName: "千葉モノレール1号線 Chiba Monorail Line 1"` → `"千葉モノレール1号線 Chiba Monorail Line 1"` (원문 그대로, 가공하지 않음).
  - 셋 다 빈 값 → `shortName`.
- [ ] **Step 2:** `./node_modules/.bin/vitest run src/lib/engine/route-name.test.ts` → FAIL (모듈 없음)
- [ ] **Step 3:** `route-name.ts` 구현, `types.ts`·`pipeline.ts`·`format.ts`·`geo.ts` 수정. 직통 표기는 기존대로 `" (직통)"` 접미.
- [ ] **Step 4:** `./node_modules/.bin/vitest run` → 전부 PASS (`tsc --noEmit`으로 픽스처 누락 확인)
- [ ] **Step 5:** `pnpm data:build` → 로그에 routes 수 출력, `tsx scripts/gtfs/query.ts 신주쿠 시부야 09:00` 출력의 노선명이 한국어로 나오는지 확인 (query.ts가 `meta.longName`을 직접 쓰면 `routeDisplayName`으로 교체).
- [ ] **Step 6:** 확인 항목(Review Focus 5) — `public/engine/tokyo-rail.bin.gz`가 새로 생성됐는지, `worker.ts`가 버전 불일치 시 캐시 삭제 후 재다운로드하는 경로(해제 실패 catch)를 지나는지 코드로 확인.
- [ ] **Step 7: Commit** `feat: 노선 표시명을 한국어 우선 짧은 이름 하나로`

### Task 2: 아이콘 통일

**Files:**
- Modify: `package.json` (`lucide-react` 추가 — `pnpm add lucide-react`)
- Create: `src/components/mode-icon.tsx`
- Modify: `src/components/next-up.tsx` (`MODE_LABEL` 이모지 제거 → `ModeIcon` + 라벨)
- Modify: `src/components/sidebar.tsx` (`🗼` 제거)

**Interfaces:**
- Produces: `ModeIcon({ mode, className }: { mode: TransportMode; className?: string })` — walk=`Footprints`, transit=`TrainFront`, taxi=`CarTaxiFront`. `export const MODE_TEXT: Record<TransportMode, string> = { walk: "도보", transit: "전철", taxi: "택시" }` (이 파일이 수단 라벨의 유일한 정의).
- Produces: 숙소 아이콘은 `BedDouble`을 직접 import해 쓴다.

- [ ] **Step 1:** `pnpm add lucide-react`, "Ignored build scripts" 경고가 없는지 확인.
- [ ] **Step 2:** `mode-icon.tsx` 작성, `next-up.tsx`·`sidebar.tsx` 교체.
- [ ] **Step 3:** `pnpm typecheck && pnpm lint` → 오류 0
- [ ] **Step 4: Commit** `feat: 이모지 아이콘을 lucide 아이콘으로 통일`

### Task 3: 화면 상태 컨텍스트

**Files:**
- Create: `src/lib/ui-state.ts` (순수 리듀서), `src/lib/ui-context.tsx` (Provider + 훅)
- Test: `src/lib/ui-state.test.ts`
- Modify: `src/app/page.tsx` (`PlacesProvider` 안쪽에 `UiProvider`)

**Interfaces:**
- Produces (`ui-state.ts`):
  ```ts
  type SelectSource = "list" | "map";
  interface UiState { selectedPlaceId: string | null; selectSource: SelectSource | null; hoveredPlaceId: string | null; expandedKey: string | null; travelMode: boolean; }
  type UiAction =
    | { type: "select"; id: string | null; source: SelectSource }
    | { type: "hover"; id: string | null }
    | { type: "expand"; key: string | null }   // key: 장소 id 또는 `${fromId}-${toId}`
    | { type: "setTravelMode"; on: boolean; placeIds: string[] }  // placeIds: 장소 키와 이동 행 키 구분용
    | { type: "reset" };                         // 일차 전환 시
  function uiReducer(s: UiState, a: UiAction): UiState
  function visibleSelection(s: UiState, placeIds: string[]): { selectedPlaceId: string | null; expandedKey: string | null }
  ```
- Produces (`ui-context.tsx`): `useUi(): UiState & { select(id: string | null, source: SelectSource): void; hover(id: string | null): void; expand(key: string | null): void; setTravelMode(on: boolean): void }` — `setTravelMode`는 내부에서 현재 일차 `places`의 id를 `placeIds`로 넣어 dispatch한다. `UiProvider`는 `activeDayIndex`·`planGeneration` 변경 시 `reset`을 dispatch하고, 반환 값의 `selectedPlaceId`·`expandedKey`는 `visibleSelection`을 거친 값이다.

- [ ] **Step 1: 실패하는 테스트** — `ui-state.test.ts`
  - `select("a","list")` → `selectedPlaceId "a"`, `selectSource "list"`.
  - `expand("a")` 후 `expand("b")` → `expandedKey "b"` (하나만 펼침).
  - 장소 카드 `expandedKey: "a"` 상태에서 `setTravelMode(true)` → `expandedKey null` (Review Focus 3). 이동 행 키(`"a-b"`)가 펼쳐진 상태에서는 유지.
  - `reset` → `selectedPlaceId`·`hoveredPlaceId`·`expandedKey` null, `travelMode`는 유지.
  - `visibleSelection({selectedPlaceId:"x", expandedKey:"x", ...}, ["a","b"])` → 둘 다 null (Review Focus 2). 이동 행 키 `"a-x"`도 null.
- [ ] **Step 2:** `vitest run src/lib/ui-state.test.ts` → FAIL
- [ ] **Step 3:** 구현. 리듀서는 `expandedKey`가 `placeIds`에 정확히 있으면 장소 키로 보고 닫는다.
- [ ] **Step 4:** `vitest run` → PASS
- [ ] **Step 5: Commit** `feat: 화면 상태(선택·펼침·여행 중) 컨텍스트`

### Task 4: 이동 행 (`TransitRow`)

**Files:**
- Create: `src/lib/segment-summary.ts`, `src/lib/segment-summary.test.ts`
- Create: `src/components/itinerary/transit-row.tsx` (`timeline.tsx`의 `TransitBlock`·`TransitStepsList` 이전)

**Interfaces:**
- Consumes: `ModeIcon`, `MODE_TEXT` (Task 2), `useUi` (Task 3)
- Produces:
  ```ts
  // segment-summary.ts
  interface SegmentSummary { mode: TransportMode; minutes: number; provisional: boolean; lines: string[] }
  function summarizeSegment(transit: Transit | undefined, steps: TransitStep[] | null): SegmentSummary
  // transit-row.tsx
  function TransitRow(props: { fromId: string; toId: string; departureMinutes: number; travelDate?: string; readOnly: boolean }): JSX.Element
  ```

- [ ] **Step 1: 실패하는 테스트** — `segment-summary.test.ts`
  - `transit` 없음 → `{ mode: "walk", minutes: 15, provisional: true, lines: [] }` (schedule.ts의 `?? 15`와 같은 값 — 상수를 schedule.ts에서 export해 공유, 숫자 중복 금지).
  - 전철 + steps `[walk, train "중앙·소부선", walk, train "TX"]` → `lines: ["중앙·소부선", "TX"]`, `provisional: false`.
  - 같은 노선 연속 두 train step → 한 번만.
- [ ] **Step 2:** `vitest run src/lib/segment-summary.test.ts` → FAIL
- [ ] **Step 3:** `summarizeSegment` 구현. `schedule.ts`에 `export const PROVISIONAL_TRANSIT_MINUTES = 15` 추가하고 기존 `?? 15`를 이 상수로 교체(값 변경 없음 — 일정 계산 동작 불변).
- [ ] **Step 4:** `TransitRow` 작성
  - 접힘: `ModeIcon` + `{minutes}분` + `lines.join(" → ")`, `provisional`이면 "임시 15분" 회색, 오른쪽 `ChevronRight`. 누르면 `expand(key)` 토글.
  - 펼침: 기존 `TransitBlock` 동작 그대로(수단 버튼, 분 입력, 다른 경로, 출발 시간, 경로 상세 기본 표시). "경로 보기/접기" 버튼과 `showSteps` 상태 삭제. 대안·출발 목록의 `lineName.split(" ")[0]` 삭제 → `lineName` 그대로.
  - `readOnly`: 펼치면 경로 상세만.
  - `autoError`가 생기면 접혀 있어도 오류 문구를 보이고 `expand(key)`.
  - 접힘/펼침과 무관하게 컴포넌트는 마운트 유지 — 펼침 영역만 조건부 렌더. 기존 언마운트 시 `requestVersion` 증가 effect 유지 (Review Focus 1).
- [ ] **Step 5:** `vitest run && pnpm typecheck` → PASS
- [ ] **Step 6: Commit** `feat: 접히는 이동 행 — 한 줄 요약과 펼침 편집`

### Task 5: 장소 카드 (`PlaceCard`)

**Files:**
- Create: `src/components/itinerary/place-card.tsx` (`place-list.tsx`의 `PlaceNameEditor`, `PlaceMemoEditor`, `MoveDaySelect`, 체류 칩, 예약·휴식 편집 이전)

**Interfaces:**
- Consumes: `useUi` (Task 3), `ScheduleBlock`(기존 `schedule.ts` 블록 타입)
- Produces: `PlaceCard(props: { place: Place; block: ScheduleBlock; isNext: boolean }): JSX.Element` — 내부에서 `useSortable({ id: place.id, disabled: !!place.lodgingRole || travelMode })`.

- [ ] **Step 1:** 접힘 레이아웃 — 레일 점, `formatTime(block.start)`, 순번 배지, 이름, 오른쪽 체류 시간. 둘째 줄: 예약(`예약 HH:MM · N분 여유` / `N분 지각 예상`, 기존 색), 휴식(`휴식 N분`), 메모 한 줄 말줄임. 배지 슬롯은 `<div data-slot="badges">`로 두고 이번에는 지각 배지만. 체류 비율 막대 없음.
- [ ] **Step 2:** 숙소 카드 — `BedDouble` + 이름 + "출발"/"복귀". 펼침·드래그 없음.
- [ ] **Step 3:** 펼침 — 이름 수정, 체류 칩(30·60·90·120·180·240), 예약 시각·다음 날·해제, 방문 후 준비·휴식(0·5·10·15·20·30·60), 메모, Day 이동, 삭제. 동작은 `place-list.tsx`와 동일.
- [ ] **Step 4:** 여행 중 모드 — 왼쪽 완료 체크(`updatePlaceOptions(id, { completed })`), 완료면 흐리게, `isNext`면 진한 배경 + 큰 버튼("방문 완료", 숙소 출발이면 "출발 완료"). 펼침 비활성.
- [ ] **Step 5:** 선택 연동 — 카드 클릭 시 `select(id, "list")` + `expand(id)` 토글, `onMouseEnter/Leave` → `hover`. `selectedPlaceId === id && selectSource === "map"`이면 `scrollIntoView({ block: "nearest", behavior: "smooth" })`.
- [ ] **Step 6:** `pnpm typecheck && pnpm lint` → 오류 0
- [ ] **Step 7: Commit** `feat: 접히는 장소 카드 — 편집은 펼침으로, 여행 중 체크`

### Task 6: 일정 목록 조립 + 일차 줄 + 옛 컴포넌트 삭제

**Files:**
- Create: `src/components/itinerary/itinerary.tsx` (목록 + dnd + 경고 + 요약 + 빈 상태)
- Create: `src/components/itinerary/day-menu.tsx` (`day-tools.tsx` 이전 + 출발 시각 select + 일차 삭제)
- Modify: `src/components/day-tabs.tsx` (활성 칩 `×` 삭제, 오른쪽에 여행 중 토글 + `DayMenu`)
- Modify: `src/components/sidebar.tsx` (`Tab`·`TABS`·탭 줄 삭제, 본문 = `<Itinerary />`)
- Delete: `src/components/place-list.tsx`, `src/components/timeline.tsx`, `src/components/travel-mode.tsx`, `src/components/day-tools.tsx`

**Interfaces:**
- Consumes: `PlaceCard` (Task 5), `TransitRow` (Task 4), `useUi` (Task 3), `buildSchedule`, `PROVISIONAL_TRANSIT_MINUTES`
- Produces: `Itinerary(): JSX.Element`, `DayMenu(): JSX.Element`

- [ ] **Step 1:** `Itinerary` — `buildSchedule` 블록을 순서대로 `PlaceCard` / `TransitRow(readOnly=travelMode)`로 그림. `DndContext`+`SortableContext`의 items는 장소 id만. 기존 경고 2개(임시 15분, 10시간 초과) 문구 그대로 상단. 끝에 "HH:MM 종료", 요약(총 시간·체류·이동·대기·휴식·장소 수 — 기존 계산 그대로, 요약 슬롯 `data-slot="summary-extra"`). 여행 중 + 모두 완료면 "이 일차의 방문을 모두 마쳤어요". 빈 상태 문구: "지도를 누르거나 검색해 장소를 추가하세요".
- [ ] **Step 2:** `DayMenu` — `⋯` 버튼(`MoreHorizontal`) 팝오버. 출발 시각 `<select>` 0~23시(`setStartHour`), 숙소 왕복·방문 순서 제안(기존 `DayTools` 내용 그대로), "이 일차 삭제"(일차 2개 이상일 때만, 기존 confirm 문구 그대로). 팝오버 바깥 클릭·Esc로 닫힘.
- [ ] **Step 3:** `DayTabs` 수정 — 여행 중 토글(`setTravelMode(on)`), `DayMenu`. 일차 전환 시 `UiProvider`가 reset.
- [ ] **Step 4:** `sidebar.tsx` 정리. 모바일 peek(`NextUp`)·헤더 그대로.
- [ ] **Step 5:** 옛 파일 4개 삭제 후 남은 참조 0건 확인:
  `grep -rn "place-list\|from \"@/components/timeline\"\|travel-mode\|day-tools\"\|DayTools\|TravelMode\|START_HOUR_OPTIONS\|MODE_LABEL\|TRANSPORT_OPTIONS\|showSteps" src` → 0건 (`src/lib/day-tools.ts`의 `suggestOrder` 등 lib 함수는 남는다 — 컴포넌트만 삭제).
- [ ] **Step 6:** `vitest run && pnpm typecheck && pnpm lint` → 전부 통과
- [ ] **Step 7:** `pnpm dev` 띄우고 `tsx scripts/screenshot.ts http://localhost:3000 .screenshots --seed` → 모바일·태블릿·데스크톱 이미지 확인. 확인 항목: 탭 줄 없음, 이동 행 한 줄, 노선명 한국어, 드래그 핸들은 장소 카드에만(Review Focus 4).
- [ ] **Step 8: Commit** `feat: 장소·타임라인·여행 중을 하나의 일정 목록으로`

### Task 7: 지도 연동

**Files:**
- Modify: `src/components/map-view.tsx` (`PlaceMarkers` 강조·클릭, 선택 시 `panTo`)
- Modify: `src/components/sidebar.tsx` (지도에서 선택되면 모바일 시트 peek → half)

**Interfaces:**
- Consumes: `useUi` (Task 3)

- [ ] **Step 1:** `PlaceMarkers` — `selectedPlaceId` 또는 `hoveredPlaceId`인 핀은 크게(`h-10 w-10`)·진한 테두리·z-index 위. 핀 클릭 → `select(id, "map")` + `expand(id)`. 기존 hover 툴팁 유지.
- [ ] **Step 2:** `selectSource === "list"`로 선택이 바뀌면 `map.panTo(place)` (줌 유지).
- [ ] **Step 3:** `sidebar.tsx` — `selectSource === "map"`으로 선택되고 `snap === "peek"`이면 `setSnap("half")`.
- [ ] **Step 4:** `pnpm typecheck && pnpm lint` → 0, 스크린샷 스크립트에 "첫 카드 클릭 후" 데스크톱 1장 추가해 핀 강조 확인.
- [ ] **Step 5: Commit** `feat: 일정 목록과 지도 핀 선택 연동`

### Task 8: 문서·스크린샷·최종 검증

**Files:**
- Modify: `README.md` (기능 목록의 "여행 중 탭" 등 탭 설명 → 일정 화면·여행 중 모드·⋯ 메뉴), `docs/screenshots/demo.jpg`, `docs/screenshots/demo-mobile.jpg`
- Modify: `scripts/screenshot.ts` (여행 중 모드·펼친 이동 행 촬영 추가 — 이미 Task 7에서 일부 추가)

- [ ] **Step 1:** README 갱신, 새 스크린샷으로 교체.
- [ ] **Step 2:** 최종 검증 — `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` 출력 원문 기록.
- [ ] **Step 3:** 반목표 체크리스트 — 드래그 정렬, 체류 시간, 예약·다음 날·해제, 휴식, 메모, 이름 수정, Day 이동, 삭제, 숙소 왕복, 방문 순서 제안, 수단 변경, 수동 분 입력, 경로 상세, 다른 경로, 출발 시간 목록, 완료 체크, 요약 통계, 경고 3종(임시 15분, 10시간 초과, 지각)을 headless 스크립트 또는 수동으로 확인한 결과를 기록.
- [ ] **Step 4:** 기존 draft(`--seed`)·공유 링크(`share.test` + 스크린샷에서 `?plan=` URL 1회) 열림 확인.
- [ ] **Step 5:** 4규칙 셀프 체크 — 삭제한 이름 grep 0건, 수단 라벨 정의 1곳(`MODE_TEXT`), 노선명 가공 0건(`grep -rn "lineName.split" src` → 0), README·스펙 일치.
- [ ] **Step 6: Commit** `docs: README·스크린샷을 새 일정 화면으로 갱신`
