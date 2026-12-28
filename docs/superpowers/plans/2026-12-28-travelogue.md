# 추천 여행기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 둘러보기(`/`) → 읽기 전용 여행기(`/trips/[slug]`) → 내 일정으로 가져오기(`/plan`).

**Architecture:** 여행기는 타입 있는 정적 데이터, 여행기 페이지는 SSG. 이동 구간은 빌드 때 서버 엔진으로
편집기 자동 계산과 같은 연쇄 규칙(`scheduledSegments`+`nextScheduledCalculation`)으로 계산한다. 가져오기는 공유 링크 인코딩 재사용.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind 4, vitest.

**Spec:** `docs/superpowers/specs/2026-12-28-travelogue-design.md`

## Global Constraints

- `src/lib/engine/`은 브라우저 안전. 서버 엔진은 `src/lib/engine-server.ts`로만.
- GTFS 원데이터를 내보내는 엔드포인트 금지 — 여행기는 경로 "결과"만 보여 준다.
- UI 문자열·주석 한국어. 빨강은 경고·오류·삭제에만.
- 구글 지도 API를 새로 부르지 않는다(여행기 화면에 지도 없음, 링크만).

## Review Focus

- 옛 공유 링크 `/#plan=…` → `/plan#plan=…`로 이어져 불러와져야 한다.
- 한 구간 계산이 실패해도 뒤 구간은 계속 계산되고(실패 구간은 임시), 빌드가 깨지지 않아야 한다.
- 가져오기 후 편집기에서 이동 구간이 여행 날짜로 다시 계산되어야 한다(경로 단계 없음).
- 시간표 바이너리가 없는 환경에서 빌드 — 모든 구간 임시로 떨어지고 페이지는 만들어진다.
- 작성 중 플랜이 있을 때 가져오기 → 덮어쓰기 확인.

---

### Task 1: 거리 기준 모드 분리 + 여행기 데이터

**Files:** Create `src/lib/segment-mode.ts`, `src/lib/trips.ts`, `src/lib/trips.test.ts`, `src/content/trips/*.ts`, `src/content/trips/README.md`; Modify `src/lib/segment-calc.ts`.

**Interfaces — Produces:**
- `segment-mode.ts`: `AUTO_WALK_THRESHOLD_M`, `segmentDistanceMeters(from,to)`, `walkEstimate(from,to): {mode:"walk",minutes}`, `autoMode(from,to)` (segment-calc에서 옮기고 segment-calc는 여기서 import — 서버 컴포넌트가 워커·서버 액션 모듈을 끌어오지 않게).
- `trips.ts`: `CuratedTrip`, `TripPlace`, `TripDay` 타입, `TRIPS: CuratedTrip[]`, `getTrip(slug)`, `tripToDays(trip): DayPlan[]` (note→memo, order 1..n, transits 없음).
- [ ] 테스트: `tripToDays`가 이름·좌표·체류·메모·일차 이름을 옮기고 order를 1부터 매긴다. 콘텐츠 검사: slug 중복 없음, 모든 좌표가 도쿄권 박스(lat 35.4~35.95, lng 139.3~140.0), stayMinutes>0, 일차마다 장소 ≥2.
- [ ] 실패 확인 → 구현 → 통과 → 커밋.

### Task 2: 여행기 타임라인 계산

**Files:** Create `src/lib/trip-timeline.ts`, `src/lib/trip-timeline.test.ts`, `src/lib/trip-timeline-server.ts`.

**Interfaces — Produces:**
- `buildTripTimeline(trip, days, compute, travelDate?) : Promise<DayPlan[]>` — 일차마다 `nextScheduledCalculation` 루프. 모드 = 장소의 `mode` ?? `autoMode`. compute 결과를 `{mode, minutes, steps, stepsSignature: segment.signature}`로 저장, 실패는 `failedSignature` 기록 후 다음 구간.
- `TripCompute = (mode, from, to, departureMinutes, travelDate?) => Promise<SegmentResult | null>`.
- 서버 어댑터 `computeTripSegment`: walk → `walkEstimate`, transit → `computeTransitRoute(..., departureMinutes/60, date)`. `referenceWeekday(now): "YYYY-MM-DD"` (JST 다음 수요일, 오늘이 수요일이면 오늘).
- [ ] 테스트: 둘째 구간 출발이 첫 구간 결과를 반영한다; 지정 모드가 쓰인다; 실패 구간은 transit 없음이고 다음 구간은 계산된다; `referenceWeekday`.

### Task 3: 경로 재배치

**Files:** Move `src/app/page.tsx` → `src/app/plan/page.tsx`; Create `src/app/page.tsx`(둘러보기), `src/components/legacy-hash-redirect.tsx`; Modify `public/manifest.webmanifest`, `public/sw.js`, `src/components/sidebar.tsx`.
- [ ] `/`: 여행기 카드 목록 + "내 일정 짜기" → `/plan`. `/#plan=` → `location.replace("/plan"+hash)`.
- [ ] SW 셸 캐시 경로별, 폴백 `/plan`. manifest `start_url: "/plan"`. 사이드바 헤더에 "둘러보기" 링크.

### Task 4: 여행기 페이지 + 가져오기

**Files:** Create `src/app/trips/[slug]/page.tsx`, `src/components/trip/import-button.tsx`.
- [ ] 일차별 타임라인(시각·장소·체류·메모·지도 링크) 사이에 `TransitGuide`(`transitGuide(transit, start, signature)`).
- [ ] 가져오기: `encodePlanToHash({days(steps 제거), startHour, name:title})` → `/plan`+hash.

### Task 5: 문서·스크린샷·검증

- [ ] README·CLAUDE.md 경로 설명, `scripts/screenshot.ts`를 `/plan`으로 + 둘러보기·여행기 샷. lint/typecheck/test/build, 헤드리스 확인.
