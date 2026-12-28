# 🗼 Tokyo Planner

**자체 경로탐색 엔진을 내장한 도쿄 여행 동선 플래너.**
지도에 장소를 찍으면 구간별 전철 경로가 자동으로 계산되고, 일차별 타임라인이 완성됩니다.
시간표를 브라우저에 캐싱해 **여행지에서 데이터 없이도(오프라인)** 경로를 계산합니다.

**Live demo → https://tokyo-planner-omega.vercel.app**

<p>
  <img src="docs/screenshots/demo.jpg" alt="데스크톱 — 장소와 이동을 시간순으로 보여주는 일정 화면과 지도" width="78%" />
  <img src="docs/screenshots/demo-mobile.jpg" alt="모바일 — 바텀시트 플래너의 여행 중 모드" width="20%" />
</p>

## 왜 직접 만들었나

일본 전철 경로를 API로 계산하려면 선택지가 없습니다 — **Google Directions/Routes API는
일본 대중교통(transit)을 지원하지 않고**(`available_travel_modes`에 TRANSIT이 없음),
NAVITIME·駅すぱあと 같은 상용 API는 유료에 쿼터 제한이 빡빡합니다.

그래서 오픈데이터로 경로탐색 엔진을 직접 만들었습니다:
[TokyoGTFS](https://github.com/MKuranowski/TokyoGTFS)(수도권 36개 철도 사업자, 121만 행)를
RAPTOR 알고리즘([Delling et al., 2012](https://www.microsoft.com/en-us/research/wp-content/uploads/2012/01/raptor_alenex.pdf))이
소비할 수 있는 바이너리 시간표로 컴파일하고, 같은 엔진 코드가 서버(Node)와 브라우저(Web Worker)
양쪽에서 돕니다.

## 특징

- **추천 여행기** — `/trips`에서 동선과 전철 환승까지 짜 둔 여행기를 읽고, `내 일정으로 가져오기`로
  편집기에 불러와 고칩니다. 여행기의 이동 시각은 빌드 때 같은 엔진으로 계산합니다(새 여행기 쓰는 법:
  `src/content/trips/README.md`).
- **장소만 찍으면 끝** — 인접 구간의 이동수단·소요시간이 자동 계산됩니다
  (거리 기반: 근거리 도보, 이상 전철). 이동 행을 펼쳐 수단을 바꾸면 즉시 재계산.
- **일정에 맞춘 출발 시각** — 체류 시간과 앞 구간의 이동 시간을 반영해 뒤 전철 구간을
  순서대로 갱신합니다. 일반 경로의 소요시간에는 첫 열차 대기도 포함됩니다.
- **일본 특화 경로 품질** — 직통운전(예: 도큐 도요코선 → 후쿠토신선)을 환승 0회로 정확히
  처리하고, 심야 시각(24시+)·평일/주말 시각표(여행 날짜 연동)를 반영합니다.
- **오프라인 PWA** — 시간표(gzip 2.4MB)를 최초 1회 받아 Cache Storage에 저장. 이후 경로
  계산은 Web Worker에서 로컬로 실행되어 지하철 안에서도 동작합니다. 홈 화면 설치 지원.
- **일정 화면 하나** — 장소와 이동을 시간순 한 목록으로 보여줍니다. 이동은 환승 안내처럼
  승차마다 `10:36 ┃ JR 야마노테선 신주쿠 → 시부야 7분`(노선 색 막대)으로 보이고, 도보는 작게 붙습니다.
  이동을 누르면 수단·시간·다른 경로를 편집합니다. 노선명은 한국어 우선으로 표시합니다.
- **일차별 플랜** — Day 탭, 드래그 정렬, 장소 메모, 체류 시간, 저장/불러오기,
  새로고침에도 유지되는 자동 draft 저장(계산된 경로 단계 포함).
- **일차 전체 보기** — `전체`를 누르면 모든 일차가 한 화면에 나옵니다. 장소를 끌어 다른 일차로 옮기고,
  일차 순서를 바꾸고, 일차에 이름을 붙입니다. 저장한 루트면 일차마다 날짜가 보입니다.
- **목록 ↔ 지도 연동** — 목록에서 장소를 고르면 지도가 그곳으로 이동하고 핀이 강조되며,
  핀을 누르면 해당 카드가 펼쳐집니다. 일차를 바꾸면 지도가 그 날 장소에 맞춰집니다.
- **예약·여유 시간** — 장소별 예약 시각(다음 날 포함)과 방문 후 준비·휴식 시간을 설정.
  일찍 도착하면 예약까지 대기하고, 지각 예상·10시간 초과 일정을 안내합니다.
- **숙소 왕복** — 일차 `⋯` 메뉴에서 지도에 추가한 장소를 숙소로 선택해 한 일차 또는 전체 일차의 출발·복귀에 적용.
  출발 시각·방문 순서 제안·일차 삭제도 같은 메뉴에 있습니다.
- **방문 순서 제안** — 4~30곳의 직선거리를 줄이는 순서를 미리 보고 적용.
  출발·도착·예약·방문 완료 지점을 유지합니다. 실제 전철 시간 최적화는 아닙니다.
- **여행 중 모드** — 일차 줄의 토글로 켭니다. 다음 방문을 강조하고 완료 체크를 보여주며, 실수로 고치지 않게
  편집을 잠급니다(이동 경로 상세는 볼 수 있음). 완료 기록은 저장·공유에도 유지됩니다.
- **모바일 대응** — 지도 전체 화면 + 플래너 바텀시트.

## 엔진 하이라이트

| 항목 | 수치 |
|---|---|
| 데이터 파이프라인 | GTFS 121만 행 → 바이너리 시간표, 빌드 1.5초 |
| 시간표 크기 | 14.8MB (gzip 2.4MB) — zero-copy 역직렬화 4ms |
| raptor route / trip | 2,403 / 91,707 (동일 정차 패턴 그룹핑) |
| 직통운전 매핑 | 27,024쌍 (transfer_type 4) 100% |
| 쿼리 속도 | 5~20ms (도쿄권, 멀티 소스/타겟 Pareto) |
| 정확도 검증 | 대표 40개 구간을 [Transitous](https://transitous.org)(MOTIS)와 대조 — 34개 ±5분 이내, 13개 ±0분, 자체 결함 0건 |
| 테스트 | vitest 175개 (TDD — RAPTOR 코어는 테스트 선작성) |

## 아키텍처

```mermaid
flowchart LR
  subgraph build["빌드 타임 (Node)"]
    GTFS["TokyoGTFS zip<br/>121만 행"] --> P["파이프라인<br/>파싱·그룹핑·환승 합성"]
    P --> BIN["바이너리 시간표<br/>14.8MB / gzip 2.4MB"]
  end
  subgraph engine["엔진 코어 (브라우저 안전)"]
    R["RAPTOR<br/>Pareto·직통운전·캘린더"]
  end
  BIN --> S["서버 액션 (Node)"]
  BIN --> W["Web Worker<br/>+ Cache Storage"]
  S --> R
  W --> R
  R --> APP["플래너 UI<br/>자동 계산·타임라인·지도 폴리라인"]
```

- `scripts/gtfs/` — 데이터 파이프라인 (CSV 파서, raptor route 그룹핑, 도보 환승 합성,
  직통운전 매핑, 바이너리 직렬화). 배포 빌드에서 데이터가 없으면 자동 다운로드·생성.
- `src/lib/engine/` — 브라우저 안전 엔진 코어 (RAPTOR, 서비스 캘린더, zero-copy 포맷,
  좌표→역 매핑). 서버와 Web Worker가 동일 코드 사용.
- `src/content/trips/` — 여행기 콘텐츠(정적). `/trips/[slug]`는 빌드 때 서버 엔진으로 이동 구간을
  계산해 정적 페이지로 만든다(편집기 자동 계산과 같은 규칙, `src/lib/trip-timeline.ts`).
- 전철 계산은 **브라우저 우선, 서버 폴백**. 도보는 거리 근사(무료·오프라인), 택시만 Google.

## 로컬 실행

```bash
pnpm install
pnpm dev          # 첫 전철 계산 전 시간표 필요: pnpm data:build (zip은 자동 다운로드)
pnpm build        # 프로덕션 빌드 — 시간표 데이터 자동 준비 포함
pnpm test         # vitest
```

지도·날씨·환율 위젯은 API 키가 필요합니다 (`.env.example` 참고).
**전철 경로 계산은 API 키가 필요 없습니다.**

```bash
# 엔진 CLI로 바로 경로 검색해보기
pnpm tsx scripts/gtfs/query.ts 신주쿠 시부야 09:00
# 검증: Transitous와 40개 구간 자동 대조
pnpm tsx scripts/gtfs/validate.ts 09:00 20260901
```

## 데이터 & 라이선스 고지

- 시간표: [TokyoGTFS](https://github.com/MKuranowski/TokyoGTFS) (MIT) —
  [공공교통 오픈데이터 센터(ODPT)](https://www.odpt.org) 데이터 기반.
  본 앱은 경로탐색 "결과"만 제공하며 원 시간표 데이터를 재배포하지 않습니다.
- 역명 한국어 표기: GTFS translations (ko).
- 정확성·완전성은 보증되지 않습니다. 실제 운행 정보는 각 철도 사업자 공지를 확인하세요.

---

### English summary

**Tokyo Planner** is a Tokyo trip itinerary planner with a **built-in transit routing
engine**. Google's Directions API does not support transit in Japan, and commercial APIs
(NAVITIME/Ekispert) are paid with tight quotas — so this project compiles
[TokyoGTFS](https://github.com/MKuranowski/TokyoGTFS) (1.2M rows, 36 rail operators) into
a compact binary timetable (14.8MB / 2.4MB gzipped) and runs a
[RAPTOR](https://www.microsoft.com/en-us/research/wp-content/uploads/2012/01/raptor_alenex.pdf)
router over it — on the server *and* in a Web Worker, so routing works **fully offline**
(PWA). Handles Japan-specific quirks: through-service (in-seat transfers across operators,
zero-transfer), 24h+ overnight times, weekday/holiday calendars. Validated against
Transitous (MOTIS): 34/40 benchmark queries within ±5 min, 13 exact. Queries run in
5–20ms; 175 tests (RAPTOR core developed with TDD).
